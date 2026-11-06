import { sourceIdFromUrl } from '@repo/core'
import type { Source } from '@repo/core'
import { SourceProviderError } from './types'
import type { SourceAdapter } from './types'

type ExaResult = {
  url?: unknown
  title?: unknown
  text?: unknown
  contents?: { text?: unknown }
}

export function createExaAdapter(options: {
  apiKey: string
  results: number
  timeoutMs?: number
}): SourceAdapter {
  return {
    name: 'exa',
    async search(request) {
      const timeout = AbortSignal.timeout(options.timeoutMs ?? 20_000)
      const signal = request.signal
        ? AbortSignal.any([request.signal, timeout])
        : timeout

      let response: Response
      try {
        response = await fetch('https://api.exa.ai/search', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-api-key': options.apiKey,
          },
          body: JSON.stringify({
            query: request.prompt,
            numResults: options.results,
            type: 'auto',
            contents: { text: { maxCharacters: 6000 } },
          }),
          signal,
        })
      } catch (error) {
        if (signal.aborted) throw error
        throw new SourceProviderError(
          'exa',
          'Exa request failed before a response.',
        )
      }

      if (!response.ok) {
        const detail = (await response.text()).slice(0, 240)
        throw new SourceProviderError(
          'exa',
          'Exa request failed.',
          response.status,
          detail,
        )
      }

      const payload = (await response.json()) as { results?: ExaResult[] }
      const fetchedAt = new Date().toISOString()

      return (payload.results ?? []).flatMap((item): Source[] => {
        const url = typeof item.url === 'string' ? item.url : ''
        const text =
          typeof item.text === 'string'
            ? item.text
            : typeof item.contents?.text === 'string'
              ? item.contents.text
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
            provider: 'exa',
            fetchedAt,
          },
        ]
      })
    },
  }
}
