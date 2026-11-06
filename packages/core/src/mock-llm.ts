import { heuristicPrompts } from './decompose'
import { terms } from './text'
import type { Complete, CompleteInput } from './types'

export const MOCK_MODES = ['good', 'prose', 'out_of_set', 'ungrounded'] as const

export type MockMode = (typeof MOCK_MODES)[number]

function overlap(prompt: string, candidate: { text: string }): number {
  const query = new Set(terms(prompt))
  return terms(candidate.text).filter((term) => query.has(term)).length
}

function selectFor(mode: MockMode, input: CompleteInput): string {
  const candidates = [...(input.meta?.candidates ?? [])]
  if (candidates.length === 0) return '{"selected":""}'

  const prompt = input.meta?.prompt ?? input.user
  const scored = candidates
    .map((candidate) => ({ candidate, score: overlap(prompt, candidate) }))
    .sort((a, b) => b.score - a.score)

  if (mode === 'prose') {
    return `The closest sentence is ${scored[0]?.candidate.id ?? 'unknown'}.`
  }

  if (mode === 'out_of_set') {
    const sourceId = scored[0]?.candidate.id.split('_s_')[0] ?? 'missing'
    return JSON.stringify({ selected: `${sourceId}_s_999` })
  }

  if (mode === 'ungrounded') {
    const ungrounded = [...scored].reverse().find((item) => item.score === 0)
    const picked = ungrounded ?? scored[scored.length - 1]
    return JSON.stringify({ selected: picked?.candidate.id ?? '' })
  }

  return JSON.stringify({ selected: scored[0]?.candidate.id ?? '' })
}

export function createMockComplete(mode: MockMode = 'good'): Complete {
  return async (input) => {
    if (input.task === 'decompose') {
      if (mode === 'prose') return 'Here are several research prompts.'
      const query = input.user.trim()
      const prompts = heuristicPrompts(query)
      return JSON.stringify({ prompts: prompts.length > 0 ? prompts : [query] })
    }

    return selectFor(mode, input)
  }
}

export function mockProviderName(mode: MockMode): string {
  return `mock:${mode}`
}
