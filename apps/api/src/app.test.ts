import { describe, expect, test } from 'vitest'
import { SelectResponseSchema } from '@repo/core'
import type { MockMode, Source } from '@repo/core'
import { createApp } from './app'
import { createStaticAdapter } from './adapters'
import { SourceProviderError } from './adapters/types'
import { loadConfig } from './config'
import { ProviderError, createLlm } from './llm'
import { createMemoryRejectionLog } from './rejections'

const corpus: Source[] = [
  {
    id: 'sky',
    url: 'https://example.com/sky',
    title: 'Why the sky is blue',
    text: 'Blue light scatters more than red light in the atmosphere. Sunlight contains every visible color. The ocean is not the reason.',
  },
  {
    id: 'volcanoes',
    url: 'https://example.com/volcanoes',
    title: 'How volcanoes work',
    text: 'Magma rises through cracks in the crust. Pressure builds until an eruption releases gas and lava. Volcanoes also form island chains.',
  },
  {
    id: 'passport',
    url: 'https://example.com/passport',
    title: 'Passport renewal',
    text: 'A passport renewal requires a photo and a fee. Processing takes several weeks. Check the expiry date before booking travel.',
  },
]

function fixture(options: { mode?: MockMode; sources?: Source[] } = {}) {
  const config = loadConfig({
    PORT: '8787',
    SOURCE_ADAPTERS: 'mock',
    MOCK_LLM_MODE: options.mode ?? 'good',
    REJECTION_LOG_PATH: '/tmp/sentence-selection-test.jsonl',
  })
  const rejectionLog = createMemoryRejectionLog()
  const app = createApp({
    config,
    llm: createLlm(config),
    adapters: [createStaticAdapter('mock', options.sources ?? corpus)],
    rejectionLog,
    now: () => 0,
    newRequestId: () => 'req-test',
  })

  return { app, rejectionLog }
}

type TestOutcome = {
  status: 'selected' | 'rejected'
  rejection?: { gate: string }
  selection?: {
    sourceId: string
    start: number
    end: number
    text: string
  }
}

type TestResponse = {
  results: TestOutcome[]
  meta: { selected: number; rejected: number }
  sources: Array<{ id: string; text: string }>
  error?: string
}

async function json<T>(response: Response): Promise<T> {
  return (await response.json()) as T
}

async function select(
  app: ReturnType<typeof createApp>,
  body: unknown,
): Promise<Response> {
  return app.request('/api/select', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

describe('GET /health', () => {
  test('reports the deterministic provider and adapters', async () => {
    const { app } = fixture()
    const response = await app.request('/health')
    const data = await json<{ ok: boolean; provider: string; adapters: string[] }>(
      response,
    )

    expect(response.status).toBe(200)
    expect(data).toMatchObject({
      ok: true,
      provider: 'mock:good',
      adapters: ['mock'],
    })
  })
})

describe('POST /api/select', () => {
  test('returns a schema-valid response with exact source offsets', async () => {
    const { app } = fixture()
    const response = await select(app, {
      query: 'Why is the sky blue and how do volcanoes work?',
    })
    const data = await json<TestResponse>(response)

    expect(response.status).toBe(200)
    expect(response.headers.get('x-request-id')).toBe('req-test')
    expect(SelectResponseSchema.safeParse(data).success).toBe(true)
    expect(data.meta.selected).toBeGreaterThanOrEqual(2)
    expect(data.meta.rejected).toBe(0)

    for (const result of data.results) {
      if (result.status !== 'selected' || !result.selection) continue
      const source = data.sources.find(
        (item) => item.id === result.selection?.sourceId,
      )
      expect(source).toBeDefined()
      expect(source?.text.slice(result.selection.start, result.selection.end)).toBe(
        result.selection.text,
      )
    }
  })

  test('rejects invalid JSON and empty queries before retrieval', async () => {
    const { app } = fixture()
    const invalid = await select(app, '{')
    const empty = await select(app, { query: '   ' })

    expect(invalid.status).toBe(400)
    expect((await json<{ error: string }>(invalid)).error).toBe('invalid_json')
    expect(empty.status).toBe(400)
    expect((await json<{ error: string }>(empty)).error).toBe('invalid_request')
  })

  test('logs prose responses and never exposes the raw response', async () => {
    const { app, rejectionLog } = fixture({ mode: 'prose' })
    const response = await select(app, { query: 'Why is the sky blue?' })
    const data = await json<TestResponse>(response)

    expect(response.status).toBe(200)
    expect(data.results[0]?.status).toBe('rejected')
    expect(data.results[0]?.rejection?.gate).toBe('G1_PARSE')
    expect(rejectionLog.records).toHaveLength(1)
    expect(rejectionLog.records[0]?.gate).toBe('G1_PARSE')
    expect(JSON.stringify(data)).not.toContain('The closest sentence')
  })

  test('rejects out-of-set ids and ungrounded sentences', async () => {
    const outOfSet = await select(fixture({ mode: 'out_of_set' }).app, {
      query: 'Why is the sky blue?',
    })
    const outData = await json<TestResponse>(outOfSet)
    expect(outData.results[0]?.rejection?.gate).toBe('G2_MEMBERSHIP')

    const ungrounded = await select(fixture({ mode: 'ungrounded' }).app, {
      query: 'Why is the sky blue?',
      strategy: 'none',
    })
    const ungroundedData = await json<TestResponse>(ungrounded)
    expect(ungroundedData.results[0]?.rejection?.gate).toBe('G4_GROUNDING')
  })

  test('reports no candidates as G0', async () => {
    const { app } = fixture({
      sources: [
        {
          id: 'unrelated',
          url: 'https://example.com/unrelated',
          title: 'Unrelated',
          text: 'Bananas are yellow.',
        },
      ],
    })
    const response = await select(app, { query: 'Why is the sky blue?' })
    const data = await json<TestResponse>(response)

    expect(data.results[0]?.status).toBe('rejected')
    expect(data.results[0]?.rejection?.gate).toBe('G0_NO_CANDIDATES')
  })

  test('language model failure degrades per prompt to G5_RUNTIME with 200, never a run-fatal 503', async () => {
    const config = loadConfig({ PORT: '8787', SOURCE_ADAPTERS: 'mock' })
    const app = createApp({
      config,
      llm: {
        name: 'broken',
        complete: async () => {
          throw new ProviderError('down', 503)
        },
      },
      adapters: [createStaticAdapter('mock', corpus)],
      rejectionLog: createMemoryRejectionLog(),
      now: () => 0,
      newRequestId: () => 'req-test',
    })

    const response = await select(app, { query: 'Why is the sky blue?' })
    expect(response.status).toBe(200)
    const data = await json<TestResponse>(response)
    expect(data.results.every((r) => r.status === 'rejected')).toBe(true)
    expect(data.results[0]?.rejection?.gate).toBe('G5_RUNTIME')
    expect(SelectResponseSchema.safeParse(data).success).toBe(true)
  })

  test('provider timeout degrades to G5_RUNTIME with 200 and a degraded marker', async () => {
    const config = loadConfig({ PORT: '8787', SOURCE_ADAPTERS: 'mock' })
    const app = createApp({
      config,
      llm: {
        name: 'timeout',
        complete: async () => {
          const error = new Error('The operation timed out.')
          error.name = 'TimeoutError'
          throw error
        },
      },
      adapters: [createStaticAdapter('mock', corpus)],
      rejectionLog: createMemoryRejectionLog(),
      now: () => 0,
      newRequestId: () => 'req-test',
    })

    const response = await select(app, { query: 'Why is the sky blue?' })
    expect(response.status).toBe(200)
    const data = await json<TestResponse & { meta: Record<string, unknown> }>(
      response,
    )
    expect(data.results[0]?.rejection?.gate).toBe('G5_RUNTIME')
    expect(data.meta.degraded).toMatchObject({ stage: 'decompose' })
  })

  test('a failing source adapter resolves to G0_NO_CANDIDATES with 200 and an adapters report', async () => {
    const config = loadConfig({ PORT: '8787', SOURCE_ADAPTERS: 'mock' })
    const app = createApp({
      config,
      llm: createLlm(config),
      adapters: [
        {
          name: 'broken',
          async search() {
            throw new SourceProviderError('broken', 'Search failed.', 503)
          },
        },
      ],
      rejectionLog: createMemoryRejectionLog(),
      now: () => 0,
      newRequestId: () => 'req-test',
    })

    const response = await select(app, { query: 'Why is the sky blue?' })
    expect(response.status).toBe(200)
    const data = await json<TestResponse & { meta: Record<string, unknown> }>(
      response,
    )
    expect(data.results[0]?.rejection?.gate).toBe('G0_NO_CANDIDATES')
    expect(data.meta.adapters).toEqual([
      { name: 'broken', ok: false, sources: 0, failed: 1 },
    ])
  })

  test('enforces the body limit', async () => {
    const { app } = fixture()
    const response = await select(app, { query: 'x'.repeat(70_000) })
    expect(response.status).toBe(413)
  })

  test('answers CORS preflight for the app origin', async () => {
    const { app } = fixture()
    const response = await app.request('/api/select', {
      method: 'OPTIONS',
      headers: {
        origin: 'http://localhost:8081',
        'access-control-request-method': 'POST',
      },
    })

    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })
})
