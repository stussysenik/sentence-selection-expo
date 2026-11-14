import { applyGates } from './gates'
import type { Candidate, Complete, GateFailure } from './types'

const MAX_CANDIDATE_CHARS = 700

const SYSTEM = `You select exactly one sentence for a research prompt.
Return only JSON with this shape: {"selected":"<id>"}.
Rules:
- "selected" must be one id from CANDIDATES.
- Choose the sentence that directly answers the research prompt.
- Never copy, quote, summarize, or rewrite sentence text.
- Return no other keys and no commentary.`

export type SelectOneInput = {
  prompt: string
  candidates: Candidate[]
  complete: Complete
  signal?: AbortSignal
}

export type SelectOneResult =
  | { ok: true; candidate: Candidate }
  | { ok: false; failure: GateFailure }

export function buildSelectionPrompt(
  prompt: string,
  candidates: Candidate[],
): string {
  const lines = candidates.map(
    (candidate) =>
      `${candidate.id}: ${candidate.text.replace(/\s+/g, ' ').slice(0, MAX_CANDIDATE_CHARS)}`,
  )
  return `RESEARCH PROMPT\n${prompt}\n\nCANDIDATES\n${lines.join('\n')}`
}

export async function selectOne({
  prompt,
  candidates,
  complete,
  signal,
}: SelectOneInput): Promise<SelectOneResult> {
  if (candidates.length === 0) {
    return {
      ok: false,
      failure: {
        gate: 'G0_NO_CANDIDATES',
        message: 'No candidates were retrieved.',
        raw: '',
      },
    }
  }

  const raw = await complete({
    task: 'select',
    system: SYSTEM,
    user: buildSelectionPrompt(prompt, candidates),
    signal,
    meta: { prompt, candidates },
  })

  return applyGates(raw, prompt, candidates)
}
