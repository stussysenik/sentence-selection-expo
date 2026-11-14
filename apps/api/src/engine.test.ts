import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import {
  computeExpression,
  EngineUnavailable,
  resetEngineBreakerForTests,
  verifyClaims,
} from './engine'

const ENGINE_ENV = { ENGINE_URL: 'http://engine.test', ENGINE_TOKEN: 'test-token' }

function okBody(results: unknown[]) {
  return {
    ok: true,
    request_id: 'req-engine-test',
    versions: { sympy: '1.14.0' },
    results,
  }
}

function stubFetch(impl: (input: string | URL | Request) => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(impl))
}

describe('engine client', () => {
  beforeEach(() => {
    Object.assign(process.env, ENGINE_ENV)
    resetEngineBreakerForTests()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete process.env.ENGINE_URL
    delete process.env.ENGINE_TOKEN
    resetEngineBreakerForTests()
  })

  test('verifyClaims posts the verify task with bearer auth', async () => {
    stubFetch(async (input) => {
      expect(String(input)).toBe('http://engine.test/api/engine')
      return new Response(
        JSON.stringify(okBody([{ id: 'c1', status: 'checked', tier: 'simplify' }])),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      )
    })

    const out = await verifyClaims([
      { id: 'c1', kind: 'identity', lhs: 'x', rhs: 'x' },
    ])
    expect(out.results[0]?.status).toBe('checked')

    const call = vi.mocked(fetch).mock.calls[0]
    const init = call?.[1] as RequestInit
    expect((init.headers as Record<string, string>).authorization).toBe(
      'Bearer test-token',
    )
    expect(JSON.parse(String(init.body)).task).toBe('verify')
  })

  test('fails closed with engine_token_unset before any network call', async () => {
    delete process.env.ENGINE_TOKEN
    stubFetch(async () => {
      throw new Error('must not be reached')
    })

    await expect(computeExpression('diff', 'x^2', 'x')).rejects.toMatchObject({
      name: 'EngineUnavailable',
      reason: 'engine_token_unset',
    })
  })

  test('HTTP 500 raises EngineUnavailable and counts toward the breaker', async () => {
    stubFetch(async () => new Response('boom', { status: 500 }))

    await expect(computeExpression('diff', 'x^2', 'x')).rejects.toMatchObject({
      reason: 'http_500',
    })
  })

  test('three consecutive failures open the circuit and short-circuit the fourth call', async () => {
    stubFetch(async () => new Response('boom', { status: 500 }))

    for (let i = 0; i < 3; i += 1) {
      await expect(computeExpression('diff', 'x^2', 'x')).rejects.toBeInstanceOf(
        EngineUnavailable,
      )
    }
    vi.mocked(fetch).mockClear()

    await expect(computeExpression('diff', 'x^2', 'x')).rejects.toMatchObject({
      reason: 'circuit_open',
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  test('a successful call resets the consecutive-failure count', async () => {
    stubFetch(async () => new Response('boom', { status: 500 }))
    await expect(computeExpression('diff', 'x^2', 'x')).rejects.toBeInstanceOf(
      EngineUnavailable,
    )
    await expect(computeExpression('diff', 'x^2', 'x')).rejects.toBeInstanceOf(
      EngineUnavailable,
    )

    stubFetch(
      async () =>
        new Response(JSON.stringify(okBody([{ id: 'c1', status: 'checked' }])), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    )
    await expect(computeExpression('diff', 'x^2', 'x')).resolves.toMatchObject({
      ok: true,
    })

    stubFetch(async () => new Response('boom', { status: 500 }))
    await expect(computeExpression('diff', 'x^2', 'x')).rejects.toBeInstanceOf(
      EngineUnavailable,
    )
    await expect(computeExpression('diff', 'x^2', 'x')).rejects.toBeInstanceOf(
      EngineUnavailable,
    )
    vi.mocked(fetch).mockClear()
    // still under the threshold — the breaker must not open
    await expect(computeExpression('diff', 'x^2', 'x')).rejects.toMatchObject({
      reason: 'http_500',
    })
  })
})
