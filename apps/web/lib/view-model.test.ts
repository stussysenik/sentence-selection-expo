import { describe, expect, it } from 'vitest'
import { answerRows } from './view-model'

const selected = {
  prompt: 'sky',
  status: 'selected' as const,
  selection: {
    id: 'sky_s_0',
    text: 'Blue light scatters more.',
    start: 0,
    end: 25,
    sourceId: 'sky',
    sourceUrl: 'https://example.com/sky',
    sourceTitle: 'Sky',
    citation: 1,
  },
  candidates: 2,
  strategy: 'lexical_floor' as const,
}

const rejected = {
  prompt: 'sea',
  status: 'rejected' as const,
  rejection: { gate: 'G0_NO_CANDIDATES' as const, message: 'none' },
  candidates: 0,
  strategy: 'lexical_floor' as const,
}

describe('answer view model', () => {
  it('keeps selected sentences with their citation and source', () => {
    const response = {
      requestId: 'req-1',
      query: 'sky or sea?',
      results: [selected],
      sources: [],
      meta: {
        provider: 'mock:good',
        decomposedBy: 'llm' as const,
        strategy: 'lexical_floor' as const,
        topK: 10,
        candidates: 2,
        selected: 1,
        rejected: 0,
        durationMs: 1,
      },
    }

    expect(answerRows(response)).toEqual([
      {
        id: 'sky_s_0',
        text: 'Blue light scatters more.',
        citation: 1,
        sourceTitle: 'Sky',
        sourceUrl: 'https://example.com/sky',
      },
    ])
  })

  it('drops rejected outcomes without inventing a sentence', () => {
    const response = {
      requestId: 'req-2',
      query: 'sea?',
      results: [rejected],
      sources: [],
      meta: {
        provider: 'mock:good',
        decomposedBy: 'llm' as const,
        strategy: 'lexical_floor' as const,
        topK: 10,
        candidates: 0,
        selected: 0,
        rejected: 1,
        durationMs: 1,
      },
    }

    expect(answerRows(response)).toEqual([])
  })

  it('preserves payload order across mixed outcomes', () => {
    const first = {
      ...selected,
      selection: { ...selected.selection, id: 'sky_s_0', citation: 2 },
    }
    const second = {
      ...selected,
      selection: { ...selected.selection, id: 'air_s_0', citation: 1 },
    }
    const response = {
      requestId: 'req-3',
      query: 'sky and air?',
      results: [first, rejected, second],
      sources: [],
      meta: {
        provider: 'mock:good',
        decomposedBy: 'llm' as const,
        strategy: 'lexical_floor' as const,
        topK: 10,
        candidates: 4,
        selected: 2,
        rejected: 1,
        durationMs: 1,
      },
    }

    expect(answerRows(response).map((row) => row.id)).toEqual([
      'sky_s_0',
      'air_s_0',
    ])
  })
})
