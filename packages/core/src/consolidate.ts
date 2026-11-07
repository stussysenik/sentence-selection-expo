import type { SelectResponse } from './contracts'

export type ConsolidatedSegment = {
  readonly id: string
  readonly text: string
  readonly citation: number
  readonly sourceId: string
  readonly sourceUrl: string
  readonly sourceTitle: string
  readonly start: number
  readonly end: number
  readonly prompt: string
}

export type ConsolidatedSelection = {
  readonly text: string
  readonly segments: ConsolidatedSegment[]
}

export function consolidateSelections(
  response: SelectResponse,
): ConsolidatedSelection {
  const seen = new Set<string>()
  const segments: ConsolidatedSegment[] = []

  for (const result of response.results) {
    if (result.status !== 'selected') continue
    if (seen.has(result.selection.id)) continue
    seen.add(result.selection.id)
    segments.push({
      id: result.selection.id,
      text: result.selection.text.trim(),
      citation: result.selection.citation,
      sourceId: result.selection.sourceId,
      sourceUrl: result.selection.sourceUrl,
      sourceTitle: result.selection.sourceTitle,
      start: result.selection.start,
      end: result.selection.end,
      prompt: result.prompt,
    })
  }

  return { segments, text: segments.map((segment) => segment.text).join(' ') }
}
