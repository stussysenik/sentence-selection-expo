import { normalizeText } from './text'

export type SentenceSpan = {
  text: string
  start: number
  end: number
}

const PROTECTED_PATTERNS = [
  /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi,
  /\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g,
  /\b\d+\.\d+\b/g,
  /\bv?\d+(?:\.\d+){2,}\b/g,
  /\b[\w-]+\.(?:js|jsx|ts|tsx|json|md|txt|html|css|py|rs|go|java|com|org|net|io|ai|dev|app)\b/gi,
  /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Inc|Ltd|Co|Corp|vs|etc|No|Vol|Fig|approx)\./gi,
  /\b(?:e\.g|i\.e|a\.m|p\.m)\./gi,
  /\b(?:[A-Za-z]\.){2,}/g,
  /\b[A-Z]\.(?=\s+[A-Z])/g,
  /\.{3,}|…/g,
  /(^|\n)[ \t]*\d+\./g,
]

const TERMINAL = /[.!?]+["'”’)\]]*(?=\s|$)/g
const PARAGRAPH = /\n[ \t]*\n/g
const LIST_BREAK = /\n(?=[ \t]*\d+\.)/g

function maskRanges(text: string): Uint8Array {
  const mask = new Uint8Array(text.length)

  for (const pattern of PROTECTED_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      if (match.index === undefined) continue
      const start = match.index
      const end = start + match[0].length
      mask.fill(1, start, end)
    }
  }

  return mask
}

function pushSpan(
  text: string,
  from: number,
  to: number,
  spans: SentenceSpan[],
): void {
  let start = from
  let end = to

  while (start < end && /\s/.test(text[start] ?? '')) start += 1
  while (end > start && /\s/.test(text[end - 1] ?? '')) end -= 1
  if (start >= end) return

  spans.push({ text: text.slice(start, end), start, end })
}

export function splitSentences(input: string): SentenceSpan[] {
  const text = normalizeText(input)
  if (text.trim().length === 0) return []

  const mask = maskRanges(text)
  const boundaries = new Set<number>()

  for (const match of text.matchAll(TERMINAL)) {
    if (match.index === undefined) continue
    if (mask[match.index] === 1) continue
    boundaries.add(match.index + match[0].length)
  }

  for (const match of text.matchAll(PARAGRAPH)) {
    if (match.index !== undefined) boundaries.add(match.index)
  }

  for (const match of text.matchAll(LIST_BREAK)) {
    if (match.index !== undefined) boundaries.add(match.index)
  }

  const ordered = [...boundaries, text.length]
    .filter((value) => value > 0 && value <= text.length)
    .sort((a, b) => a - b)

  const spans: SentenceSpan[] = []
  let cursor = 0

  for (const boundary of ordered) {
    if (boundary <= cursor) continue
    pushSpan(text, cursor, boundary, spans)
    cursor = boundary
  }

  if (cursor < text.length) pushSpan(text, cursor, text.length, spans)
  return spans
}
