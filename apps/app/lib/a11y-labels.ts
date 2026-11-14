import { formatHost } from './format'

// Rows are one screen-reader stop: number, title, host, and citation status.
// The active/current state rides on accessibilityState, never repeated here.
export function referenceRowLabel(row: {
  readonly citation: number | null
  readonly title: string
  readonly url: string
}): string {
  const host = formatHost(row.url)
  if (row.citation === null) {
    return `Source: ${row.title}, ${host}, not cited`
  }
  return `Reference ${row.citation}: ${row.title}, ${host}`
}

export function threadRowLabel(row: {
  readonly name: string
  readonly facts: string | null
  readonly busy: boolean
}): string {
  if (row.busy) return `Opening ${row.name}`
  return row.facts ? `${row.name}. ${row.facts}` : row.name
}
