import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { SelectResponse } from '@repo/core'

import { createMemoryRejectionLog } from './rejections'
import { applyVerification } from './verify'
import { resetEngineBreakerForTests } from './engine'

function selectedFixture(): SelectResponse {
  return {
    requestId: 'req-verify-test',
    query: 'Why does sin(x)^2 + cos(x)^2 = 1 hold?',
    results: [
      {
        prompt: 'p1',
        status: 'selected',
        selection: {
          id: 'sky_s_1',
          text: 'sin(x)^2 + cos(x)^2 = 1',
          start: 0,
          end: 21,
          sourceId: 'sky',
          sourceUrl: 'https://example.com/sky',
          sourceTitle: 'Trig identity',
          citation: 1,
        },
        candidates: 1,
        strategy: 'none',
      },
    ],
    sources: [
      {
        id: 'sky',
        url: 'https://example.com/sky',
        title: 'Trig identity',
        text: 'sin(x)^2 + cos(x)^2 = 1',
        provider: 'mock',
        fetchedAt: '2026-11-14T00:00:00.000Z',
      },
    ],
    meta: {
      provider: 'mock',
      decomposedBy: 'heuristic',
      strategy: 'none',
      topK: 5,
      candidates: 1,
      selected: 1,
      rejected: 0,
      durationMs: 1,
    },
  }
}

function rejectedFixture(): SelectResponse {
  const selected = selectedFixture()
  return {
    ...selected,
    results: [
      {
        prompt: 'p1',
        status: 'rejected',
        rejection: { gate: 'G0_NO_CANDIDATES', message: 'nothing retrieved' },
        candidates: 0,
        strategy: 'none',
      },
    ],
    sources: [],
    meta: { ...selected.meta, candidates: 0, selected: 0, rejected: 1 },
  }
}

function engineOk(results: unknown[]) {
  return new Response(
    JSON.stringify({
      ok: true,
      request_id: 'req-engine',
      versions: { sympy: '1.14.0' },
      results,
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  )
}

describe('applyVerification', () => {
  beforeEach(() => {
    vi.stubEnv('ENGINE_VERIFY', '1')
    vi.stubEnv('ENGINE_TOKEN', 'test-token')
    vi.stubEnv('ENGINE_URL', 'http://engine.test')
    resetEngineBreakerForTests()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    resetEngineBreakerForTests()
  })

  test('skips entirely when ENGINE_VERIFY is not 1', async () => {
    vi.stubEnv('ENGINE_VERIFY', '0')
    vi.stubGlobal('fetch', vi.fn())
    const response = selectedFixture()
    const { engineStatus } = await applyVerification(
      response,
      response.query,
      response.requestId,
    )
    expect(engineStatus).toBe('skipped')
    expect(fetch).not.toHaveBeenCalled()
    expect(response.derived).toBeUndefined()
  })

  test('verifies the identity claim and annotates derived[] additively', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        engineOk([{ id: 'claim-1', status: 'checked', tier: 'simplify' }]),
      ),
    )
    const response = selectedFixture()
    const resultsBefore = JSON.stringify(response.results)
    const metaBefore = JSON.stringify(response.meta)

    const { engineStatus } = await applyVerification(
      response,
      response.query,
      response.requestId,
    )

    expect(engineStatus).toBe('ran')
    expect(response.derived).toHaveLength(1)
    expect(response.derived?.[0]?.class).toBe('verified')
    expect(response.derived?.[0]?.steps[0]).toMatchObject({
      latex: 'sin(x)^2 + cos(x)^2 = 1',
      status: 'checked',
    })
    // selections + citations byte-identical; only derived[] added
    expect(JSON.stringify(response.results)).toBe(resultsBefore)
    expect(JSON.stringify(response.meta)).toBe(metaBefore)
  })

  test('engine outage degrades to UNVERIFIED with a G6_ENGINE rejection record, never throws', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('connect ECONNREFUSED')
      }),
    )
    const response = selectedFixture()
    const resultsBefore = JSON.stringify(response.results)
    const rejectionLog = createMemoryRejectionLog()

    const { engineStatus } = await applyVerification(
      response,
      response.query,
      response.requestId,
      rejectionLog,
    )

    expect(engineStatus).toBe('degraded')
    expect(response.meta.degraded?.stage).toBe('engine')
    expect(response.derived).toBeUndefined()
    expect(JSON.stringify(response.results)).toBe(resultsBefore)
    expect(rejectionLog.records).toHaveLength(1)
    expect(rejectionLog.records[0]?.gate).toBe('G6_ENGINE')
  })

  test('zero selected + math-parseable query emits a COMPUTED block with the label', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        engineOk([
          {
            id: 'compute-1',
            status: 'ok',
            steps: [
              { latex: 'd/dx[x^2] = 2x', status: 'checked' },
              { latex: 'answer: 2x', status: 'checked' },
            ],
            solution_latex: '2x',
          },
        ]),
      ),
    )
    const response = rejectedFixture()

    const { engineStatus } = await applyVerification(
      response,
      'derivative of x^2',
      response.requestId,
    )

    expect(engineStatus).toBe('ran')
    expect(response.derived).toHaveLength(1)
    const block = response.derived?.[0]
    expect(block?.class).toBe('computed')
    expect(block?.label).toBe('COMPUTED — DERIVED, NOT FROM YOUR SOURCES')
    expect(block?.steps).toHaveLength(2)
    expect(block?.steps[0]?.status).toBe('checked')
    // citations untouched — computed blocks never carry citation chrome
    expect(block?.steps.every((step) => step.citeIndex === undefined)).toBe(true)
  })

  test('selected math content with a compute-pattern query verifies but never emits COMPUTED', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        engineOk([{ id: 'claim-1', status: 'checked', tier: 'simplify' }]),
      ),
    )
    const response = selectedFixture()

    const { engineStatus } = await applyVerification(
      response,
      'derivative of x^2',
      response.requestId,
    )

    expect(engineStatus).toBe('ran')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0]?.[1]?.body)).task).toBe(
      'verify',
    )
    expect(response.derived?.every((block) => block.class !== 'computed')).toBe(
      true,
    )
  })

  test('zero selected + non-math query never calls the engine', async () => {
    vi.stubGlobal('fetch', vi.fn())
    const response = rejectedFixture()

    const { engineStatus } = await applyVerification(
      response,
      'What is the capital of France?',
      response.requestId,
    )

    expect(engineStatus).toBe('ran')
    expect(fetch).not.toHaveBeenCalled()
    expect(response.derived).toBeUndefined()
  })
})
