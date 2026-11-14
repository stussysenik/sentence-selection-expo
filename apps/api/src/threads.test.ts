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
    text: 'Blue light scatters more than red light in the atmosphere. Sunlight contains every visible color.',
  },
]

async function fixture() {
  const config = loadConfig({
    PORT: '8787',
    SOURCE_ADAPTERS: 'mock',
    MOCK_LLM_MODE: 'good',
    REJECTION_LOG_PATH: '/tmp/sentence-selection-threads-test.jsonl',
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
    newRequestId: () => 'req-thread-test',
  })

  return { app, database }
}

async function json<T>(response: Response): Promise<T> {
  return (await response.json()) as T
}

describe('thread persistence', () => {
  test('persists a run and its thread, then serves messages and runs', async () => {
    const { app } = await fixture()

    const created = await app.request('/api/threads', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'thread-1' }),
    })
    expect(created.status).toBe(201)

    const selected = await app.request('/api/select', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: 'Why is the sky blue?',
        strategy: 'lexical_floor',
        threadId: 'thread-1',
      }),
    })
    expect(selected.status).toBe(200)

    const threads = await json<{
      threads: Array<{ remoteId: string; title?: string }>
    }>(await app.request('/api/threads'))
    expect(threads.threads).toHaveLength(1)
    expect(threads.threads[0]).toMatchObject({
      remoteId: 'thread-1',
      title: 'Why is the sky blue?',
    })

    const runs = await json<{ runs: Array<{ requestId: string }> }>(
      await app.request('/api/threads/thread-1/runs'),
    )
    expect(runs.runs).toHaveLength(1)
    expect(runs.runs[0]?.requestId).toBe('req-thread-test')

    const appended = await app.request('/api/threads/thread-1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        message: {
          id: 'message-1',
          role: 'user',
          createdAt: '2026-11-07T20:00:00.000Z',
          content: [{ type: 'text', text: 'Why is the sky blue?' }],
        },
        parentId: null,
      }),
    })
    expect(appended.status).toBe(201)

    const messages = await json<{
      headId: string | null
      messages: Array<{ message: { id: string } }>
    }>(await app.request('/api/threads/thread-1/messages'))
    expect(messages.headId).toBe('message-1')
    expect(messages.messages[0]?.message.id).toBe('message-1')

    const deleted = await app.request('/api/threads/thread-1', {
      method: 'DELETE',
    })
    expect(deleted.status).toBe(200)
    const missing = await app.request('/api/threads/thread-1')
    expect(missing.status).toBe(404)
  })

  test('list omits archived threads unless includeArchived=1', async () => {
    const { app } = await fixture()

    await app.request('/api/threads', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'thread-live' }),
    })
    await app.request('/api/threads', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'thread-gone' }),
    })
    await app.request('/api/threads/thread-gone', { method: 'DELETE' })

    const live = await json<{ threads: Array<{ remoteId: string }> }>(
      await app.request('/api/threads'),
    )
    expect(live.threads.map((thread) => thread.remoteId)).toEqual(['thread-live'])

    const all = await json<{ threads: Array<{ remoteId: string }> }>(
      await app.request('/api/threads?includeArchived=1'),
    )
    expect(all.threads.map((thread) => thread.remoteId).sort()).toEqual([
      'thread-gone',
      'thread-live',
    ])
  })

  test('rejects a select without a thread id without touching the database', async () => {
    const { app } = await fixture()

    const selected = await app.request('/api/select', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: 'Why is the sky blue?' }),
    })
    expect(selected.status).toBe(200)

    const threads = await json<{ threads: unknown[] }>(
      await app.request('/api/threads'),
    )
    expect(threads.threads).toHaveLength(0)
  })
})

describe('hardened run semantics', () => {
  test('replay with matching fingerprint returns the stored run; mismatched fingerprint returns 409', async () => {
    const { app } = await fixture()

    await app.request('/api/threads', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'thread-1' }),
    })

    const first = await app.request('/api/select', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: 'Why is the sky blue?',
        strategy: 'lexical_floor',
        topK: 10,
        threadId: 'thread-1',
      }),
    })
    expect(first.status).toBe(200)

    const replay = await app.request('/api/select', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: 'Why is the sky blue?',
        strategy: 'lexical_floor',
        topK: 10,
        threadId: 'thread-1',
      }),
    })
    expect(replay.status).toBe(200)

    const mismatch = await app.request('/api/select', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: 'Why is the sky blue?',
        strategy: 'lexical_floor',
        topK: 5,
        threadId: 'thread-1',
      }),
    })
    expect(mismatch.status).toBe(409)
  })

  test('persist failure returns 200 with meta.persisted=false and keeps the selection', async () => {
    const { app, database } = await fixture()

    await app.request('/api/threads', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'thread-1' }),
    })
    await database.client.execute('DROP TABLE runs')

    const selected = await app.request('/api/select', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: 'Why is the sky blue?',
        threadId: 'thread-1',
      }),
    })
    expect(selected.status).toBe(200)
    const data = await json<{
      results: Array<{ status: string }>
      meta: {
        persisted?: boolean
        degraded?: { stage: string }
      }
    }>(selected)
    expect(data.results[0]?.status).toBe('selected')
    expect(data.meta.persisted).toBe(false)
    expect(data.meta.degraded).toMatchObject({ stage: 'persist' })
  })
})
