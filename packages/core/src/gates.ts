import { hasGrounding } from './text'
import type { Candidate, GateFailure } from './types'

const SENTENCE_ID = /^[a-z0-9][a-z0-9-]*_s_\d+$/

export type ParseResult =
  | { ok: true; id: string }
  | { ok: false; failure: GateFailure }

export type GateResult =
  | { ok: true; candidate: Candidate }
  | { ok: false; failure: GateFailure }

function failure(
  code: GateFailure['gate'],
  message: string,
  raw: string,
): GateFailure {
  return { gate: code, message, raw }
}

export function parseSelection(raw: string): ParseResult {
  let value: unknown

  try {
    value = JSON.parse(raw)
  } catch {
    return { ok: false, failure: failure('G1_PARSE', 'Response is not JSON.', raw) }
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {
      ok: false,
      failure: failure('G1_SHAPE', 'Response is not a JSON object.', raw),
    }
  }

  const record = value as Record<string, unknown>
  const keys = Object.keys(record)
  if (keys.length !== 1 || keys[0] !== 'selected') {
    return {
      ok: false,
      failure: failure('G1_SHAPE', 'Response must contain only "selected".', raw),
    }
  }

  const selected = record.selected
  if (typeof selected !== 'string' || !SENTENCE_ID.test(selected)) {
    return {
      ok: false,
      failure: failure('G1_SHAPE', 'Response must contain one sentence id.', raw),
    }
  }

  return { ok: true, id: selected }
}

export function applyGates(
  raw: string,
  prompt: string,
  candidates: Candidate[],
): GateResult {
  const parsed = parseSelection(raw)
  if (!parsed.ok) return parsed

  const counts = new Map<string, number>()
  for (const candidate of candidates) {
    counts.set(candidate.id, (counts.get(candidate.id) ?? 0) + 1)
  }

  if ((counts.get(parsed.id) ?? 0) > 1) {
    return {
      ok: false,
      failure: failure('G3_UNIQUENESS', 'Identifier is not unique.', raw),
    }
  }

  const candidate = candidates.find((item) => item.id === parsed.id)
  if (!candidate) {
    return {
      ok: false,
      failure: failure(
        'G2_MEMBERSHIP',
        'Identifier is not in the candidate set.',
        raw,
      ),
    }
  }

  if (!hasGrounding(prompt, candidate.text)) {
    return {
      ok: false,
      failure: failure(
        'G4_GROUNDING',
        'Sentence does not share a content term with the prompt.',
        raw,
      ),
    }
  }

  return { ok: true, candidate }
}
