/** Append-only decision events and a replay verifier. The model never emits prose. */

import { hashString } from './unit'

export type DecisionEvent =
  | {
      type: 'ingested'
      sourceId: string
      contentHash: string
      parserVersion: string
      at: string
    }
  | {
      type: 'candidate'
      sourceId: string
      unitId: string
      rank: number
      at: string
    }
  | {
      type: 'gate'
      unitId: string
      gate: string
      passed: boolean
      reason: string
      at: string
    }
  | { type: 'selected'; unitId: string; at: string }
  | { type: 'rejected'; unitId: string; reason: string; at: string }

export type DeterminismManifest = {
  schemaVersion: string
  parserVersion: string
  tokenizerVersion: string
  indexConfig: string
  modelId: string
  modelRevision: string
  promptHash: string
  temperature: number
  seed: number
  gateSet: readonly string[]
}

export const DEFAULT_MANIFEST: DeterminismManifest = {
  schemaVersion: '1',
  parserVersion: 'evidence-1',
  tokenizerVersion: 'sentence-1',
  indexConfig: 'lexical-v1',
  modelId: 'deterministic-mock',
  modelRevision: '1',
  promptHash: hashString('select-one-id'),
  temperature: 0,
  seed: 1,
  gateSet: ['pointer', 'offset', 'context', 'coverage'],
}

export function manifestHash(manifest: DeterminismManifest): string {
  return hashString(JSON.stringify(manifest))
}

export function answerId(
  canonicalInputBytes: string,
  manifest: DeterminismManifest,
  scope: string,
): string {
  return hashString(
    JSON.stringify([
      hashString(canonicalInputBytes),
      manifestHash(manifest),
      scope,
    ]),
  )
}

export type TraceState = {
  sourceIds: readonly string[]
  candidates: readonly string[]
  passed: readonly string[]
  selected: readonly string[]
  rejected: readonly string[]
  gateFailures: readonly string[]
  traceHash: string
}

export function foldEvents(events: readonly DecisionEvent[]): TraceState {
  const sourceIds = new Set<string>()
  const candidates = new Set<string>()
  const passed = new Set<string>()
  const selected = new Set<string>()
  const rejected = new Set<string>()
  const gateFailures: string[] = []

  for (const event of events) {
    switch (event.type) {
      case 'ingested':
        sourceIds.add(event.sourceId)
        break
      case 'candidate':
        candidates.add(event.unitId)
        break
      case 'gate':
        if (event.passed) passed.add(event.unitId)
        else gateFailures.push(`${event.unitId}:${event.gate}:${event.reason}`)
        break
      case 'selected':
        selected.add(event.unitId)
        break
      case 'rejected':
        rejected.add(event.unitId)
        break
    }
  }

  return {
    sourceIds: [...sourceIds],
    candidates: [...candidates],
    passed: [...passed],
    selected: [...selected],
    rejected: [...rejected],
    gateFailures,
    traceHash: hashString(events.map((event) => JSON.stringify(event)).join('|')),
  }
}

export type ReplayResult = {
  ok: boolean
  traceHash: string
  expectedHash: string
  reason: string
}

/** Recompute the fold and prove every selected unit passed the gates. */
export function replay(
  events: readonly DecisionEvent[],
  expectedHash: string,
): ReplayResult {
  const state = foldEvents(events)
  if (state.traceHash !== expectedHash) {
    return {
      ok: false,
      traceHash: state.traceHash,
      expectedHash,
      reason: 'trace-hash-mismatch',
    }
  }
  const unvetted = state.selected.filter((id) => !state.passed.includes(id))
  if (unvetted.length > 0) {
    return {
      ok: false,
      traceHash: state.traceHash,
      expectedHash,
      reason: `selected-without-gates:${unvetted.length}`,
    }
  }
  return {
    ok: true,
    traceHash: state.traceHash,
    expectedHash,
    reason: 'replayed',
  }
}
