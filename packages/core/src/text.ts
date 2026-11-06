const STOPWORDS = new Set(
  `a an and are as at be been being but by can could did do does for from had has
  have how if in into is it its just may might more most must my no not of on
  only or other our over same should so some such than that the their then there
  these they this those to too under until up very was we were what when where
  which while who why will with would you your about after before between
  during explain describe tell please give show find`
    .split(/\s+/)
    .filter(Boolean),
)

export function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n')
    .replace(/\u00a0/g, ' ')
}

function stem(word: string): string {
  if (word.endsWith('ies') && word.length > 5) return `${word.slice(0, -3)}y`
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3)
  if (word.endsWith('es') && word.length > 4) return word.slice(0, -2)
  if (word.endsWith('s') && word.length > 3 && !word.endsWith('ss')) {
    return word.slice(0, -1)
  }
  return word
}

export function terms(text: string): string[] {
  const normalized = text
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
  const words = normalized.match(/[\p{L}\p{N}]+/gu) ?? []
  const seen = new Set<string>()
  const result: string[] = []

  for (const word of words) {
    if (word.length < 3 || STOPWORDS.has(word)) continue
    const term = stem(word)
    if (term.length < 3 || seen.has(term)) continue
    seen.add(term)
    result.push(term)
  }

  return result
}

export function hasGrounding(prompt: string, sentence: string): boolean {
  const query = new Set(terms(prompt))
  if (query.size === 0) return false
  return terms(sentence).some((term) => query.has(term))
}

export function compareText(a: string, b: string): number {
  if (a === b) return 0
  return a < b ? -1 : 1
}
