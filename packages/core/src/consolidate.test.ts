import { describe, expect, test } from 'vitest'
import { consolidateSelections, SelectResponseSchema } from './index'

const response = SelectResponseSchema.parse({
  requestId: 'req-1',
  query: 'Why is the sky blue and how do volcanoes work?',
  results: [
    {
      prompt: 'Why is the sky blue',
      status: 'selected',
      selection: {
        id: 'sky_s_0',
        text: 'Blue light scatters more than red light in the atmosphere.',
        start: 0,
        end: 57,
        sourceId: 'sky',
        sourceUrl: 'https://example.com/sky',
        sourceTitle: 'Why the sky is blue',
        citation: 1,
      },
      candidates: 3,
      strategy: 'lexical_floor',
    },
    {
      prompt: 'How do volcanoes work',
      status: 'selected',
      selection: {
        id: 'volcanoes_s_0',
        text: 'Magma rises through cracks in the crust.',
        start: 0,
        end: 41,
        sourceId: 'volcanoes',
        sourceUrl: 'https://example.com/volcanoes',
        sourceTitle: 'How volcanoes work',
        citation: 2,
      },
      candidates: 3,
      strategy: 'lexical_floor',
    },
    {
      prompt: 'Why is the sky blue',
      status: 'selected',
      selection: {
        id: 'sky_s_0',
        text: 'Blue light scatters more than red light in the atmosphere.',
        start: 0,
        end: 57,
        sourceId: 'sky',
        sourceUrl: 'https://example.com/sky',
        sourceTitle: 'Why the sky is blue',
        citation: 1,
      },
      candidates: 3,
      strategy: 'lexical_floor',
    },
    {
      prompt: 'Passport renewal',
      status: 'rejected',
      rejection: {
        gate: 'G0_NO_CANDIDATES',
        message: 'No candidates were retrieved.',
      },
      candidates: 0,
      strategy: 'lexical_floor',
    },
  ],
  sources: [],
  meta: {
    provider: 'mock:good',
    decomposedBy: 'heuristic',
    strategy: 'lexical_floor',
    topK: 10,
    candidates: 6,
    selected: 3,
    rejected: 1,
    durationMs: 0,
  },
})

describe('consolidateSelections', () => {
  test('joins selected sentences in prompt order and drops duplicates', () => {
    const consolidated = consolidateSelections(response)

    expect(consolidated.text).toBe(
      'Blue light scatters more than red light in the atmosphere. Magma rises through cracks in the crust.',
    )
    expect(consolidated.segments.map((segment) => segment.citation)).toEqual([1, 2])
    expect(consolidated.segments[0]?.sourceUrl).toBe('https://example.com/sky')
  })
})

describe('derived payload (answer-surface-v2 additive fields)', () => {
  const base = {
    requestId: 'req-2',
    query: 'Solve x**2 - 4 = 0',
    results: [],
    sources: [],
    meta: {
      provider: 'mock:good',
      decomposedBy: 'heuristic' as const,
      strategy: 'lexical_floor' as const,
      topK: 10,
      candidates: 0,
      selected: 0,
      rejected: 0,
      durationMs: 1,
    },
  }

  test('parses derived blocks with optional detail and solution', () => {
    const parsed = SelectResponseSchema.parse({
      ...base,
      meta: { ...base.meta, mathComplexity: 'complex' },
      derived: [
        {
          class: 'computed',
          label: 'COMPUTED — DERIVED, NOT FROM YOUR SOURCES',
          solution: 'x = \\frac{5}{3}',
          steps: [
            { latex: 'x^2 - 4 = 0', status: 'unchecked' },
            {
              latex: 'x = \\frac{5}{3}',
              status: 'failed',
              detail: 'back-substitution failed',
            },
          ],
        },
      ],
    })
    expect(parsed.derived?.[0]?.solution).toBe('x = \\frac{5}{3}')
    expect(parsed.derived?.[0]?.steps[1]?.detail).toBe('back-substitution failed')
    expect(parsed.meta.mathComplexity).toBe('complex')
  })

  test('parses a legacy derived block with no optional fields', () => {
    const parsed = SelectResponseSchema.parse({
      ...base,
      derived: [
        {
          class: 'verified',
          steps: [{ latex: 'a = b', status: 'checked' }],
        },
      ],
    })
    expect(parsed.derived?.[0]?.solution).toBeUndefined()
    expect(parsed.meta.mathComplexity).toBeUndefined()
  })

  test('rejects a mathComplexity value outside the enum', () => {
    const result = SelectResponseSchema.safeParse({
      ...base,
      meta: { ...base.meta, mathComplexity: 'extreme' },
    })
    expect(result.success).toBe(false)
  })
})
