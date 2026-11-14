import type { SelectResponse } from '@repo/core/contracts'
import { describe, expect, test } from 'vitest'

import { densityOf, isNotFound, sectionRows } from './answer-sections'

type Result = SelectResponse['results'][number]

function selected(
  prompt: string,
  text: string,
  citation: number,
  candidates: number,
): Result {
  return {
    prompt,
    status: 'selected',
    candidates,
    strategy: 'top_k_lexical',
    selection: {
      id: `source-1_s_${citation}`,
      text,
      start: 0,
      end: text.length,
      sourceId: 'source-1',
      sourceUrl: 'https://example.com/a',
      sourceTitle: 'Example',
      citation,
    },
  }
}

function rejected(prompt: string, candidates: number): Result {
  return {
    prompt,
    status: 'rejected',
    candidates,
    strategy: 'top_k_lexical',
    rejection: { gate: 'G0_NO_CANDIDATES', message: 'no candidates' },
  }
}

function response(
  results: Result[],
  meta?: { mathComplexity?: 'none' | 'simple' | 'complex' },
): SelectResponse {
  return {
    requestId: 'req-1',
    query: 'q',
    results,
    sources: [],
    meta: {
      provider: 'mock',
      decomposedBy: 'fallback',
      strategy: 'top_k_lexical',
      topK: 8,
      candidates: results.reduce((sum, r) => sum + r.candidates, 0),
      selected: results.filter((r) => r.status === 'selected').length,
      rejected: results.filter((r) => r.status === 'rejected').length,
      durationMs: 1,
      ...(meta?.mathComplexity ? { mathComplexity: meta.mathComplexity } : {}),
    },
  }
}

describe('sectionRows', () => {
  test('keeps results[] (decompose) order, not selection order', () => {
    const resp = response([
      rejected('Second asked', 4),
      selected('First asked', 'Sentence one.', 1, 7),
    ])
    const rows = sectionRows(resp)
    expect(rows.map((r) => r.prompt)).toEqual(['Second asked', 'First asked'])
    expect(rows[0]).toMatchObject({
      selected: 0,
      candidates: 4,
    })
    expect(rows[0]?.sentence).toBeUndefined()
    expect(rows[1]).toMatchObject({
      selected: 1,
      candidates: 7,
      sentence: 'Sentence one.',
      citation: 1,
    })
  })

  test('sentence text passes through byte-identical', () => {
    const weird = 'TeX-ish  {not normalized}\n  -- dash — “quotes”'
    const resp = response([selected('p', weird, 1, 1)])
    expect(sectionRows(resp)[0]?.sentence).toBe(weird)
  })
})

describe('densityOf', () => {
  test('absent hint degrades to complex', () => {
    expect(densityOf(response([]))).toBe('complex')
  })

  test('explicit hints pass through', () => {
    expect(densityOf(response([], { mathComplexity: 'none' }))).toBe('none')
    expect(densityOf(response([], { mathComplexity: 'simple' }))).toBe('simple')
    expect(densityOf(response([], { mathComplexity: 'complex' }))).toBe('complex')
  })
})

describe('isNotFound', () => {
  test('zero selected and no derived → not-found', () => {
    expect(isNotFound(response([rejected('p', 3), rejected('q', 0)]))).toBe(true)
  })

  test('one selection anywhere → not the not-found state', () => {
    expect(isNotFound(response([rejected('p', 3), selected('q', 's', 1, 2)]))).toBe(
      false,
    )
  })

  test('derived-only run is still an answer, not not-found', () => {
    const resp = response([rejected('p', 3)])
    resp.derived = [
      {
        class: 'computed',
        label: 'COMPUTED — DERIVED, NOT FROM YOUR SOURCES',
        steps: [{ latex: '1+1', status: 'checked' }],
      },
    ]
    expect(isNotFound(resp)).toBe(false)
  })
})
