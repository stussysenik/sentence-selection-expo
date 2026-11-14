// GET /api/sources/:id/blocks — sanitized structured blocks for the reader render
// and the 10B anchored scroll (answer-surface-v2 12B / source-page).
// Raw markup never round-trips: blocks carry sanitized html + raw-text offsets.
// ETag = sha256(id:raw); selection offsets map onto blocks via [start, end).
// Sources are resolved from recent persisted runs (Scan order: newest first)
// because the pipeline keeps no separate source store; misses return 404 —
// the reader shows its honest unavailable state, never a synthesized page.

import { createHash } from 'node:crypto'

import { Hono } from 'hono'

import { deriveBlocks } from './blocks'
import { findSourceInRecentRuns } from './db/repo'
import type { Db } from './db/client'

const PATH_SAFE_ID = /^[a-z0-9][a-z0-9-]{0,199}$/

export function createSourcesRoutes(deps: { db: Db }) {
  const routes = new Hono()

  routes.get('/sources/:id/blocks', async (c) => {
    const id = c.req.param('id')
    if (!PATH_SAFE_ID.test(id)) return c.json({ error: 'bad_source_id' }, 400)

    const source = await findSourceInRecentRuns(deps.db, id)
    if (!source) return c.json({ error: 'source_not_found' }, 404)

    const hash = createHash('sha256')
      .update(`${source.id}:${source.text}`)
      .digest('hex')
      .slice(0, 24)
    const etag = `"blocks-${hash}"`

    c.header('ETag', etag)
    c.header('Cache-Control', 'private, max-age=3600')

    const ifNoneMatch = c.req.header('if-none-match')
    const candidates = (ifNoneMatch ?? '')
      .split(',')
      .map((token) => token.trim().replace(/^W\//, ''))
    if (candidates.includes(etag)) return c.body(null, 304)

    const blocks = deriveBlocks(source.text)
    return c.json({
      source: {
        id: source.id,
        title: source.title,
        url: source.url,
        ...(source.fetchedAt ? { fetchedAt: source.fetchedAt } : {}),
      },
      blocks,
    })
  })

  return routes
}
