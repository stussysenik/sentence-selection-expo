import { createMockComplete, mockProviderName } from './mock-llm'
import { runSelection } from './pipeline'
import type { MockMode } from './mock-llm'
import type { GateCode, Source, Strategy } from './types'

export type BenchmarkStrategy = Strategy

export type BenchmarkRow = {
  query: string
  mode: MockMode
  strategy: string
  candidates: number
  selected: number
  rejected: number
  gates: Partial<Record<GateCode, number>>
}

export type BenchmarkInput = {
  corpus: Source[]
  queries: string[]
  modes?: MockMode[]
  strategies?: BenchmarkStrategy[]
}

export const DEFAULT_STRATEGIES: BenchmarkStrategy[] = [
  { name: 'none', topK: 10 },
  { name: 'lexical_floor', topK: 10 },
  { name: 'top_k_lexical', topK: 5 },
  { name: 'top_k_lexical', topK: 10 },
]

export function strategyLabel(strategy: BenchmarkStrategy): string {
  return strategy.name === 'top_k_lexical'
    ? `${strategy.name}:${strategy.topK}`
    : strategy.name
}

export async function benchmark(input: BenchmarkInput): Promise<BenchmarkRow[]> {
  const modes = input.modes ?? ['good', 'prose', 'out_of_set', 'ungrounded']
  const strategies = input.strategies ?? DEFAULT_STRATEGIES
  const rows: BenchmarkRow[] = []

  for (const mode of modes) {
    for (const strategy of strategies) {
      for (const [index, query] of input.queries.entries()) {
        const gates: Partial<Record<GateCode, number>> = {}
        const response = await runSelection({
          requestId: `bench-${mode}-${strategyLabel(strategy)}-${index}`,
          query,
          llm: {
            complete: createMockComplete(mode),
            name: mockProviderName(mode),
          },
          searchSources: async () => input.corpus,
          strategy: strategy.name,
          topK: strategy.topK,
          now: () => 0,
          onRejection: (record) => {
            gates[record.gate] = (gates[record.gate] ?? 0) + 1
          },
        })

        rows.push({
          query,
          mode,
          strategy: strategyLabel(strategy),
          candidates: response.meta.candidates,
          selected: response.meta.selected,
          rejected: response.meta.rejected,
          gates,
        })
      }
    }
  }

  return rows
}
