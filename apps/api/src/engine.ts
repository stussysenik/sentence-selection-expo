// Private engine client (@math-engine change, design D1/D10).
// 10s cap, circuit breaker (3 consecutive failures -> 30s cooldown).
// Any failure raises EngineUnavailable; callers degrade to UNVERIFIED.
// Flag: ENGINE_VERIFY=1 (default off) — the caller decides whether to invoke at all.

export type EngineClaimResult = {
  id?: string
  status: 'unchecked' | 'checked' | 'failed' | 'ok'
  tier?: string
  detail?: string
  steps?: Array<{
    latex: string
    status: 'unchecked' | 'checked' | 'failed'
    detail?: string
  }>
  solution_latex?: string
}

export type EngineResponse = {
  ok: true
  request_id: string
  versions: Record<string, string>
  results: EngineClaimResult[]
}

export class EngineUnavailable extends Error {
  readonly reason: string

  constructor(reason: string) {
    super(`engine unavailable: ${reason}`)
    this.name = 'EngineUnavailable'
    this.reason = reason
  }
}

const TIMEOUT_MS = 10_000
const BREAKER_THRESHOLD = 3
const BREAKER_COOLDOWN_MS = 30_000

const breaker = { failures: 0, openUntil: 0 }

export function resetEngineBreakerForTests(): void {
  breaker.failures = 0
  breaker.openUntil = 0
}

function engineUrl(): string {
  return (process.env.ENGINE_URL ?? 'http://localhost:8100').replace(/\/+$/, '')
}

async function breakerFetch(payload: unknown): Promise<EngineResponse> {
  const now = Date.now()
  if (breaker.openUntil > now) throw new EngineUnavailable('circuit_open')

  const token = (process.env.ENGINE_TOKEN ?? '').trim()
  if (!token) throw new EngineUnavailable('engine_token_unset')

  let response: Response
  try {
    response = await fetch(`${engineUrl()}/api/engine`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    noteEngineFailure()
    throw new EngineUnavailable(
      error instanceof Error ? error.message : String(error),
    )
  }

  if (!response.ok) {
    noteEngineFailure()
    throw new EngineUnavailable(`http_${response.status}`)
  }

  let body: EngineResponse
  try {
    body = (await response.json()) as EngineResponse
  } catch {
    noteEngineFailure()
    throw new EngineUnavailable('bad_json')
  }
  breaker.failures = 0
  return body
}

function noteEngineFailure(): void {
  breaker.failures += 1
  if (breaker.failures >= BREAKER_THRESHOLD) {
    breaker.openUntil = Date.now() + BREAKER_COOLDOWN_MS
  }
}

export type VerifyClaim = {
  id: string
  kind: 'identity' | 'units'
  lhs: string
  rhs: string
}

/** Verify algebraic claims; the caller handles EngineUnavailable as degrade-to-unchecked. */
export async function verifyClaims(claims: VerifyClaim[]): Promise<EngineResponse> {
  return breakerFetch({ task: 'verify', claims })
}

export type ComputeKind = 'solve' | 'diff' | 'integrate'

/** Ask the engine to generate and check a derivation; same failure semantics. */
export async function computeExpression(
  kind: ComputeKind,
  expression: string,
  variable: string,
): Promise<EngineResponse> {
  return breakerFetch({ task: 'compute', kind, expression, variable })
}

export function engineVersionInfo(): Record<string, string> {
  return {
    engine: '0.1.0',
    client: 'breaker-3of30s',
    timeout_ms: String(TIMEOUT_MS),
  }
}
