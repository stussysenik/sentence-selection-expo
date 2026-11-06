export type DecompositionMode = 'llm' | 'heuristic' | 'fallback' | 'single'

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

export type CompleteInput = {
  task: 'decompose' | 'select'
  system: string
  user: string
  signal?: AbortSignal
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
