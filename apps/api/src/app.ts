import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'
import {
  InvalidSourceIdError,
  SelectRequestSchema,
  SourceIdCollisionError,
  runSelection,
} from '@repo/core'
import type { RejectionLog } from '@repo/core'
import { searchAll } from './adapters'
import type { SourceAdapter } from './adapters'
import type { Config } from './config'
import type { Db } from './db/client'
import { saveRun } from './db/repo'
import { createThreadRoutes } from './threads'
import { ProviderError } from './llm'
import type { Llm } from './llm'
import { SourceProviderError } from './adapters/types'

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

export function createApp(deps: AppDeps): Hono<{ Variables: Variables }> {
  const app = new Hono<{ Variables: Variables }>()
  const now = deps.now ?? (() => Date.now())
  const newRequestId = deps.newRequestId ?? (() => randomUUID())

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
      allowMethods: ['GET', 'POST', 'OPTIONS'],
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

  if (deps.db) app.route('/api', createThreadRoutes({ db: deps.db }))

  app.get('/health', (c) =>
    c.json({
      ok: true,
      provider: deps.llm.name,
      adapters: deps.adapters.map((adapter) => adapter.name),
      storage: deps.storage ?? 'none',
      version: '0.1.0',
    }),
  )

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

    try {
      const response = await runSelection({
        requestId,
        query: parsed.data.query,
        llm: deps.llm,
        searchSources: (prompt, signal) =>
          searchAll(deps.adapters, { requestId, prompt, signal }),
        strategy: parsed.data.strategy,
        topK: parsed.data.topK,
        signal: c.req.raw.signal,
        now,
        onRejection: (record) => deps.rejectionLog.append(record),
      })
      if (deps.db && parsed.data.threadId) {
        await saveRun(deps.db, parsed.data.threadId, response, now())
      }
      return c.json(response)
    } catch (error) {
      return handleRouteError(c, requestId, error)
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
