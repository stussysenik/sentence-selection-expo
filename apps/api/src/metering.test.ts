import { describe, expect, test } from 'vitest'
import { loadConfig } from './config'
import { measureCost } from './metering'

const base = {
  PORT: '8787',
  SOURCE_ADAPTERS: 'mock',
  REJECTION_LOG_PATH: '/tmp/metering-test.jsonl',
}

describe('cost metering', () => {
  test('reports estimated tokens with priced=false when no price is set', () => {
    const cost = measureCost(
      'a'.repeat(400),
      'b'.repeat(80),
      loadConfig(base),
      'mock:good',
    )
    expect(cost).toMatchObject({
      estimatedInputTokens: 100,
      estimatedOutputTokens: 20,
      priced: false,
      usd: 0,
      estimated: true,
      source: 'estimate',
      calls: 0,
      provider: 'mock:good',
    })
  })

  test('prefers provider usage and marks the report as non-estimated', () => {
    const config = loadConfig({
      ...base,
      PRICE_IN_PER_M: '2',
      PRICE_OUT_PER_M: '8',
    })
    const cost = measureCost('a'.repeat(400), 'b'.repeat(80), config, 'gemini:x', {
      inputTokens: 1200,
      outputTokens: 300,
      calls: 2,
    })
    expect(cost).toMatchObject({
      estimatedInputTokens: 1200,
      estimatedOutputTokens: 300,
      calls: 2,
      estimated: false,
      source: 'provider',
      usd: 0.0048,
    })
  })

  test('computes usd from configured per-million prices', () => {
    const config = loadConfig({
      ...base,
      PRICE_IN_PER_M: '2',
      PRICE_OUT_PER_M: '8',
    })
    const cost = measureCost('a'.repeat(400), 'b'.repeat(80), config, 'mock:good')
    expect(cost).toMatchObject({
      priced: true,
      usd: 0.00036,
    })
  })
})
