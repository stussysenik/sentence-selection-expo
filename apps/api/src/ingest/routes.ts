import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import {
  DEFAULT_MANIFEST,
  auditDraft,
  foldEvents,
  pointerLabel,
  replay,
  type DecisionEvent,
  type EvidenceUnit,
} from '@repo/core'
import type { Db } from '../db/client'
import {
  getTrace,
  getUnit,
  listSources,
  listUnits,
  saveEvidence,
  saveTrace,
} from '../db/evidence-repo'
import { ACCEPTED_KINDS, UnsupportedFormatError, ingest } from './index'

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024
const MAX_UNITS = 5_000
const SUBTITLE = /\.(srt|vtt)$/i
const MEDIA = /\.(mp3|wav|m4a|aac|ogg|flac|mp4|mov|m4v|webm|mkv)$/i
const SIDECAR = /\.(srt|vtt|txt)$/i

function isSidecar(file: File, mediaBases: Set<string>): boolean {
  if (SUBTITLE.test(file.name)) return true
  if (!/\.txt$/i.test(file.name)) return false
  return mediaBases.has(file.name.replace(/\.txt$/i, '').toLowerCase())
}

/** Fallback store used only when no database is configured. */
const unitsById = new Map<string, EvidenceUnit>()

function remember(unit: EvidenceUnit): void {
  if (unitsById.size >= MAX_UNITS) {
    const oldest = unitsById.keys().next().value
    if (oldest) unitsById.delete(oldest)
  }
  unitsById.set(unit.id, unit)
}

async function findSidecar(files: File[], file: File): Promise<string | undefined> {
  const base = file.name.replace(/\.[^.]+$/, '').toLowerCase()
  const match = files.find(
    (candidate) =>
      candidate.name.toLowerCase().startsWith(base) && SIDECAR.test(candidate.name),
  )
  return match ? match.text() : undefined
}

function tenantOf(header: string | undefined): string {
  const value = header ?? 'local'
  return /^[a-z0-9][a-z0-9-]{0,63}$/i.test(value) ? value : 'local'
}

export function createIngestRoutes(deps: { db?: Db } = {}): Hono {
  const routes = new Hono()
  const storage = deps.db ? 'database' : 'memory'

  routes.use(
    '/ingest',
    bodyLimit({
      maxSize: MAX_UPLOAD_BYTES,
      onError: (c) =>
        c.json({ error: 'payload_too_large', maxBytes: MAX_UPLOAD_BYTES }, 413),
    }),
  )

  routes.use(
    '/audit',
    bodyLimit({
      maxSize: 256 * 1024,
      onError: (c) => c.json({ error: 'draft_too_large' }, 413),
    }),
  )

  routes.get('/formats', (c) =>
    c.json({ kinds: ACCEPTED_KINDS, maxBytes: MAX_UPLOAD_BYTES, storage }),
  )

  routes.post('/ingest', async (c) => {
    const tenantId = tenantOf(c.req.header('x-tenant-id'))
    let form: FormData
    try {
      form = await c.req.formData()
    } catch {
      return c.json({ error: 'multipart_required' }, 400)
    }

    const all = form
      .getAll('files')
      .filter((value): value is File => value instanceof File)
    const mediaBases = new Set(
      all
        .filter((file) => MEDIA.test(file.name))
        .map((file) => file.name.replace(/\.[^.]+$/, '').toLowerCase()),
    )
    const primary = all.filter((file) => !isSidecar(file, mediaBases))
    if (primary.length === 0) {
      return c.json({ error: 'no_files', accepted: ACCEPTED_KINDS }, 400)
    }

    const files: Record<string, unknown>[] = []
    const errors: { name: string; reason: string }[] = []

    for (const file of primary) {
      try {
        const result = await ingest({
          name: file.name,
          bytes: new Uint8Array(await file.arrayBuffer()),
          sidecar: await findSidecar(all, file),
        })
        if (deps.db) {
          await saveEvidence(
            deps.db,
            tenantId,
            {
              kind: result.kind,
              sourceId: result.sourceId,
              name: file.name,
              text: result.text,
              units: result.units,
              version: result.version,
            },
            Date.now(),
          )
        } else {
          for (const unit of result.units) remember(unit)
        }
        const first = result.units[0]
        files.push({
          name: file.name,
          kind: result.kind,
          sourceId: result.sourceId,
          units: result.units.length,
          unitIds: result.units.slice(0, 10).map((unit) => unit.id),
          issues: result.issues,
          pointerType: first?.pointer.kind ?? null,
          quote: first?.text ?? null,
          pointer: first ? pointerLabel(first.pointer) : null,
          version: result.version,
        })
      } catch (error) {
        errors.push({
          name: file.name,
          reason:
            error instanceof UnsupportedFormatError
              ? error.message
              : error instanceof Error
                ? error.message
                : 'ingest_failed',
        })
      }
    }

    return c.json({
      requestId: randomUUID(),
      tenantId,
      storage,
      files,
      errors,
      accepted: files.length,
      rejected: errors.length,
    })
  })

  routes.get('/sources', async (c) => {
    const tenantId = tenantOf(c.req.header('x-tenant-id'))
    if (!deps.db) return c.json({ storage, tenantId, sources: [] })
    return c.json({
      storage,
      tenantId,
      sources: await listSources(deps.db, tenantId),
    })
  })

  routes.get('/evidence/:id', async (c) => {
    const tenantId = tenantOf(c.req.header('x-tenant-id'))
    const id = c.req.param('id')
    const unit = deps.db ? await getUnit(deps.db, tenantId, id) : unitsById.get(id)
    return unit ? c.json(unit) : c.json({ error: 'not_found' }, 404)
  })

  routes.post('/replay', async (c) => {
    const tenantId = tenantOf(c.req.header('x-tenant-id'))
    let body: unknown
    try {
      body = await c.req.json()
    } catch {
      return c.json({ error: 'json_required' }, 400)
    }
    if (!body || typeof body !== 'object') {
      return c.json({ error: 'invalid_replay_request' }, 400)
    }
    const input = body as {
      events?: DecisionEvent[]
      traceHash?: string
      traceId?: string
      label?: string
    }
    let events: readonly DecisionEvent[] | undefined = input.events
    let traceHash = input.traceHash

    if (input.traceId && deps.db) {
      const stored = await getTrace(deps.db, tenantId, input.traceId)
      if (!stored) return c.json({ error: 'trace_not_found' }, 404)
      events = stored.events
      traceHash = stored.traceHash
    }

    if (!events || !Array.isArray(events) || typeof traceHash !== 'string') {
      return c.json({ error: 'invalid_replay_request' }, 400)
    }

    const result = replay(events, traceHash)
    if (result.ok && deps.db && input.label) {
      await saveTrace(deps.db, tenantId, {
        id: input.traceId ?? randomUUID(),
        label: input.label,
        manifest: DEFAULT_MANIFEST,
        events,
        traceHash,
      })
    }
    return c.json({ ...result, state: foldEvents(events), storage, tenantId })
  })

  routes.post('/audit', async (c) => {
    const tenantId = tenantOf(c.req.header('x-tenant-id'))
    let body: unknown
    try {
      body = await c.req.json()
    } catch {
      return c.json({ error: 'json_required' }, 400)
    }
    const draft = (body as { draft?: unknown })?.draft
    if (typeof draft !== 'string' || draft.trim().length === 0) {
      return c.json({ error: 'draft_required' }, 400)
    }

    const units = deps.db
      ? await listUnits(deps.db, tenantId)
      : [...unitsById.values()]
    const result = auditDraft(draft, units, tenantId)
    const events = result.rows.flatMap((row, index): DecisionEvent[] => {
      const at = `audit-${index}`
      return [
        {
          type: 'candidate' as const,
          sourceId: row.unitId ?? 'none',
          unitId: row.unitId ?? row.claimId,
          rank: 1,
          at,
        },
        {
          type: 'gate' as const,
          unitId: row.unitId ?? row.claimId,
          gate: 'G10_COVERAGE',
          passed: row.status !== 'unsupported',
          reason: row.reason,
          at,
        },
      ]
    })
    const traceHash = foldEvents(events).traceHash
    if (deps.db) {
      await saveTrace(deps.db, tenantId, {
        id: traceHash,
        label: 'audit',
        manifest: DEFAULT_MANIFEST,
        events,
        traceHash,
      })
    }
    return c.json({
      ...result,
      traceHash,
      events,
      storage,
      tenantId,
    })
  })

  return routes
}
