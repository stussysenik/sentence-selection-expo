import { describe, expect, test } from 'vitest'
import { SelectResponseSchema } from '@repo/core/contracts'
import { consolidateSelections } from '@repo/core'
import { referenceList } from './citations'

const response = SelectResponseSchema.parse({
  requestId: 'req-refs',
  query: 'Why is the sky blue and how do volcanoes work?',
  results: [
    {
      prompt: 'Why is the sky blue',
      status: 'selected',
      selection: {
        id: 'zeta_s_0',
        text: 'Blue light scatters more than red light.',
        start: 0,
        end: 40,
        sourceId: 'zeta',
        sourceUrl: 'https://example.com/zeta',
        sourceTitle: 'Zeta on sky scattering',
        citation: 1,
      },
      candidates: 3,
      strategy: 'lexical_floor',
    },
    {
      prompt: 'How do volcanoes work',
      status: 'selected',
      selection: {
        id: 'alpha_s_0',
        text: 'Magma rises through cracks in the crust.',
        start: 0,
        end: 41,
        sourceId: 'alpha',
        sourceUrl: 'https://example.com/alpha',
        sourceTitle: 'Alpha on volcanoes',
        citation: 2,
      },
      candidates: 3,
      strategy: 'lexical_floor',
    },
  ],
  sources: [
    {
      id: 'alpha',
      url: 'https://example.com/alpha',
      title: 'Alpha on volcanoes',
      text: 'Magma rises through cracks in the crust.',
      provider: 'mock',
    },
    {
      id: 'retrieved-only',
      url: 'https://example.com/retrieved',
      title: 'Retrieved but uncited',
      text: 'Retrieved.',
      provider: 'mock',
    },
    {
      id: 'zeta',
      url: 'https://example.com/zeta',
      title: 'Zeta on sky scattering',
      text: 'Blue light scatters more than red light.',
      provider: 'mock',
    },
  ],
  meta: {
    provider: 'mock',
    decomposedBy: 'llm',
    strategy: 'lexical_floor',
    topK: 10,
    candidates: 6,
    selected: 2,
    rejected: 0,
    durationMs: 10,
  },
})

describe('referenceList', () => {
  test('cited references are numbered by citation, not by array position', () => {
    const list = referenceList(response)
    expect(list.cited.map((entry) => entry.source.id)).toEqual(['zeta', 'alpha'])
    expect(list.cited.map((entry) => entry.citation)).toEqual([1, 2])
  })

  test('footnotes and references agree for every selected segment', () => {
    const consolidated = consolidateSelections(response)
    const citations = consolidated.segments.map((segment) => ({
      citation: segment.citation,
      sourceId: segment.sourceId,
    }))
    const list = referenceList(response)
    expect(
      list.cited.map(({ citation, sourceId }) => ({ citation, sourceId })),
    ).toEqual(citations)
  })

  test('uncited sources keep their original order and carry no citation', () => {
    const list = referenceList(response)
    expect(list.uncited.map((source) => source.id)).toEqual(['retrieved-only'])
  })

  test('one source cited by two segments produces one reference', () => {
    const twice = SelectResponseSchema.parse({
      ...response,
      results: response.results.map((result) =>
        result.status === 'selected'
          ? {
              ...result,
              selection: { ...result.selection, sourceId: 'zeta', citation: 1 },
            }
          : result,
      ),
      sources: response.sources.filter(
        (source) => source.id === 'zeta' || source.id === 'alpha',
      ),
    })
    const list = referenceList(twice)
    expect(list.cited).toHaveLength(1)
    expect(list.cited[0]?.source.id).toBe('zeta')
    expect(list.cited[0]?.citation).toBe(1)
  })
})
