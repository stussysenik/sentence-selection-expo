import { afterEach, describe, expect, test, vi } from 'vitest'

vi.mock('expo-constants', () => ({
  default: { expoConfig: { hostUri: 'localhost:8082' } },
}))
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }))

import { select } from './api'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
  vi.useRealTimers()
})

describe('select', () => {
  test('a runaway request ends at the 120s budget even if the server never answers', async () => {
    vi.useFakeTimers()
    globalThis.fetch = ((_input: unknown, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const error = new Error('The operation was aborted.')
          error.name = 'AbortError'
          reject(error)
        })
      })) as typeof fetch

    let settled = false
    const outcome = select({
      query: 'Who won?',
      strategy: 'lexical_floor',
      topK: 4,
      requestId: 'budget-1',
      signal: new AbortController().signal,
    })
      .catch((error: unknown) => error)
      .finally(() => {
        settled = true
      })

    await vi.advanceTimersByTimeAsync(120_100)

    expect(settled).toBe(true)
    const error = await outcome
    expect((error as { code?: string }).code).toBe('timeout')
  })

  test('cancelling during the retry wait ends the request without starting another attempt', async () => {
    let calls = 0
    globalThis.fetch = (async () => {
      calls += 1
      return new Response('{"error":"upstream_timeout"}', {
        status: 503,
        headers: {
          'content-type': 'application/json',
          'retry-after': '30',
        },
      })
    }) as typeof fetch

    const controller = new AbortController()
    const pending = select({
      query: 'Who won?',
      strategy: 'lexical_floor',
      topK: 4,
      requestId: 'cancel-during-retry',
      signal: controller.signal,
    }).catch((error: unknown) => error)

    await new Promise((resolve) => setTimeout(resolve, 25))
    controller.abort()

    const error = await pending
    expect((error as Error).name).toBe('AbortError')
    expect(calls).toBe(1)
  })
})
