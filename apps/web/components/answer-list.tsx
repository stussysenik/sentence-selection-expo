import type { AnswerRow } from '../lib/view-model'

export function AnswerList({ rows }: { rows: AnswerRow[] }) {
  return (
    <ol className="mt-6 space-y-4">
      {rows.map((row) => (
        <li key={row.id} className="border-l-2 border-action pl-4">
          <p className="text-base leading-6 text-ink">{row.text}</p>
          <a
            className="mt-1 block text-xs leading-4 text-muted underline"
            href={row.sourceUrl}
            target="_blank"
            rel="noreferrer"
          >
            [{row.citation}] {row.sourceTitle}
          </a>
        </li>
      ))}
    </ol>
  )
}
