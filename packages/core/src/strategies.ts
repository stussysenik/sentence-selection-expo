import { allCandidates, scoreCandidates } from './rank'
import type { Candidate, IndexedSource, Strategy, StrategyName } from './types'

export const DEFAULT_TOP_K = 10
export const MAX_TOP_K = 50
export const NONE_LIMIT = 120
export const FLOOR_LIMIT = 80
export const RELATIVE_FLOOR = 0.9

export function normalizeStrategy(
  name: StrategyName = 'lexical_floor',
  topK = DEFAULT_TOP_K,
): Strategy {
  const normalizedTopK = Math.max(1, Math.min(MAX_TOP_K, Math.trunc(topK)))
  return { name, topK: normalizedTopK }
}

export function chooseCandidates(
  prompt: string,
  indexedSources: IndexedSource[],
  strategy: Strategy,
): Candidate[] {
  if (indexedSources.length === 0) return []

  if (strategy.name === 'none') {
    return allCandidates(prompt, indexedSources)
      .slice(0, NONE_LIMIT)
      .map((item) => item.candidate)
  }

  const scored = scoreCandidates(prompt, indexedSources)
  if (strategy.name === 'top_k_lexical') {
    return scored.slice(0, strategy.topK).map((item) => item.candidate)
  }

  const top = scored[0]?.score ?? 0
  if (top <= 0) return []

  return scored
    .filter((item) => item.score >= top * RELATIVE_FLOOR)
    .slice(0, FLOOR_LIMIT)
    .map((item) => item.candidate)
}
