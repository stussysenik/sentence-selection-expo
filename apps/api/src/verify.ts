// Post-selection verification orchestrator (math-engine change, design D2/D3/D4/D10).
// Flag: ENGINE_VERIFY=1 (default off — shadow-first). Annotates the SelectResponse
// additively; gates, selections, citations and consolidateSelections untouched.
// Selected-sentence payloads stay byte-identical; everything lands in derived[].
//
// v1 claim extraction is deliberately narrow (ASCII math only, strict token
// alphabet) — prose false positives degrade to no claim, never to `failed`.
// Wiring the math_complexity hint from decompose is an Open Question in the
// change design; until then a COMPUTED block is emitted only when the query
// itself parses as a supported compute pattern AND zero candidates were selected.

import type { DerivedBlock, RejectionLog, SelectResponse } from '@repo/core'

import {
  computeExpression,
  type ComputeKind,
  EngineUnavailable,
  verifyClaims,
} from './engine'

const MAX_CLAIMS_PER_ANSWER = 3
const CLAIM_SIDE_RUNS = /[A-Za-z0-9+\-*/^().]+/g

const KNOWN_NAMES = new Set([
  'sin',
  'cos',
  'tan',
  'sec',
  'csc',
  'cot',
  'sinh',
  'cosh',
  'tanh',
  'asinh',
  'acosh',
  'atanh',
  'asin',
  'acos',
  'atan',
  'log',
  'ln',
  'exp',
  'sqrt',
  'abs',
  'pi',
  'e',
])

const OUTER_ALLOWED = /^[A-Za-z0-9+\-*/^().\s]*$/

function normalizeForEngine(s: string): string {
  return s.replace(/\^/g, '**').replace(/\s+/g, ' ').trim()
}

function validateSide(
  side: string,
): { display: string; normalized: string } | null {
  const s = side.trim()
  if (s.length < 1 || s.length > 160) return null
  if (!OUTER_ALLOWED.test(s)) return null
  if (!/[A-Za-z0-9]/.test(s)) return null
  const runs = s.match(CLAIM_SIDE_RUNS) ?? []
  for (const run of runs) {
    const letters = run.match(/[A-Za-z]+/g) ?? []
    for (const word of letters) {
      if (word.length > 1 && !KNOWN_NAMES.has(word.toLowerCase())) return null
    }
  }
  // parens balance — otherwise parse noise, never math we want to trust
  let depth = 0
  for (const ch of s) {
    if (ch === '(') depth += 1
    else if (ch === ')') depth -= 1
    if (depth < 0) return null
  }
  if (depth !== 0) return null
  const display = s.replace(/\s+/g, ' ').trim()
  return { display, normalized: normalizeForEngine(display) }
}

function extractIdentityClaims(
  sentences: string[],
): Array<{ id: string; lhs: string; rhs: string; raw: string }> {
  const claims: Array<{ id: string; lhs: string; rhs: string; raw: string }> = []
  let counter = 0
  for (const sentence of sentences) {
    const segments = sentence.split('=')
    for (
      let i = 0;
      i + 1 < segments.length && claims.length < MAX_CLAIMS_PER_ANSWER;
      i += 1
    ) {
      const left = segments[i] ?? ''
      const right = segments[i + 1] ?? ''
      const tailMatch = left.match(/[A-Za-z0-9+\-*/^(). ]*$/)
      const headMatch = right.match(/^[A-Za-z0-9+\-*/^(). ]*/)
      const lhs = tailMatch ? validateSide(tailMatch[0]) : null
      const rhs = headMatch ? validateSide(headMatch[0]) : null
      if (lhs && rhs) {
        counter += 1
        claims.push({
          id: `claim-${counter}`,
          lhs: lhs.normalized,
          rhs: rhs.normalized,
          raw: `${lhs.display} = ${rhs.display}`,
        })
      }
    }
    if (claims.length >= MAX_CLAIMS_PER_ANSWER) break
  }
  return claims
}

const Q_DERIVATIVE =
  /^(?:what is\s+)?(?:the\s+)?(?:derivative|d\/dx)\s+of\s+(.{1,160})[?.!]?$/i
const Q_INTEGRATE =
  /^(?:what is\s+)?(?:the\s+)?(?:integral|antiderivative)\s+of\s+(.{1,160})[?.!]?$/i
const Q_INTEGRATE_VERB = /^integrate\s+(.{1,160})[?.!]?$/i
const Q_SOLVE = /^solve\s+(.{1,160})[?.!]?$/i

function extractComputeRequest(query: string): {
  kind: ComputeKind
  expression: string
  variable: string
} | null {
  const q = query.trim()
  const tryAs = (
    kind: ComputeKind,
    pattern: RegExp,
  ): { kind: ComputeKind; expression: string; variable: string } | null => {
    const match = q.match(pattern)
    if (!match) return null
    const captured = match[1]
    if (!captured) return null
    let expression = captured
      .trim()
      .replace(/\s*d[a-zA-Z]\s*$/, '')
      .trim()
    const varFromDSuffix = captured.trim().match(/d([a-zA-Z])\s*$/)
    const singleLetter = (expression.match(/[a-zA-Z]/) ?? ['x'])[0].toLowerCase()
    const variable = varFromDSuffix?.[1]?.toLowerCase() ?? singleLetter
    expression = validateSide(expression)?.normalized ?? ''
    if (!expression) return null
    return { kind, expression, variable }
  }
  return (
    tryAs('diff', Q_DERIVATIVE) ??
    tryAs('integrate', Q_INTEGRATE) ??
    tryAs('integrate', Q_INTEGRATE_VERB) ??
    tryAs('solve', Q_SOLVE)
  )
}

export type ApplyVerificationResult = {
  response: SelectResponse
  engineStatus: 'skipped' | 'ran' | 'degraded'
}

export async function applyVerification(
  response: SelectResponse,
  query: string,
  requestId: string,
  rejectionLog?: RejectionLog,
): Promise<ApplyVerificationResult> {
  if (process.env.ENGINE_VERIFY !== '1')
    return { response, engineStatus: 'skipped' }

  const selectedTexts = response.results.flatMap((result) =>
    result.status === 'selected' ? [result.selection.text] : [],
  )
  const zeroSelected = selectedTexts.length === 0

  const derived: DerivedBlock[] = []
  let engineStatus: 'ran' | 'degraded' = 'ran'

  try {
    const claims = extractIdentityClaims(selectedTexts)
    if (claims.length > 0) {
      const out = await verifyClaims(
        claims.map((claim) => ({ ...claim, kind: 'identity' })),
      )
      const byId = new Map(out.results.map((result) => [result.id, result]))
      derived.push({
        class: 'verified',
        steps: claims.map((claim) => {
          const verdict = byId.get(claim.id)
          const label =
            verdict?.status === 'checked'
              ? 'checked'
              : verdict?.status === 'failed'
                ? 'failed'
                : 'unchecked'
          const detail = verdict?.detail?.slice(0, 200)
          return {
            latex: claim.raw,
            status: label,
            ...(detail ? { detail } : {}),
          }
        }),
      })
    }

    if (zeroSelected) {
      const compute = extractComputeRequest(query)
      if (compute) {
        const out = await computeExpression(
          compute.kind,
          compute.expression,
          compute.variable,
        )
        const steps = out.results[0]?.steps ?? []
        if (steps.length > 0) {
          const solution = out.results[0]?.solution_latex?.slice(0, 2000)
          derived.push({
            class: 'computed',
            label: 'COMPUTED — DERIVED, NOT FROM YOUR SOURCES',
            ...(solution ? { solution } : {}),
            steps: steps.map((step) => ({
              latex: step.latex,
              status:
                step.status === 'checked'
                  ? 'checked'
                  : step.status === 'failed'
                    ? 'failed'
                    : 'unchecked',
              ...(step.detail ? { detail: step.detail.slice(0, 200) } : {}),
            })),
          })
        }
      }
    }
  } catch (error) {
    if (!(error instanceof EngineUnavailable)) throw error
    engineStatus = 'degraded'
    response.meta.degraded = response.meta.degraded ?? {
      stage: 'engine',
      reason: error.reason.slice(0, 200),
    }
    if (rejectionLog) {
      try {
        await rejectionLog.append({
          ts: new Date().toISOString(),
          requestId,
          query: query.slice(0, 500),
          prompt: query.slice(0, 500),
          strategy: response.meta.strategy,
          candidateIds: [],
          gate: 'G6_ENGINE',
          message: error.reason.slice(0, 200),
          raw: error.reason.slice(0, 4000),
        })
      } catch {
        // telemetry is non-blocking; the answer ships regardless
      }
    }
  }

  if (derived.length > 0) response.derived = derived
  return { response, engineStatus }
}
