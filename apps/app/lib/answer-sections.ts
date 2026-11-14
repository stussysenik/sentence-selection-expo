// Pure view-model for the v2 answer surface (answer-surface-v2 3.x). The
// components stay thin; ordering, density and not-found derivation are
// decisions, so they live here where vitest can pin them.
import type { SelectResponse } from '@repo/core/contracts'

export type Density = 'none' | 'simple' | 'complex'

// design D8: absent hint degrades to the full skeleton, never to under-structured silence
export function densityOf(response: SelectResponse): Density {
  return response.meta.mathComplexity ?? 'complex'
}

export type SectionRow = {
  /** verbatim sub-question, in decompose (results[]) order */
  prompt: string
  selected: 0 | 1
  candidates: number
  /** byte-identical selection text when selected */
  sentence?: string
  citation?: number
  sourceTitle?: string
}

export function sectionRows(response: SelectResponse): SectionRow[] {
  return response.results.map((result) =>
    result.status === 'selected'
      ? {
          prompt: result.prompt,
          selected: 1,
          candidates: result.candidates,
          sentence: result.selection.text,
          citation: result.selection.citation,
          sourceTitle: result.selection.sourceTitle,
        }
      : {
          prompt: result.prompt,
          selected: 0,
          candidates: result.candidates,
        },
  )
}

// D9/07A trigger: nothing selected anywhere AND nothing derived — the caller
// renders the not-found voice; a derived-only run is still an answer
export function isNotFound(response: SelectResponse): boolean {
  const selected = response.results.some((result) => result.status === 'selected')
  const derived = (response.derived?.length ?? 0) > 0
  return !selected && !derived
}
