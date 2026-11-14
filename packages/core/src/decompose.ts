import type { Complete, DecompositionMode, DegradedNote } from './types'

const MAX_PROMPTS = 5

const SYSTEM = `You decompose a user question into independent research prompts.
Return only JSON with this shape: {"prompts":["..."]}.
Return between 1 and 5 prompts. Each prompt must be standalone, searchable, and cover one part of the question.
Do not answer the question. Do not add commentary.`

export type Decomposition = {
  prompts: string[]
  mode: DecompositionMode
  degraded?: DegradedNote
}

function errorReason(error: unknown): string {
  if (
    error instanceof Error &&
    error.name &&
    error.name !== 'Error'
  ) {
    return error.name
  }
  return 'llm_error'
}

export function parsePrompts(raw: string): string[] {
  let value: unknown

  try {
    value = JSON.parse(raw)
  } catch {
    return []
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) return []
  const record = value as Record<string, unknown>
  const keys = Object.keys(record)
  if (keys.length !== 1 || keys[0] !== 'prompts') return []

  const candidate = record.prompts
  if (!Array.isArray(candidate)) return []

  const seen = new Set<string>()
  const prompts: string[] = []

  for (const item of candidate) {
    if (typeof item !== 'string') continue
    const text = item.replace(/\s+/g, ' ').trim()
    if (!text) continue
    const key = text.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    prompts.push(text)
    if (prompts.length === MAX_PROMPTS) break
  }

  return prompts
}

export async function decompose(
  prompt: string,
  complete?: Complete,
  signal?: AbortSignal,
): Promise<Decomposition> {
  const clean = prompt.replace(/\s+/g, ' ').trim()
  if (!clean)
    return {
      prompts: [],
      mode: 'fallback',
      degraded: { stage: 'decompose', reason: 'empty_query' },
    }

  if (complete) {
    try {
      const raw = await complete({
        task: 'decompose',
        system: SYSTEM,
        user: clean,
        signal,
      })
      const prompts = parsePrompts(raw)
      if (prompts.length > 0) return { prompts, mode: 'llm' }
      return {
        prompts: [clean],
        mode: 'fallback',
        degraded: { stage: 'decompose', reason: 'no_prompts' },
      }
    } catch (error) {
      if (signal?.aborted) throw error
      return {
        prompts: [clean],
        mode: 'fallback',
        degraded: { stage: 'decompose', reason: errorReason(error) },
      }
    }
  }

  return { prompts: heuristicPrompts(clean), mode: 'heuristic' }
}

export function heuristicPrompts(prompt: string): string[] {
  const clean = prompt.replace(/\s+/g, ' ').trim()
  if (!clean) return []

  const units = clean
    .split(/(?<=[?;])\s+/)
    .map((unit) => unit.trim())
    .filter(Boolean)

  const candidates: string[] = []

  for (const unit of units) {
    const stripped = unit.replace(/[?;]+$/g, '').trim()
    if (!stripped) continue

    const separator = stripped.match(/\s+[—–]\s+|:\s+/)
    if (separator && separator.index !== undefined) {
      const head = stripped.slice(0, separator.index).trim()
      const tail = stripped.slice(separator.index + separator[0].length).trim()
      const fragments = splitList(tail)
      if (head && fragments.length > 1) {
        for (const fragment of fragments) candidates.push(`${head}: ${fragment}`)
        continue
      }
    }

    const andParts = stripped
      .split(/\s+and\s+/i)
      .map((part) => part.trim())
      .filter(Boolean)
    if (andParts.length > 1 && andParts.every((part) => wordCount(part) >= 3)) {
      candidates.push(...andParts)
      continue
    }

    const versus = stripped
      .split(/\s+vs\.?\s+/i)
      .map((part) => part.trim())
      .filter(Boolean)
    if (versus.length === 2 && versus.every((part) => wordCount(part) >= 2)) {
      candidates.push(...versus)
      continue
    }

    candidates.push(stripped)
  }

  const seen = new Set<string>()
  const prompts: string[] = []

  for (const candidate of candidates) {
    const text = capitalize(candidate.replace(/\s+/g, ' ').trim())
    if (!text) continue
    const key = text.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    prompts.push(text)
    if (prompts.length === MAX_PROMPTS) break
  }

  return prompts
}

function splitList(value: string): string[] {
  return value
    .split(/\s*,\s*|\s+and\s+/i)
    .map((part) => part.trim())
    .filter(Boolean)
}

function wordCount(value: string): number {
  return value.split(/\s+/).filter(Boolean).length
}

function capitalize(value: string): string {
  if (!value) return value
  return value.charAt(0).toUpperCase() + value.slice(1)
}
