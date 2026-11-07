import { decompose } from './decompose'
import { canonicalizeUrl, indexSources, SourceIdCollisionError } from './indexer'
import { chooseCandidates, normalizeStrategy } from './strategies'
import { selectOne } from './select'
import { compareText } from './text'
import type { SelectResponse } from './contracts'
import type {
  Candidate,
  Complete,
  GateFailure,
  PromptOutcome,
  PublicRejection,
  RejectionRecord,
  Source,
  StrategyName,
} from './types'

const MAX_LOGGED_RAW = 4000

export type SearchSources = (
  prompt: string,
  signal?: AbortSignal,
) => Promise<Source[]>

export type RunSelectionInput = {
  requestId: string
  query: string
  llm: { complete: Complete; name: string }
  searchSources: SearchSources
  strategy?: StrategyName
  topK?: number
  signal?: AbortSignal
  now: () => number
  onRejection?: (record: RejectionRecord) => Promise<void> | void
}

function publicRejection(failure: GateFailure): PublicRejection {
  return { gate: failure.gate, message: failure.message }
}

export async function runSelection(
  input: RunSelectionInput,
): Promise<SelectResponse> {
  const started = input.now()
  const strategy = normalizeStrategy(input.strategy, input.topK)
  const decomposition = await decompose(
    input.query,
    input.llm.complete,
    input.signal,
  )
  const sourceById = new Map<string, Source>()
  const sourceUrlById = new Map<string, string>()
  const citationBySource = new Map<string, number>()
  const results: PromptOutcome[] = []
  let nextCitation = 1
  let candidateTotal = 0

  for (const prompt of decomposition.prompts) {
    const returned = await input.searchSources(prompt, input.signal)
    const indexed = indexSources(returned)

    for (const item of indexed) {
      const canonical = canonicalizeUrl(item.source.url)
      const existingUrl = sourceUrlById.get(item.source.id)
      if (existingUrl !== undefined && existingUrl !== canonical) {
        throw new SourceIdCollisionError(item.source.id, existingUrl, canonical)
      }
      sourceUrlById.set(item.source.id, canonical)
      if (!sourceById.has(item.source.id))
        sourceById.set(item.source.id, item.source)
    }

    const candidates = chooseCandidates(prompt, indexed, strategy)
    candidateTotal += candidates.length

    const rejection = async (failure: GateFailure, candidateIds: string[]) => {
      results.push({
        prompt,
        status: 'rejected',
        rejection: publicRejection(failure),
        candidates: candidates.length,
        strategy: strategy.name,
      })

      if (!input.onRejection) return
      try {
        await input.onRejection({
          ts: new Date(input.now()).toISOString(),
          requestId: input.requestId,
          query: input.query,
          prompt,
          strategy: strategy.name,
          candidateIds,
          gate: failure.gate,
          message: failure.message,
          raw: failure.raw.slice(0, MAX_LOGGED_RAW),
        })
      } catch (error) {
        console.error('[rejection-log]', error)
      }
    }

    if (candidates.length === 0) {
      await rejection(
        {
          gate: 'G0_NO_CANDIDATES',
          message: 'No candidates were retrieved.',
          raw: '',
        },
        [],
      )
      continue
    }

    const outcome = await selectOne({
      prompt,
      candidates,
      complete: input.llm.complete,
      signal: input.signal,
    })

    if (!outcome.ok) {
      await rejection(
        outcome.failure,
        candidates.map((item) => item.id),
      )
      continue
    }

    const candidate: Candidate = outcome.candidate
    let citation = citationBySource.get(candidate.sourceId)
    if (citation === undefined) {
      citation = nextCitation
      nextCitation += 1
      citationBySource.set(candidate.sourceId, citation)
    }

    results.push({
      prompt,
      status: 'selected',
      selection: { ...candidate, citation },
      candidates: candidates.length,
      strategy: strategy.name,
    })
  }

  const sources = [...sourceById.values()].sort((a, b) => compareText(a.id, b.id))
  const selected = results.filter((result) => result.status === 'selected').length

  return {
    requestId: input.requestId,
    query: input.query,
    results,
    sources,
    meta: {
      provider: input.llm.name,
      decomposedBy: decomposition.mode,
      strategy: strategy.name,
      topK: strategy.topK,
      candidates: candidateTotal,
      selected,
      rejected: results.length - selected,
      durationMs: Math.max(0, Math.round(input.now() - started)),
    },
  }
}
