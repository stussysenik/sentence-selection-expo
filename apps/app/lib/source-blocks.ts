// Client-side view-model for the source blocks endpoint (answer-surface-v2 12B/10B/11A).
// Block ranges are absolute offsets into the RAW source text, so selection
// anchors (computed on raw text) map onto blocks without translation.
import { z } from 'zod'
import type { SelectResponse } from '@repo/core/contracts'

export const SourceBlockSchema = z
  .object({
    id: z.string().min(1).max(16),
    kind: z.enum(['paragraph', 'list', 'table', 'figure', 'heading']),
    level: z.number().int().min(1).max(6).optional(),
    html: z.string(),
    text: z.string(),
    /** absolute [start, end) offsets into the raw source text */
    start: z.number().int().nonnegative(),
    end: z.number().int().nonnegative(),
  })
  .strict()

export const SourceBlocksResponseSchema = z
  .object({
    source: z
      .object({
        id: z.string().min(1),
        title: z.string(),
        url: z.string().min(1),
        fetchedAt: z.string().optional(),
      })
      .strict(),
    blocks: z.array(SourceBlockSchema).max(400),
  })
  .strict()

export type SourceBlock = z.infer<typeof SourceBlockSchema>
export type SourceBlocksResponse = z.infer<typeof SourceBlocksResponseSchema>

// The block whose [start, end) covers the middle of a selection — midpoints
// land inside the citing block even when a sentence spans a boundary.
export function coveringBlockIndex(
  blocks: readonly SourceBlock[],
  start: number,
  end: number,
): number {
  if (end <= start) return -1
  const mid = start + (end - start) / 2
  let fallback = -1
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i]
    if (!block) continue
    if (mid >= block.start && mid < block.end) return i
    // offset before this block's text starts: an overlap still belongs to it
    if (fallback === -1 && block.start < end && block.end > start) fallback = i
  }
  return fallback
}

export type CitedRange = {
  readonly citation: number
  readonly start: number
  readonly end: number
}

export type SelectedForSource = CitedRange & { readonly text: string }

// All selected sentences of the stored run that belong to this source —
// document order. The excerpt fallback renders these byte-identically; the
// navigator cycles over their blocks.
export function selectedForSource(
  response: Pick<SelectResponse, 'results'>,
  sourceId: string,
): SelectedForSource[] {
  return response.results
    .flatMap((result) => {
      if (result.status !== 'selected' || result.selection.sourceId !== sourceId) {
        return []
      }
      const { citation, start, end, text } = result.selection
      return [{ citation, start, end, text }]
    })
    .sort((a, b) => a.start - b.start)
}

// 11A navigator: the exact set of blocks carrying at least one citation chip
// for this source, in document order — uncited blocks never enter the cycle.
export function citedBlockIndexes(
  blocks: readonly SourceBlock[],
  ranges: readonly CitedRange[],
): number[] {
  const picked = new Set<number>()
  for (const range of ranges) {
    const index = coveringBlockIndex(blocks, range.start, range.end)
    if (index !== -1) picked.add(index)
  }
  return [...picked].sort((a, b) => a - b)
}
