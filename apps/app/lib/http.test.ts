import { afterEach, describe, expect, test, vi } from 'vitest'
import { HttpError, isAbortError, requestJson, type HttpOptions } from './http'

const originalFetch = globalThis.fetch

function hangingAbortAwareFetch() {
  return ((_input: unknown, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const error = new Error('The operation was aborted.')
        error.name = 'AbortError'
        reject(error)
      })
    })) as typeof fetch
}

afterEach(() => {
  globalThis.fetch = originalFetch
  vi.useRealTimers()
})

describe('requestJson', () => {
  test('an unanswered request ends at the overall budget, not after one attempt', async () => {
    vi.useFakeTimers()
    globalThis.fetch = hangingAbortAwareFetch()

    let settled = false
    const outcome = requestJson<unknown>(
      'http://internal.local:8787',
      '/api/select',
      {
        method: 'POST',
        body: { query: 'x' },
        timeoutMs: 180_000,
        retries: 2,
        budgetMs: 120_000,
        random: () => 0.5,
      } as HttpOptions,
    )
      .catch((error: unknown) => error)
      .finally(() => {
        settled = true
      })

    await vi.advanceTimersByTimeAsync(120_100)

    expect(settled).toBe(true)
    const error = await outcome
    expect(error).toBeInstanceOf(HttpError)
    expect((error as HttpError).code).toBe('timeout')
  })

  test('a timeout error does not leak the API base URL', async () => {
    vi.useFakeTimers()
    globalThis.fetch = hangingAbortAwareFetch()

    const outcome = requestJson('http://internal.local:8787', '/api/select', {
      method: 'POST',
      body: { query: 'x' },
      timeoutMs: 30_000,
      retries: 0,
    }).catch((error: unknown) => error)

    await vi.advanceTimersByTimeAsync(30_100)

    const error = await outcome
    expect(error).toBeInstanceOf(HttpError)
    expect((error as HttpError).message).not.toContain('internal.local')
  })

  test('a transport failure is reported without leaking the API base URL', async () => {
    globalThis.fetch = (() =>
      Promise.reject(new TypeError('Network request failed'))) as typeof fetch

    const error: unknown = await requestJson(
      'http://internal.local:8787',
      '/health',
      { retries: 0 },
    ).catch((cause: unknown) => cause)

    expect(error).toBeInstanceOf(HttpError)
    expect((error as HttpError).message).not.toContain('internal.local')
    expect((error as HttpError).message).toMatch(/reach/i)
  })

  test('isAbortError recognises an AbortError', () => {
    const error = new Error('The operation was aborted.')
    error.name = 'AbortError'
    expect(isAbortError(error)).toBe(true)
    expect(isAbortError(new Error('nope'))).toBe(false)
  })
})
