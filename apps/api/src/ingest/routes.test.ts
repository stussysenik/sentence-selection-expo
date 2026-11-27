import { describe, expect, test } from 'vitest'
import { foldEvents } from '@repo/core'
import { createApp } from '../app'
import { createStaticAdapter } from '../adapters'
import { loadConfig } from '../config'
import { createLlm } from '../llm'
import { createMemoryRejectionLog } from '../rejections'

function fixture() {
  const config = loadConfig({
    PORT: '8787',
    SOURCE_ADAPTERS: 'mock',
    MOCK_LLM_MODE: 'good',
    REJECTION_LOG_PATH: '/tmp/ingest-routes-test.jsonl',
  })
  return createApp({
    config,
    llm: createLlm(config),
    adapters: [createStaticAdapter('mock', [])],
    rejectionLog: createMemoryRejectionLog(),
    now: () => 0,
    newRequestId: () => 'req-test',
  })
}

type IngestResponse = {
  storage: string
  files: {
    name: string
    kind: string
    units: number
    unitIds: string[]
    issues: string[]
    quote: string | null
    pointer: string | null
  }[]
  errors: { name: string; reason: string }[]
  accepted: number
  rejected: number
}

describe('ingest routes', () => {
  test('GET /api/formats declares all seven kinds', async () => {
    const response = await fixture().request('/api/formats')
    expect(response.status).toBe(200)
    const data = (await response.json()) as { kinds: string[]; storage: string }
    expect(data.kinds).toEqual([
      'text',
      'html',
      'pdf',
      'image',
      'audio',
      'video',
      'repo',
    ])
    expect(data.storage).toBe('memory')
  })

  test('POST /api/ingest turns a real file into evidence units', async () => {
    const form = new FormData()
    form.append(
      'files',
      new File(
        ['The term runs for twelve months. The fee is waived.'],
        'policy.txt',
        {
          type: 'text/plain',
        },
      ),
    )
    const response = await fixture().request('/api/ingest', {
      method: 'POST',
      body: form,
    })
    expect(response.status).toBe(200)
    const data = (await response.json()) as IngestResponse
    expect(data.accepted).toBe(1)
    expect(data.rejected).toBe(0)
    expect(data.files[0]?.kind).toBe('text')
    expect(data.files[0]?.units).toBe(2)
    expect(data.files[0]?.quote).toContain('twelve months')
    expect(data.files[0]?.pointer).toContain('chars')
  })

  test('an unsupported file is reported in errors, not as success', async () => {
    const form = new FormData()
    form.append('files', new File(['x'], 'malware.exe'))
    const response = await fixture().request('/api/ingest', {
      method: 'POST',
      body: form,
    })
    const data = (await response.json()) as IngestResponse
    expect(data.accepted).toBe(0)
    expect(data.rejected).toBe(1)
    expect(data.errors[0]?.reason).toContain('Unsupported format')
  })

  test('empty upload returns 400', async () => {
    const response = await fixture().request('/api/ingest', {
      method: 'POST',
      body: new FormData(),
    })
    expect(response.status).toBe(400)
  })

  test('GET /api/evidence/:id returns the stored unit', async () => {
    const form = new FormData()
    form.append('files', new File(['A clause is binding.'], 'clause.txt'))
    const ingest = await fixture().request('/api/ingest', {
      method: 'POST',
      body: form,
    })
    const data = (await ingest.json()) as IngestResponse
    const id = data.files[0]?.unitIds[0]
    expect(id).toBeDefined()
    const response = await fixture().request(`/api/evidence/${id}`)
    expect(response.status).toBe(200)
    const unit = (await response.json()) as {
      text: string
      pointer: { kind: string }
    }
    expect(unit.text).toContain('binding')
    expect(unit.pointer.kind).toBe('text')
  })

  test('POST /api/replay verifies a trace and rejects a tampered one', async () => {
    const app = fixture()
    const events = [
      {
        type: 'candidate' as const,
        sourceId: 's1',
        unitId: 'u1',
        rank: 1,
        at: 't0',
      },
      {
        type: 'gate' as const,
        unitId: 'u1',
        gate: 'G8_OFFSET',
        passed: true,
        reason: 'verified',
        at: 't1',
      },
      { type: 'selected' as const, unitId: 'u1', at: 't2' },
    ]
    const traceHash = foldEvents(events).traceHash
    const good = await app.request('/api/replay', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ events, traceHash }),
    })
    expect((await good.json()) as { ok: boolean }).toMatchObject({ ok: true })

    const bad = await app.request('/api/replay', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ events: [...events].reverse(), traceHash }),
    })
    expect((await bad.json()) as { ok: boolean }).toMatchObject({ ok: false })
  })
})
