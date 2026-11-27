/** Gates that make an ungrounded answer unrepresentable. */

import type { EvidenceUnit } from './unit'
import { verifyUnit } from './unit'

export type EvidenceGateCode =
  | 'G7_POINTER'
  | 'G8_OFFSET'
  | 'G9_CONTEXT'
  | 'G10_COVERAGE'

export type GateOutcome = {
  passed: boolean
  gate: EvidenceGateCode
  reason: string
}

const NEGATORS = [
  'not',
  'no',
  'never',
  'except',
  'unless',
  'however',
  'but',
  'prior to amendment',
  'superseded',
] as const

export function pointerGate(unit: EvidenceUnit): GateOutcome {
  const pointer = unit.pointer
  const ok =
    Boolean(pointer?.kind) &&
    (pointer.kind !== 'text' && pointer.kind !== 'pdf' && pointer.kind !== 'dom'
      ? true
      : pointer.end > pointer.start)
  return {
    passed: ok,
    gate: 'G7_POINTER',
    reason: ok ? 'pointer present' : 'missing or empty pointer',
  }
}

export function offsetGate(unit: EvidenceUnit, sourceText: string): GateOutcome {
  const result = verifyUnit(unit, sourceText)
  return {
    passed: result.ok,
    gate: 'G8_OFFSET',
    reason: result.reason,
  }
}

/** A verbatim sentence can mislead alone: reject it when a neighbor negates it. */
export function contextGate(
  unit: EvidenceUnit,
  sourceText: string,
  neighbors: readonly string[],
): GateOutcome {
  const at = sourceText.indexOf(unit.text)
  const window =
    at < 0
      ? ''
      : sourceText.slice(Math.max(0, at - 240), at + unit.text.length + 240)
  const withNeighbors = `${window} ${neighbors.join(' ')}`.toLowerCase()
  const hit = NEGATORS.find((word) =>
    withNeighbors.includes(`${word} ${unit.text.slice(0, 24).toLowerCase()}`),
  )
  return {
    passed: !hit,
    gate: 'G9_CONTEXT',
    reason: hit ? `negation in context: ${hit}` : 'no negation in context',
  }
}

export type CoverageReceipt = {
  scope: string
  checked: number
  covered: number
  uncovered: readonly string[]
  state: 'complete' | 'partial' | 'empty'
}

export function coverageReceipt(
  scope: string,
  questions: readonly string[],
  covered: readonly string[],
): CoverageReceipt {
  const uncovered = questions.filter((question) => !covered.includes(question))
  const state =
    questions.length === 0
      ? 'empty'
      : uncovered.length === 0
        ? 'complete'
        : 'partial'
  return {
    scope,
    checked: questions.length,
    covered: covered.length,
    uncovered,
    state,
  }
}

export const ALL_EVIDENCE_GATES: readonly EvidenceGateCode[] = [
  'G7_POINTER',
  'G8_OFFSET',
  'G9_CONTEXT',
  'G10_COVERAGE',
]
