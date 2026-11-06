import { sourceIdFromUrl } from '@repo/core'
import type { Source } from '@repo/core'
import { SourceProviderError } from './types'
import type { SourceAdapter } from './types'

type TavilyResult = {
  url?: unknown
  title?: unknown
  content?: unknown
  raw_content?: unknown
}

export function createTavilyAdapter(options: {
  apiKey: string
  results: number
  timeoutMs?: number
}): SourceAdapter {
  return {
    name: 'tavily',
    async search(request) {
      const timeout = AbortSignal.timeout(options.timeoutMs ?? 20_000)
      const signal = request.signal
        ? AbortSignal.any([request.signal, timeout])
        : timeout

      let response: Response
      try {
        response = await fetch('https://api.tavily.com/search', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            api_key: options.apiKey,
            query: request.prompt,
            max_results: options.results,
            include_raw_content: true,
            search_depth: 'basic',
          }),
          signal,
        })
      } catch (error) {
        if (signal.aborted) throw error
        throw new SourceProviderError(
          'tavily',
          'Tavily request failed before a response.',
        )
      }

      if (!response.ok) {
        const detail = (await response.text()).slice(0, 240)
        throw new SourceProviderError(
          'tavily',
          'Tavily request failed.',
          response.status,
          detail,
        )
      }

      const payload = (await response.json()) as { results?: TavilyResult[] }
      const fetchedAt = new Date().toISOString()

      return (payload.results ?? []).flatMap((item): Source[] => {
        const url = typeof item.url === 'string' ? item.url : ''
        const text =
          typeof item.raw_content === 'string' && item.raw_content.trim()
            ? item.raw_content
            : typeof item.content === 'string'
              ? item.content
              : ''
        if (!url || !text.trim()) return []
        const title =
          typeof item.title === 'string' && item.title.trim()
            ? item.title.trim()
            : url
        return [
          {
            id: sourceIdFromUrl(url),
            url,
            title,
            text,
            provider: 'tavily',
            fetchedAt,
          },
        ]
      })
    },
  }
}
