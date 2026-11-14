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

import { getSourceBlocks, __resetSourceBlocksCacheForTests } from './api'

const blocksBody = {
  source: { id: 'sky', title: 'T', url: 'https://example.com/a' },
  blocks: [
    {
      id: 'b1',
      kind: 'paragraph',
      html: '<p>hello</p>',
      text: 'hello',
      start: 0,
      end: 5,
    },
  ],
}

describe('getSourceBlocks', () => {
  afterEach(() => {
    __resetSourceBlocksCacheForTests()
  })

  test('first call fetches and caches; second call revalidates with the stored etag', async () => {
    const seen: string[] = []
    globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
      const headers = new Headers(init?.headers)
      seen.push(headers.get('if-none-match') ?? 'none')
      if (seen.length === 1) {
        return new Response(JSON.stringify(blocksBody), {
          status: 200,
          headers: {
            'content-type': 'application/json',
            etag: '"blocks-abc123"',
          },
        })
      }
      return new Response(null, { status: 304 })
    }) as typeof fetch

    const first = await getSourceBlocks('sky')
    const second = await getSourceBlocks('sky')

    expect(seen).toEqual(['none', '"blocks-abc123"'])
    expect(second).toBe(first) // 304 reuses the cached object identity
  })

  test('a fresh 200 re-pins the etag for the next revalidation', async () => {
    const etags = ['"blocks-v1"', '"blocks-v2"']
    let call = 0
    globalThis.fetch = (async () => {
      const etag = etags[call] ?? '"blocks-unknown"'
      call += 1
      return new Response(JSON.stringify(blocksBody), {
        status: 200,
        headers: { 'content-type': 'application/json', etag },
      })
    }) as typeof fetch

    await getSourceBlocks('sky')
    const fresh = await getSourceBlocks('sky')
    expect(fresh.source.id).toBe('sky')
    // after the second 200 the cache carries v2; a third call must send it
    const seen: string[] = []
    globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
      seen.push(new Headers(init?.headers).get('if-none-match') ?? 'none')
      return new Response(null, { status: 304 })
    }) as typeof fetch
    await getSourceBlocks('sky')
    expect(seen).toEqual(['"blocks-v2"'])
  })
})
