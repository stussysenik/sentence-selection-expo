export type DecompositionMode = 'llm' | 'heuristic' | 'fallback'

export type StrategyName = 'none' | 'lexical_floor' | 'top_k_lexical'

export type Strategy = {
  name: StrategyName
  topK: number
}

export type Source = {
  id: string
  url: string
  title: string
  text: string
  provider?: string
  fetchedAt?: string
}

export type Sentence = {
  id: string
  text: string
  start: number
  end: number
}

export type IndexedSource = {
  source: Source
  sentences: Sentence[]
}

export type Candidate = {
  id: string
  text: string
  start: number
  end: number
  sourceId: string
  sourceUrl: string
  sourceTitle: string
}

export type SelectedSentence = Candidate & {
  citation: number
}

export type TokenUsage = {
  inputTokens: number
  outputTokens: number
  calls: number
}

export type CompleteInput = {
  task: 'decompose' | 'select'
  system: string
  user: string
  signal?: AbortSignal
  onUsage?: (usage: TokenUsage) => void
  meta?: {
    query?: string
    prompt?: string
    candidates?: ReadonlyArray<{ id: string; text: string }>
  }
}

export type Complete = (input: CompleteInput) => Promise<string>

export type GateCode =
  | 'G0_NO_CANDIDATES'
  | 'G1_PARSE'
  | 'G1_SHAPE'
  | 'G2_MEMBERSHIP'
  | 'G3_UNIQUENESS'
  | 'G4_GROUNDING'
  | 'G5_RUNTIME'
  | 'G6_ENGINE'

export type AdapterReport = {
  name: string
  ok: boolean
  sources: number
  failed: number
}

export type LinkStatus =
  | 'ok'
  | 'disabled'
  | 'skipped'
  | 'unreadable'
  | 'timeout'
  | 'too_large'
  | 'bad_content_type'

export type LinkOutcome = {
  url: string
  status: LinkStatus
  reason?: string
}

export type DegradedNote = {
  stage: 'decompose' | 'select' | 'search' | 'persist' | 'engine'
  reason: string
}

export type RunSummary = {
  requestId: string
  durationMs: number
  decomposedBy: DecompositionMode
  degraded?: DegradedNote
  adapters: AdapterReport[]
  candidates: number
  selected: number
  rejected: number
  links: Array<{ status: LinkStatus }>
  persisted?: boolean
  rejectionSinkDrops: number
}

export type PublicRejection = {
  gate: GateCode
  message: string
}

export type GateFailure = PublicRejection & {
  raw: string
}

export type PromptOutcome =
  | {
      prompt: string
      status: 'selected'
      selection: SelectedSentence
      candidates: number
      strategy: StrategyName
    }
  | {
      prompt: string
      status: 'rejected'
      rejection: PublicRejection
      candidates: number
      strategy: StrategyName
    }

export type RejectionRecord = {
  ts: string
  requestId: string
  query: string
  prompt: string
  strategy: StrategyName
  candidateIds: string[]
  gate: GateCode
  message: string
  raw: string
}

export type RejectionLog = {
  append(record: RejectionRecord): Promise<void>
}
