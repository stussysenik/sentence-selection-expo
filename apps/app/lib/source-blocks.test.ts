import { describe, expect, test } from 'vitest'

import {
  citedBlockIndexes,
  coveringBlockIndex,
  selectedForSource,
  SourceBlocksResponseSchema,
  type SourceBlock,
} from './source-blocks'

function block(id: string, start: number, end: number): SourceBlock {
  return { id, kind: 'paragraph', html: '<p>x</p>', text: 'x', start, end }
}

const blocks = [block('b1', 0, 100), block('b2', 100, 250), block('b3', 250, 400)]

describe('coveringBlockIndex', () => {
  test('offset inside a block resolves to it', () => {
    expect(coveringBlockIndex(blocks, 20, 60)).toBe(0)
    expect(coveringBlockIndex(blocks, 120, 240)).toBe(1)
    expect(coveringBlockIndex(blocks, 300, 399)).toBe(2)
  })

  test('selection spanning blocks resolves by midpoint', () => {
    // spans b1..b2, midpoint 140 → b2
    expect(coveringBlockIndex(blocks, 30, 250)).toBe(1)
    // midpoint 90 → b1
    expect(coveringBlockIndex(blocks, 20, 160)).toBe(0)
  })

  test('offset before the first block or after the last still lands somewhere sane or -1', () => {
    expect(coveringBlockIndex(blocks, 400, 500)).toBe(-1)
    expect(coveringBlockIndex([], 0, 10)).toBe(-1)
  })

  test('degenerate range yields -1', () => {
    expect(coveringBlockIndex(blocks, 50, 50)).toBe(-1)
  })
})

describe('citedBlockIndexes', () => {
  const ranges = [
    { citation: 1, start: 10, end: 50 },
    { citation: 2, start: 300, end: 350 },
    { citation: 3, start: 45, end: 90 },
    { citation: 4, start: 130, end: 240 },
  ]

  test('deduplicates blocks and returns document order', () => {
    expect(citedBlockIndexes(blocks, ranges)).toEqual([0, 1, 2])
  })

  test('uncited blocks never enter the cycle', () => {
    expect(
      citedBlockIndexes(blocks, [{ citation: 4, start: 260, end: 270 }]),
    ).toEqual([2])
  })

  test('no ranges → empty cycle', () => {
    expect(citedBlockIndexes(blocks, [])).toEqual([])
  })
})

describe('selectedForSource', () => {
  const results = [
    {
      status: 'selected' as const,
      selection: { sourceId: 's1', citation: 2, start: 200, end: 260, text: 'two' },
    },
    {
      status: 'rejected' as const,
    },
    {
      status: 'selected' as const,
      selection: { sourceId: 's1', citation: 1, start: 10, end: 40, text: 'one' },
    },
    {
      status: 'selected' as const,
      selection: { sourceId: 's2', citation: 3, start: 5, end: 9, text: 'other' },
    },
  ]

  test('returns this source’s selected sentences in document order, with text', () => {
    expect(selectedForSource({ results } as never, 's1')).toEqual([
      { citation: 1, start: 10, end: 40, text: 'one' },
      { citation: 2, start: 200, end: 260, text: 'two' },
    ])
  })

  test('unknown source → empty', () => {
    expect(selectedForSource({ results } as never, 'nope')).toEqual([])
  })
})

describe('SourceBlocksResponseSchema', () => {
  test('accepts the endpoint contract', () => {
    const parsed = SourceBlocksResponseSchema.safeParse({
      source: { id: 'sky', title: 'T', url: 'https://example.com/a' },
      blocks: [block('b1', 0, 10)],
    })
    expect(parsed.success).toBe(true)
  })

  test('rejects unknown block kinds', () => {
    const parsed = SourceBlocksResponseSchema.safeParse({
      source: { id: 'sky', title: 'T', url: 'https://example.com/a' },
      blocks: [{ ...block('b1', 0, 10), kind: 'embed' }],
    })
    expect(parsed.success).toBe(false)
  })
})
