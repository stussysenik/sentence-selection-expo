import { randomUUID } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'
import {
  InvalidSourceIdError,
  SelectRequestSchema,
  SourceIdCollisionError,
  normalizeStrategy,
  runSelection,
} from '@repo/core'
import type {
  Complete,
  RejectionLog,
  RunSummary,
  SelectResponse,
  TokenUsage,
} from '@repo/core'
import type { StrategyName } from '@repo/core'
import { searchAll } from './adapters'
import type { SourceAdapter } from './adapters'
import type { Config } from './config'
import type { Db } from './db/client'
import { getRun, saveRun } from './db/repo'
import { createBackupRoutes } from './backup'
import { createThreadRoutes } from './threads'
import { createSourcesRoutes } from './sources'
import { createIngestRoutes } from './ingest/routes'
import { measureCost } from './metering'
import { ProviderError } from './llm'
import type { Llm } from './llm'
import { SourceProviderError } from './adapters/types'
import { resolveLinks } from './links'
import { applyVerification } from './verify'

const MAX_BODY_BYTES = 64 * 1024

type Variables = {
  requestId: string
}

export type AppDeps = {
  config: Config
  llm: Llm
  adapters: SourceAdapter[]
  rejectionLog: RejectionLog
  db?: Db
  storage?: string
  now?: () => number
  newRequestId?: () => string
}

function fingerprintOf(
  query: string,
  strategy: StrategyName | undefined,
  topK: number | undefined,
): string {
  const normalized = normalizeStrategy(strategy, topK)
  return JSON.stringify([query, normalized.name, normalized.topK])
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error'
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && error.name === 'TimeoutError'
}

function jsonError(
  c: { get(key: 'requestId'): string },
  status: number,
  body: Record<string, unknown>,
): Response {
  return Response.json({ ...body, requestId: c.get('requestId') }, { status })
}

type InflightRun = {
  fingerprint: string
  promise: Promise<SelectResponse>
}

export function createApp(deps: AppDeps): Hono<{ Variables: Variables }> {
  const app = new Hono<{ Variables: Variables }>()
  const now = deps.now ?? (() => Date.now())
  const newRequestId = deps.newRequestId ?? (() => randomUUID())
  const inflight = new Map<string, InflightRun>()

  app.use('*', async (c, next) => {
    const requestId = newRequestId()
    const started = now()
    c.set('requestId', requestId)
    c.header('x-request-id', requestId)
    await next()

    console.log(
      JSON.stringify({
        level: 'info',
        msg: 'request',
        requestId,
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Math.max(0, Math.round(now() - started)),
      }),
    )
  })

  const origins =
    deps.config.CORS_ORIGIN === '*'
      ? '*'
      : deps.config.CORS_ORIGIN.split(',')
          .map((item) => item.trim())
          .filter(Boolean)

  app.use(
    '*',
    cors({
      origin: origins,
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['content-type'],
      maxAge: 86_400,
    }),
  )
  app.use('*', secureHeaders())
  app.use(
    '/api/select',
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: (c) =>
        jsonError(c, 413, {
          error: 'payload_too_large',
          maxBytes: MAX_BODY_BYTES,
        }),
    }),
  )

  app.route('/api', createIngestRoutes({ db: deps.db }))

  if (deps.db) {
    app.route('/api', createSourcesRoutes({ db: deps.db }))
    app.route('/api', createThreadRoutes({ db: deps.db }))
    const backup = createBackupRoutes({ db: deps.db })
    app.route('/api', backup)
    app.route('/api/backup', backup)
  }

  app.get('/health', async (c) => {
    let database = 'none'
    if (deps.db) {
      try {
        await deps.db.run(sql`select 1`)
        database = 'up'
      } catch (error) {
        database = 'down'
        console.error(
          JSON.stringify({
            level: 'error',
            msg: 'database_ping_failed',
            error: errorMessage(error),
          }),
        )
      }
    }

    const ok = database !== 'down'
    return c.json(
      {
        ok,
        provider: deps.llm.name,
        adapters: deps.adapters.map((adapter) => adapter.name),
        storage: deps.storage ?? 'none',
        database,
        version: '0.1.0',
      },
      ok ? 200 : 503,
    )
  })

  app.post('/api/select', async (c) => {
    const requestId = c.get('requestId')

    let body: unknown
    try {
      body = await c.req.json()
    } catch {
      return jsonError(c, 400, { error: 'invalid_json' })
    }

    const parsed = SelectRequestSchema.safeParse(body)
    if (!parsed.success) {
      return jsonError(c, 400, {
        error: 'invalid_request',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      })
    }

    const input = parsed.data
    const runId = input.requestId ?? requestId
    const fingerprint = fingerprintOf(input.query, input.strategy, input.topK)

    try {
      if (deps.db) {
        try {
          const stored = await getRun(deps.db, runId)
          if (stored) {
            const storedFingerprint = fingerprintOf(
              stored.query,
              stored.meta.strategy,
              stored.meta.topK,
            )
            if (storedFingerprint === fingerprint) return c.json(stored)
            return jsonError(c, 409, { error: 'idempotency_conflict' })
          }
        } catch (error) {
          // A broken read must not hide a fresh selection; saveRun reports persist later.
          console.error(
            JSON.stringify({
              level: 'error',
              msg: 'stored_run_lookup_failed',
              requestId: runId,
              error: errorMessage(error),
            }),
          )
        }
      }

      const existing = inflight.get(runId)
      if (existing) {
        if (existing.fingerprint !== fingerprint) {
          return jsonError(c, 409, { error: 'idempotency_conflict' })
        }
        return c.json(await existing.promise)
      }

      const promise = (async () => {
        let linkOutcomes: Awaited<ReturnType<typeof resolveLinks>>['outcomes'] = []
        let linkSources: Awaited<ReturnType<typeof resolveLinks>>['sources'] = []
        try {
          const resolved = await resolveLinks(input.query, {
            enabled: deps.config.LINK_FETCH_ENABLED,
            timeoutMs: deps.config.LINK_TIMEOUT_MS,
            maxBytes: deps.config.LINK_MAX_BYTES,
          })
          linkOutcomes = resolved.outcomes
          linkSources = resolved.sources
        } catch (error) {
          console.error(
            JSON.stringify({
              level: 'error',
              msg: 'link_stage_failed',
              requestId: runId,
              error: errorMessage(error),
            }),
          )
          // No per-link outcomes available on internal error; proceed with an
          // empty list rather than inventing one. Logged above.
          linkOutcomes = []
        }

        let summary: RunSummary | undefined
        const usage: TokenUsage = { inputTokens: 0, outputTokens: 0, calls: 0 }
        const complete: Complete = (call) =>
          deps.llm.complete({
            ...call,
            onUsage: (record) => {
              usage.inputTokens += record.inputTokens
              usage.outputTokens += record.outputTokens
              usage.calls += record.calls
            },
          })
        const response = await runSelection({
          requestId: runId,
          query: input.query,
          llm: { complete, name: deps.llm.name },
          searchSources: (prompt, signal) =>
            searchAll(deps.adapters, { requestId: runId, prompt, signal }),
          strategy: input.strategy,
          topK: input.topK,
          signal: c.req.raw.signal,
          now,
          onRejection: (record) => deps.rejectionLog.append(record),
          onRunSummary: (record) => {
            summary = record
          },
          metaExtras: { links: linkOutcomes },
          extraSources: linkSources,
        })

        // additive annotation only: selections, gates, citations untouched
        await applyVerification(response, input.query, runId, deps.rejectionLog)

        const costInput = [
          input.query,
          ...response.results.map((item) => item.prompt),
        ].join('\n')
        const costOutput = response.results
          .map((item) =>
            item.status === 'selected'
              ? item.selection.text
              : item.rejection.message,
          )
          .join('\n')
        response.meta.cost = measureCost(
          costInput,
          costOutput,
          deps.config,
          deps.llm.name,
          usage,
        )
        console.log(
          '[cost_summary]',
          JSON.stringify({ requestId: runId, ...response.meta.cost }),
        )

        if (deps.db && input.threadId) {
          response.meta.persisted = true
          try {
            await saveRun(deps.db, input.threadId, response, now())
            console.log(
              '[run_summary]',
              JSON.stringify({ ...summary, persisted: true }),
            )
          } catch (error) {
            response.meta.persisted = false
            response.meta.degraded = response.meta.degraded ?? {
              stage: 'persist',
              reason: errorMessage(error).slice(0, 200),
            }
            console.error(
              JSON.stringify({
                level: 'error',
                msg: 'persist_failed',
                requestId: runId,
                error: errorMessage(error),
              }),
            )
            console.log(
              '[run_summary]',
              JSON.stringify({ ...summary, persisted: false }),
            )
          }
        } else {
          console.log('[run_summary]', JSON.stringify({ ...summary }))
        }
        return response
      })()

      inflight.set(runId, { fingerprint, promise })
      try {
        return c.json(await promise)
      } finally {
        inflight.delete(runId)
      }
    } catch (error) {
      return handleRouteError(c, runId, error)
    }
  })

  app.notFound((c) => jsonError(c, 404, { error: 'not_found' }))

  app.onError((error, c) => {
    console.error(
      JSON.stringify({
        level: 'error',
        msg: 'unhandled',
        requestId: c.get('requestId'),
        error: errorMessage(error),
      }),
    )
    return jsonError(c, 500, { error: 'internal' })
  })

  return app
}

function handleRouteError(
  c: { get(key: 'requestId'): string; req: { raw: Request } },
  requestId: string,
  error: unknown,
): Response {
  if (c.req.raw.signal.aborted && isAbortError(error)) {
    return jsonError(c, 408, { error: 'aborted' })
  }

  if (isTimeoutError(error)) {
    console.error(
      JSON.stringify({
        level: 'error',
        msg: 'upstream_timeout',
        requestId,
        error: errorMessage(error),
      }),
    )
    return jsonError(c, 503, {
      error: 'upstream_timeout',
      message: 'Upstream request timed out.',
    })
  }

  if (error instanceof ProviderError) {
    console.error(
      JSON.stringify({
        level: 'error',
        msg: 'llm_failed',
        requestId,
        status: error.status,
        error: error.message,
      }),
    )
    return jsonError(c, 503, {
      error: 'llm_unavailable',
      message: error.message,
    })
  }

  if (error instanceof SourceProviderError) {
    console.error(
      JSON.stringify({
        level: 'error',
        msg: 'source_failed',
        requestId,
        provider: error.provider,
        status: error.status,
        error: error.message,
      }),
    )
    return jsonError(c, 503, {
      error: 'source_unavailable',
      provider: error.provider,
      message: error.message,
    })
  }

  if (
    error instanceof SourceIdCollisionError ||
    error instanceof InvalidSourceIdError
  ) {
    console.error(
      JSON.stringify({
        level: 'error',
        msg: 'source_index_failed',
        requestId,
        error: errorMessage(error),
      }),
    )
    return jsonError(c, 500, { error: 'source_index_invalid' })
  }

  console.error(
    JSON.stringify({
      level: 'error',
      msg: 'request_failed',
      requestId,
      error: errorMessage(error),
    }),
  )
  return jsonError(c, 500, { error: 'internal' })
}
