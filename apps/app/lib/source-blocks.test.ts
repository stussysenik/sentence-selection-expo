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

describe('offset drift corpus (10B coveringBlockIndex)', () => {
  // Gapped layout: blocks deliberately do not tile the document — the
  // excerpt ranges can point between blocks (pre/post context drift).
  const gapped = [
    block('g1', 0, 100),
    block('g2', 150, 250),
    block('g3', 300, 400),
    block('g4', 900, 1000),
    block('g5', 1200, 1300),
  ]

  const reference = (start: number, end: number): number => {
    const mid = start + (end - start) / 2
    const cover = gapped.findIndex((b) => mid >= b.start && mid < b.end)
    if (cover !== -1) return cover
    const overlap = gapped.findIndex((b) => b.start < end && b.end > start)
    return overlap
  }

  test('a fixed (start,end) corpus always agrees with the reference definition', () => {
    const starts = [
      0, 10, 75, 100, 149, 160, 240, 250, 310, 399, 407, 899, 950, 1100, 1200, 1299,
    ]
    const lengths = [5, 25, 60, 120, 350]
    for (const start of starts) {
      for (const length of lengths) {
        const end = start + length
        const got = coveringBlockIndex(gapped, start, end)
        expect(got).toBe(reference(start, end))
      }
    }
  })

  test('midpoint rule: the citing block is the one holding the selection midpoint', () => {
    expect(coveringBlockIndex(gapped, 20, 175)).toBe(0) // mid 97.5 → g1
    expect(coveringBlockIndex(gapped, 100, 160)).toBe(1) // mid 130 → gap → fallback: first overlapping block is g2
    expect(coveringBlockIndex(gapped, 60, 200)).toBe(0) // mid 130 → gap → fallback: g1 still overlaps [60,200)
  })

  test('out-of-range selection returns -1, never throws', () => {
    expect(coveringBlockIndex(gapped, 500, 550)).toBe(-1) // overlaps nothing
    expect(coveringBlockIndex(gapped, 500, 950)).toBe(3) // mid 725 → gap; first overlapping block is g4
  })

  test('selection ending exactly at a block end keeps end-exclusive semantics', () => {
    expect(coveringBlockIndex(gapped, 0, 100)).toBe(0) // mid 50 → g1
    expect(coveringBlockIndex(gapped, 50, 150)).toBe(0) // mid 100 → boundary not inside g1; overlap fallback is still g1
    expect(coveringBlockIndex(gapped, 150, 250)).toBe(1) // mid 200 → g2
  })
})
