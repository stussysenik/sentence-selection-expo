import type { SelectResponse } from '@repo/core/contracts'

export type AnswerRow = {
  id: string
  text: string
  citation: number
  sourceTitle: string
  sourceUrl: string
}

export function answerRows(response: SelectResponse): AnswerRow[] {
  return response.results.flatMap((result) =>
    result.status === 'selected'
      ? [
          {
            id: result.selection.id,
            text: result.selection.text,
            citation: result.selection.citation,
            sourceTitle: result.selection.sourceTitle,
            sourceUrl: result.selection.sourceUrl,
          },
        ]
      : [],
  )
}
