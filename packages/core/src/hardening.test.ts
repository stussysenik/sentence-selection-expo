import { describe, expect, test } from 'vitest'
import { SelectResponseSchema, createMockComplete, runSelection } from './index'
import type {
  AdapterReport,
  Complete,
  CompleteInput,
  RunSummary,
  Source,
} from './index'

const sky: Source = {
  id: 'sky',
  url: 'https://example.com/sky',
  title: 'Why the sky is blue',
  text: 'The sky is blue because of Rayleigh scattering of sunlight.',
}
const volcano: Source = {
  id: 'volcano',
  url: 'https://example.com/volcano',
  title: 'Volcanoes',
  text: 'Volcanoes explode when pressure builds underground.',
}

const twoPromptComplete: Complete = async (input: CompleteInput) => {
  if (input.task === 'decompose')
    return '{"prompts":["the sky explained plainly","why volcanoes explode"]}'
  const match = input.user.match(/([a-z0-9-]+_s_\d+):/)
  return JSON.stringify({ selected: match?.[1] ?? 'volcano_s_1' })
}

describe('per-prompt fault isolation', () => {
  test('a throwing select resolves G5_RUNTIME for that prompt; siblings keep their outcome', async () => {
    const complete: Complete = async (input) => {
      if (input.task === 'decompose') return twoPromptComplete(input)
      if (input.user.includes('explode')) throw new Error('provider exploded')
      return twoPromptComplete(input)
    }
    const response = await runSelection({
      requestId: 'req-isolation',
      query: 'the sky explained plainly and why volcanoes explode',
      llm: { complete, name: 'test:complete' },
      searchSources: async (prompt) => (prompt.includes('sky') ? [sky] : [volcano]),
      now: () => 0,
    })

    expect(SelectResponseSchema.safeParse(response).success).toBe(true)
    expect(response.results).toHaveLength(2)
    const skyResult = response.results[0]
    const volcanoResult = response.results[1]
    expect(skyResult?.status).toBe('selected')
    expect(volcanoResult?.status).toBe('rejected')
    if (volcanoResult?.status === 'rejected') {
      expect(volcanoResult.rejection.gate).toBe('G5_RUNTIME')
      expect(volcanoResult.rejection.message).toContain('provider exploded')
    }
    expect(response.meta.degraded?.stage).toBe('select')
    expect(response.meta.selected).toBe(1)
    expect(response.meta.rejected).toBe(1)
  })

  test('a throwing search for one prompt isolates to that prompt', async () => {
    const response = await runSelection({
      requestId: 'req-search-fail',
      query: 'the sky explained plainly and why volcanoes explode',
      llm: { complete: twoPromptComplete, name: 'test:complete' },
      searchSources: async (prompt) => {
        if (prompt.includes('explode')) throw new Error('exa 503')
        return [sky]
      },
      now: () => 0,
    })

    expect(response.results[0]?.status).toBe('selected')
    expect(response.results[1]?.status).toBe('rejected')
    if (response.results[1]?.status === 'rejected') {
      expect(response.results[1].rejection.gate).toBe('G5_RUNTIME')
      expect(response.results[1].rejection.message).toContain('exa 503')
    }
    expect(response.meta.degraded?.stage).toBe('search')
  })

  test('when every prompt throws, the run resolves with all-rejected outcomes', async () => {
    const response = await runSelection({
      requestId: 'req-all-fail',
      query: 'the sky explained plainly and why volcanoes explode',
      llm: {
        complete: async (input) => {
          if (input.task === 'decompose') return twoPromptComplete(input)
          throw new Error('everything broke')
        },
        name: 'test:complete',
      },
      searchSources: async () => [sky, volcano],
      now: () => 0,
    })

    expect(response.results.every((r) => r.status === 'rejected')).toBe(true)
    expect(response.meta.selected).toBe(0)
    expect(response.meta.rejected).toBe(2)
    expect(SelectResponseSchema.safeParse(response).success).toBe(true)
  })
})

describe('visible degradation', () => {
  test('decompose failure downgrades to fallback and marks meta.degraded', async () => {
    const response = await runSelection({
      requestId: 'req-fallback',
      query: 'Why is the sky blue?',
      llm: {
        complete: async (input) => {
          if (input.task === 'decompose') throw new Error('llm down')
          return createMockComplete('good')(input)
        },
        name: 'test:complete',
      },
      searchSources: async () => [sky],
      now: () => 0,
    })

    expect(response.meta.decomposedBy).toBe('fallback')
    expect(response.meta.degraded?.stage).toBe('decompose')
    expect(response.meta.degraded?.reason).toBeTruthy()
  })

  test('empty decomposition downgrades to a single fallback prompt with a degraded marker', async () => {
    const response = await runSelection({
      requestId: 'req-noprompts',
      query: 'Why is the sky blue?',
      llm: {
        complete: async (input) => {
          if (input.task === 'decompose') return '{"prompts":[]}'
          return createMockComplete('good')(input)
        },
        name: 'test:complete',
      },
      searchSources: async () => [sky],
      now: () => 0,
    })

    expect(response.results).toHaveLength(1)
    expect(response.meta.decomposedBy).toBe('fallback')
    expect(response.meta.candidates).toBeGreaterThan(0)
    expect(response.meta.degraded?.stage).toBe('decompose')
    expect(response.meta.degraded?.reason).toBe('no_prompts')
  })
})

describe('rejection sink and run summary', () => {
  test('sink drops are counted without blocking selection', async () => {
    let sinkCalls = 0
    const response = await runSelection({
      requestId: 'req-sink',
      query: 'Why is the sky blue?',
      llm: { complete: createMockComplete('prose'), name: 'mock:prose' },
      searchSources: async () => [sky],
      rejectionSinkMaxPending: 0,
      onRejection: async () => {
        sinkCalls += 1
      },
      now: () => 0,
    })

    expect(sinkCalls).toBe(0)
    expect(response.results[0]?.status).toBe('rejected')
    let summary: RunSummary | undefined
    await runSelection({
      requestId: 'req-sink-summary',
      query: 'Why is the sky blue?',
      llm: { complete: createMockComplete('prose'), name: 'mock:prose' },
      searchSources: async () => [sky],
      rejectionSinkMaxPending: 0,
      onRejection: async () => undefined,
      onRunSummary: (record) => {
        summary = record
      },
      now: () => 0,
    })
    expect(summary?.rejectionSinkDrops).toBe(1)
  })

  test('adapter settlement flows into meta and the run summary', async () => {
    const adapters: AdapterReport[] = [
      { name: 'exa', ok: false, sources: 0, failed: 1 },
      { name: 'tavily', ok: true, sources: 1, failed: 0 },
    ]
    const summaries: RunSummary[] = []
    const response = await runSelection({
      requestId: 'req-adapters',
      query: 'Why is the sky blue?',
      llm: { complete: createMockComplete('good'), name: 'mock:good' },
      searchSources: async () => ({ sources: [sky], adapters }),
      onRunSummary: (record) => summaries.push(record),
      metaExtras: {
        links: [{ url: 'https://x.com/post', status: 'disabled' }],
        persisted: false,
      },
      now: () => 0,
    })

    expect(response.meta.adapters).toEqual(adapters)
    expect(response.meta.links).toEqual([
      { url: 'https://x.com/post', status: 'disabled' },
    ])
    expect(response.meta.persisted).toBe(false)
    expect(summaries).toHaveLength(1)
    expect(summaries[0]?.adapters).toEqual(adapters)
    expect(summaries[0]?.links?.[0]?.status).toBe('disabled')
    expect(summaries[0]?.links?.[0]).toEqual({ status: 'disabled' })
    expect(summaries[0]?.degraded?.stage).toBe('search')
    expect(SelectResponseSchema.safeParse(response).success).toBe(true)
  })
})

describe('contract evolution', () => {
  test('new meta keys parse; legacy meta parses; unknown keys still fail strict', () => {
    const base = {
      requestId: 'req',
      query: 'q',
      results: [],
      sources: [],
    }
    const legacy = {
      ...base,
      meta: {
        provider: 'mock',
        decomposedBy: 'llm',
        strategy: 'none',
        topK: 10,
        candidates: 0,
        selected: 0,
        rejected: 0,
        durationMs: 1,
      },
    }
    expect(SelectResponseSchema.safeParse(legacy).success).toBe(true)

    const extended = {
      ...base,
      meta: {
        ...legacy.meta,
        persisted: true,
        adapters: [{ name: 'exa', ok: true, sources: 3, failed: 0 }],
        links: [{ url: 'https://a.example/b', status: 'ok' }],
        degraded: { stage: 'search', reason: 'exa_timeout' },
      },
    }
    expect(SelectResponseSchema.safeParse(extended).success).toBe(true)

    const unknownKey = {
      ...base,
      meta: { ...legacy.meta, bogus: true },
    }
    expect(SelectResponseSchema.safeParse(unknownKey).success).toBe(false)
  })

  test("decomposedBy rejects the removed 'single' value", () => {
    const legacy = {
      requestId: 'req',
      query: 'q',
      results: [],
      sources: [],
      meta: {
        provider: 'mock',
        decomposedBy: 'single',
        strategy: 'none',
        topK: 10,
        candidates: 0,
        selected: 0,
        rejected: 0,
        durationMs: 1,
      },
    }
    expect(SelectResponseSchema.safeParse(legacy).success).toBe(false)
  })

  test('G5_RUNTIME is an accepted gate code', () => {
    const rejected = {
      requestId: 'req',
      query: 'q',
      results: [
        {
          prompt: 'p',
          status: 'rejected',
          rejection: { gate: 'G5_RUNTIME', message: 'provider exploded' },
          candidates: 2,
          strategy: 'none',
        },
      ],
      sources: [],
      meta: {
        provider: 'mock',
        decomposedBy: 'llm',
        strategy: 'none',
        topK: 10,
        candidates: 2,
        selected: 0,
        rejected: 1,
        durationMs: 1,
      },
    }
    expect(SelectResponseSchema.safeParse(rejected).success).toBe(true)
  })
})
