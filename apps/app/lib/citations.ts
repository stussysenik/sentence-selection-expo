import type { SelectResponse } from '@repo/core/contracts'

type Source = SelectResponse['sources'][number]

export type CitedReference = {
  readonly citation: number
  readonly sourceId: string
  readonly source: Source
}

export type ReferenceList = {
  readonly cited: CitedReference[]
  readonly uncited: Source[]
}

export function referenceList(response: SelectResponse): ReferenceList {
  const citationBySource = new Map<string, number>()
  for (const result of response.results) {
    if (result.status !== 'selected') continue
    const { sourceId, citation } = result.selection
    const existing = citationBySource.get(sourceId)
    if (existing === undefined || citation < existing) {
      citationBySource.set(sourceId, citation)
    }
  }

  const sourceById = new Map(response.sources.map((source) => [source.id, source]))
  const cited = [...citationBySource.entries()]
    .map(([sourceId, citation]) => ({
      citation,
      sourceId,
      source: sourceById.get(sourceId),
    }))
    .filter(
      (entry): entry is Omit<CitedReference, 'source'> & { source: Source } =>
        entry.source !== undefined,
    )
    .sort((a, b) => a.citation - b.citation)

  const citedIds = new Set(cited.map((entry) => entry.sourceId))
  const uncited = response.sources.filter((source) => !citedIds.has(source.id))

  return { cited, uncited }
}
