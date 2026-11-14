import { decompose } from './decompose'
import { canonicalizeUrl, indexSources, SourceIdCollisionError } from './indexer'
import { chooseCandidates, normalizeStrategy } from './strategies'
import { selectOne } from './select'
import { compareText } from './text'
import type { SelectResponse } from './contracts'
import type {
  AdapterReport,
  Candidate,
  Complete,
  DegradedNote,
  GateFailure,
  LinkOutcome,
  PromptOutcome,
  RejectionRecord,
  RunSummary,
  Source,
  StrategyName,
} from './types'

const MAX_LOGGED_RAW = 4_000
const MAX_ERROR_MESSAGE = 4_000
const DEFAULT_SINK_MAX_PENDING = 50

export type SearchSourcesResult =
  | Source[]
  | { sources: Source[]; adapters?: AdapterReport[] }

export type SearchSources = (
  prompt: string,
  signal?: AbortSignal,
) => Promise<SearchSourcesResult>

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
  onRunSummary?: (summary: RunSummary) => void
  rejectionSinkMaxPending?: number
  metaExtras?: {
    links?: LinkOutcome[]
    persisted?: boolean
  }
  extraSources?: Source[]
}

function errorMessage(error: unknown): string {
  const message =
    error instanceof Error ? error.message : String(error ?? 'unknown error')
  return message.slice(0, MAX_ERROR_MESSAGE)
}

function normalizeSearch(result: SearchSourcesResult): {
  sources: Source[]
  adapters?: AdapterReport[]
} {
  if (Array.isArray(result)) return { sources: result }
  return { sources: result.sources, adapters: result.adapters }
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
  const adapterByName = new Map<string, AdapterReport>()
  const mergeAdapterReports = (reports: AdapterReport[]) => {
    for (const report of reports) {
      const existing = adapterByName.get(report.name)
      if (!existing) {
        adapterByName.set(report.name, { ...report })
        continue
      }
      existing.sources += report.sources
      existing.failed += report.failed
      existing.ok = existing.failed === 0
    }
  }
  // Contract carries one degraded note; the first absorbed failure wins.
  let degraded: DegradedNote | undefined = decomposition.degraded
  const recordDegraded = (note: DegradedNote) => {
    if (degraded) return
    degraded = { stage: note.stage, reason: note.reason.slice(0, 200) }
  }
  let failureStage: 'search' | 'select' = 'search'
  const results: PromptOutcome[] = []
  let nextCitation = 1
  let candidateTotal = 0
  let sinkPending = 0
  let rejectionSinkDrops = 0
  const sinkMaxPending = input.rejectionSinkMaxPending ?? DEFAULT_SINK_MAX_PENDING

  const rejectionWithSink = (
    prompt: string,
    failure: GateFailure,
    candidateIds: string[],
    candidates: number,
  ) => {
    results.push({
      prompt,
      status: 'rejected',
      rejection: { gate: failure.gate, message: failure.message },
      candidates,
      strategy: strategy.name,
    })

    if (!input.onRejection) return
    if (sinkPending >= sinkMaxPending) {
      rejectionSinkDrops += 1
      return
    }
    sinkPending += 1
    const record: RejectionRecord = {
      ts: new Date(input.now()).toISOString(),
      requestId: input.requestId,
      query: input.query,
      prompt,
      strategy: strategy.name,
      candidateIds,
      gate: failure.gate,
      message: failure.message,
      raw: failure.raw.slice(0, MAX_LOGGED_RAW),
    }
    Promise.resolve()
      .then(() => input.onRejection!(record))
      .catch((error) => console.error('[rejection-log]', error))
      .finally(() => {
        sinkPending -= 1
      })
  }

  for (const prompt of decomposition.prompts) {
    // One failure boundary per prompt: siblings never inherit it.
    let stageCandidates = 0

    try {
      failureStage = 'search'
      const searched = normalizeSearch(
        await input.searchSources(prompt, input.signal),
      )
      if (searched.adapters) mergeAdapterReports(searched.adapters)
      const indexed = indexSources([
        ...searched.sources,
        ...(input.extraSources ?? []),
      ])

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
      stageCandidates = candidates.length
      candidateTotal += stageCandidates

      failureStage = 'select'
      const outcome = await selectOne({
        prompt,
        candidates,
        complete: input.llm.complete,
        signal: input.signal,
      })

      if (!outcome.ok) {
        rejectionWithSink(
          prompt,
          outcome.failure,
          candidates.map((item) => item.id),
          stageCandidates,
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
        candidates: stageCandidates,
        strategy: strategy.name,
      })
    } catch (error) {
      recordDegraded({ stage: failureStage, reason: errorMessage(error) })
      rejectionWithSink(
        prompt,
        {
          gate: 'G5_RUNTIME',
          message: errorMessage(error),
          raw: errorMessage(error),
        },
        [],
        stageCandidates,
      )
    }
  }

  const sources = [...sourceById.values()].sort((a, b) => compareText(a.id, b.id))
  const selected = results.filter((result) => result.status === 'selected').length
  const durationMs = Math.max(0, Math.round(input.now() - started))
  const links = input.metaExtras?.links ?? []

  const adapterReports = [...adapterByName.values()]
  if (!degraded) {
    const failedAdapter = adapterReports.find((report) => !report.ok)
    if (failedAdapter)
      recordDegraded({
        stage: 'search',
        reason: `adapter_${failedAdapter.name}_failed`,
      })
  }
  input.onRunSummary?.({
    requestId: input.requestId,
    durationMs,
    decomposedBy: decomposition.mode,
    ...(degraded ? { degraded } : {}),
    adapters: adapterReports,
    candidates: candidateTotal,
    selected,
    rejected: results.length - selected,
    links: links.map(({ status }) => ({ status })),
    ...(input.metaExtras?.persisted !== undefined
      ? { persisted: input.metaExtras.persisted }
      : {}),
    rejectionSinkDrops,
  })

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
      durationMs,
      ...(input.metaExtras?.persisted !== undefined
        ? { persisted: input.metaExtras.persisted }
        : {}),
      ...(adapterReports.length > 0 ? { adapters: adapterReports } : {}),
      ...(input.metaExtras?.links ? { links: input.metaExtras.links } : {}),
      ...(degraded ? { degraded } : {}),
    },
  }
}
