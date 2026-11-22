import { describe, expect, it, vi } from 'vitest'
import { ApiError, createApiClient } from './api'

const validResponse = {
  requestId: 'req-web-1',
  query: 'Why is the sky blue?',
  results: [
    {
      prompt: 'Why is the sky blue',
      status: 'selected',
      selection: {
        id: 'sky_s_0',
        text: 'Blue light scatters more than red light.',
        start: 0,
        end: 41,
        sourceId: 'sky',
        sourceUrl: 'https://example.com/sky',
        sourceTitle: 'Why the sky is blue',
        citation: 1,
      },
      candidates: 2,
      strategy: 'lexical_floor',
    },
  ],
  sources: [
    {
      id: 'sky',
      url: 'https://example.com/sky',
      title: 'Why the sky is blue',
      text: 'Blue light scatters more than red light.',
    },
  ],
  meta: {
    provider: 'mock:good',
    decomposedBy: 'llm',
    strategy: 'lexical_floor',
    topK: 10,
    candidates: 2,
    selected: 1,
    rejected: 0,
    durationMs: 5,
  },
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

const fetchReturning = (body: unknown, status = 200) =>
  vi.fn(async () => jsonResponse(body, status)) as unknown as typeof fetch

describe('web api client', () => {
  it('parses a valid selection against the core schema', async () => {
    const fetch = fetchReturning(validResponse)
    const client = createApiClient({ baseUrl: 'http://api.test/', fetch })

    const result = await client.select({ query: 'Why is the sky blue?' })

    expect(result.requestId).toBe('req-web-1')
    expect(result.results[0]?.status).toBe('selected')
    expect(fetch).toHaveBeenCalledWith(
      'http://api.test/api/select',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('reports an unreachable API as a transport failure', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('offline')
    }) as unknown as typeof fetch
    const client = createApiClient({ baseUrl: 'http://api.test', fetch: fetchImpl })

    const error = await client
      .select({ query: 'Why is the sky blue?' })
      .catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      kind: 'transport',
      message: 'The API is unreachable.',
    })
  })

  it('reports a non-2xx response as a transport failure', async () => {
    const client = createApiClient({
      baseUrl: 'http://api.test',
      fetch: fetchReturning({ error: 'down' }, 503),
    })

    await expect(
      client.select({ query: 'Why is the sky blue?' }),
    ).rejects.toMatchObject({
      kind: 'transport',
      message: 'The API returned 503.',
    })
  })

  it('reports a non-JSON body as a validation failure', async () => {
    const fetchImpl = vi.fn(
      async () => new Response('not json'),
    ) as unknown as typeof fetch
    const client = createApiClient({ baseUrl: 'http://api.test', fetch: fetchImpl })

    await expect(
      client.select({ query: 'Why is the sky blue?' }),
    ).rejects.toMatchObject({
      kind: 'validation',
      message: 'The selection response was not JSON.',
    })
  })

  it('reports a wrong-shaped body as a validation failure', async () => {
    const client = createApiClient({
      baseUrl: 'http://api.test',
      fetch: fetchReturning({ requestId: 'incomplete' }),
    })

    await expect(
      client.select({ query: 'Why is the sky blue?' }),
    ).rejects.toMatchObject({
      kind: 'validation',
      message: 'The selection response shape is invalid.',
    })
  })

  it('rejects an empty query before any request is sent', async () => {
    const fetch = fetchReturning(validResponse)
    const client = createApiClient({ baseUrl: 'http://api.test', fetch })

    await expect(client.select({ query: '   ' })).rejects.toMatchObject({
      kind: 'validation',
      message: 'The query is invalid.',
    })
    expect(fetch).not.toHaveBeenCalled()
  })
})
