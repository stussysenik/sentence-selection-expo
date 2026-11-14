import { describe, expect, test } from 'vitest'
import type { Source } from '@repo/core'

import { createStaticAdapter } from './adapters'
import { createApp } from './app'
import { loadConfig } from './config'
import { createDb, migrateDb } from './db/client'
import { createLlm } from './llm'
import { createMemoryRejectionLog } from './rejections'

const corpus: Source[] = [
  {
    id: 'sky',
    url: 'https://example.com/sky',
    title: 'Why the sky is blue',
    text: 'Blue light scatters more than red light in the atmosphere. Shorter wavelengths scatter most strongly.',
  },
]

async function fixture() {
  const config = loadConfig({
    PORT: '8787',
    SOURCE_ADAPTERS: 'mock',
    MOCK_LLM_MODE: 'good',
    REJECTION_LOG_PATH: '/tmp/sentence-selection-sources-test.jsonl',
  })
  const database = createDb({ ...config, DB_FILE: ':memory:' })
  await migrateDb(database)
  const app = createApp({
    config,
    llm: createLlm(config),
    adapters: [createStaticAdapter('mock', corpus)],
    rejectionLog: createMemoryRejectionLog(),
    db: database.db,
    storage: 'local',
    now: () => 1_800_000_000_000,
    newRequestId: () => 'req-blocks-test',
  })

  // persist one run so the source lookup has something to find
  await app.request('/api/threads', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 'thread-blocks' }),
  })
  const selected = await app.request('/api/select', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      query: 'Why is the sky blue?',
      threadId: 'thread-blocks',
    }),
  })
  expect(selected.status).toBe(200)

  return { app }
}

async function json<T>(response: Response): Promise<T> {
  return (await response.json()) as T
}

describe('GET /api/sources/:id/blocks', () => {
  test('serves sanitized blocks with raw-text ranges and never leaks raw html wholesale', async () => {
    const { app } = await fixture()

    const response = await app.request('/api/sources/sky/blocks')
    expect(response.status).toBe(200)
    expect(response.headers.get('etag')).toMatch(/^"blocks-[a-f0-9]{24}"$/)
    expect(response.headers.get('cache-control')).toBe('private, max-age=3600')

    const data = await json<{
      source: { id: string; title: string; url: string }
      blocks: Array<{
        id: string
        kind: string
        html: string
        text: string
        start: number
        end: number
      }>
    }>(response)

    expect(data.source.id).toBe('sky')
    expect(data.blocks.length).toBeGreaterThan(0)
    expect(data.blocks[0]?.kind).toBe('paragraph')
    expect(data.blocks[0]?.text).toContain('Blue light scatters')
    for (const block of data.blocks) {
      expect(block.end).toBeGreaterThan(block.start)
      expect(block.html).not.toContain('<script')
    }
  })

  test('honours If-None-Match with a 304 and no body', async () => {
    const { app } = await fixture()

    const first = await app.request('/api/sources/sky/blocks')
    const etag = first.headers.get('etag')
    expect(etag).toBeTruthy()

    const second = await app.request('/api/sources/sky/blocks', {
      headers: { 'if-none-match': etag ?? '' },
    })
    expect(second.status).toBe(304)
    expect(await second.text()).toBe('')
  })

  test('rejects malformed ids with 400', async () => {
    const { app } = await fixture()
    const response = await app.request('/api/sources/BAD_ID/blocks')
    expect(response.status).toBe(400)
    expect((await json<{ error: string }>(response)).error).toBe('bad_source_id')
  })

  test('returns 404 for a source that no recent run contains', async () => {
    const { app } = await fixture()
    const response = await app.request('/api/sources/unknownsource/blocks')
    expect(response.status).toBe(404)
    expect((await json<{ error: string }>(response)).error).toBe('source_not_found')
  })
})
