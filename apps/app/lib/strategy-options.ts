import type { StrategyName } from '@repo/core/types'

export type StrategyOption = {
  readonly value: StrategyName
  readonly label: string
}

export const STRATEGY_OPTIONS: readonly StrategyOption[] = [
  { value: 'none', label: 'None' },
  { value: 'lexical_floor', label: 'Floor' },
  { value: 'top_k_lexical', label: 'Top 10' },
]
