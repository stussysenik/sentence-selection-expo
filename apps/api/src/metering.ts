/** Per-query cost. Uses provider token usage when present, otherwise an estimate. */

import type { TokenUsage } from '@repo/core'
import type { Config } from './config'

export type CostReport = {
  estimatedInputTokens: number
  estimatedOutputTokens: number
  usd: number
  priced: boolean
  provider: string
  estimated: boolean
  calls: number
  source: 'provider' | 'estimate'
}

export function measureCost(
  inputText: string,
  outputText: string,
  config: Config,
  provider: string,
  usage?: TokenUsage,
): CostReport {
  const hasUsage = Boolean(usage && usage.calls > 0)
  const estimatedInputTokens = hasUsage
    ? (usage?.inputTokens ?? 0)
    : Math.ceil(inputText.length / 4)
  const estimatedOutputTokens = hasUsage
    ? (usage?.outputTokens ?? 0)
    : Math.ceil(outputText.length / 4)
  const priced = config.PRICE_IN_PER_M > 0 || config.PRICE_OUT_PER_M > 0
  const usd = priced
    ? (estimatedInputTokens * config.PRICE_IN_PER_M +
        estimatedOutputTokens * config.PRICE_OUT_PER_M) /
      1_000_000
    : 0
  return {
    estimatedInputTokens,
    estimatedOutputTokens,
    usd,
    priced,
    provider,
    estimated: !hasUsage,
    calls: usage?.calls ?? 0,
    source: hasUsage ? 'provider' : 'estimate',
  }
}
