import { rm } from 'node:fs/promises'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { createApp } from '../app'
import { createStaticAdapter } from '../adapters'
import { loadConfig } from '../config'
import { createDb, migrateDb, type Database } from '../db/client'
import { createLlm } from '../llm'
import { createMemoryRejectionLog } from '../rejections'

const DB_PATH = '/tmp/sentence-selection-evidence-test.db'
let database: Database

beforeAll(async () => {
  await rm(DB_PATH, { force: true })
  const config = loadConfig({
    PORT: '8787',
    SOURCE_ADAPTERS: 'mock',
    MOCK_LLM_MODE: 'good',
    REJECTION_LOG_PATH: '/tmp/ingest-db-test.jsonl',
    TURSO_DATABASE_URL: `file:${DB_PATH}`,
  })
  database = createDb(config)
  await migrateDb(database)
})

afterAll(async () => {
  await database.client.close()
  await rm(DB_PATH, { force: true })
})

function fixture() {
  const config = loadConfig({
    PORT: '8787',
    SOURCE_ADAPTERS: 'mock',
    MOCK_LLM_MODE: 'good',
    REJECTION_LOG_PATH: '/tmp/ingest-db-test.jsonl',
    TURSO_DATABASE_URL: `file:${DB_PATH}`,
  })
  return createApp({
    config,
    llm: createLlm(config),
    adapters: [createStaticAdapter('mock', [])],
    rejectionLog: createMemoryRejectionLog(),
    db: database.db,
    storage: 'local',
    now: () => 0,
    newRequestId: () => 'req-test',
  })
}

async function ingestDraft(tenant: string) {
  const form = new FormData()
  form.append(
    'files',
    new File(
      ['The fee is waived after twelve months. The budget was approved in Q3.'],
      'policy.txt',
    ),
  )
  return fixture().request('/api/ingest', {
    method: 'POST',
    headers: { 'x-tenant-id': tenant },
    body: form,
  })
}

describe('tenanted database evidence', () => {
  test('declares database storage', async () => {
    const response = await fixture().request('/api/formats')
    const data = (await response.json()) as { storage: string }
    expect(data.storage).toBe('database')
  })

  test('persists bytes, pointers and version across a new app instance', async () => {
    const response = await ingestDraft('tenant-a')
    expect(response.status).toBe(200)
    const data = (await response.json()) as {
      storage: string
      tenantId: string
      files: { unitIds: string[] }[]
    }
    expect(data.storage).toBe('database')
    expect(data.tenantId).toBe('tenant-a')

    const id = data.files[0]?.unitIds[0]
    expect(id).toBeDefined()
    const read = await fixture().request(`/api/evidence/${id}`, {
      headers: { 'x-tenant-id': 'tenant-a' },
    })
    expect(read.status).toBe(200)
    const unit = (await read.json()) as { text: string; pointer: { kind: string } }
    expect(unit.text).toContain('twelve months')
    expect(unit.pointer.kind).toBe('text')
  })

  test('a different tenant cannot read the unit', async () => {
    await ingestDraft('tenant-b')
    const response = await fixture().request('/api/evidence/missing', {
      headers: { 'x-tenant-id': 'tenant-c' },
    })
    expect(response.status).toBe(404)
  })

  test('lists sources per tenant', async () => {
    const response = await fixture().request('/api/sources', {
      headers: { 'x-tenant-id': 'tenant-b' },
    })
    const data = (await response.json()) as {
      sources: { sourceId: string; kind: string }[]
    }
    expect(data.sources).toHaveLength(1)
    expect(data.sources[0]).toMatchObject({ sourceId: 'policy', kind: 'text' })
  })

  test('audits a draft against the tenant scope and stores its trace', async () => {
    const response = await fixture().request('/api/audit', {
      method: 'POST',
      headers: { 'x-tenant-id': 'tenant-b', 'content-type': 'application/json' },
      body: JSON.stringify({
        draft:
          'The fee is waived after twelve months. The budget doubled overnight.',
      }),
    })
    expect(response.status).toBe(200)
    const data = (await response.json()) as {
      rows: { status: string; reason: string }[]
      traceHash: string
      coverage: { state: string }
      storage: string
    }
    expect(data.rows[0]?.status).toBe('supported')
    expect(data.rows[1]).toMatchObject({
      status: 'unsupported',
      reason: 'no-grounded-unit',
    })
    expect(data.coverage.state).toBe('partial')
    expect(data.storage).toBe('database')

    const replay = await fixture().request('/api/replay', {
      method: 'POST',
      headers: { 'x-tenant-id': 'tenant-b', 'content-type': 'application/json' },
      body: JSON.stringify({ traceId: data.traceHash }),
    })
    expect(replay.status).toBe(200)
    expect((await replay.json()) as { ok: boolean }).toMatchObject({ ok: true })
  })
})
