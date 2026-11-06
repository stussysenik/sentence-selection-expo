import type { Source } from '@repo/core'
import type { Config } from '../config'
import { createExaAdapter } from './exa'
import { createMockAdapter } from './mock'
import { createPasteAdapter } from './paste'
import { createTavilyAdapter } from './tavily'
import type { SearchRequest, SourceAdapter } from './types'

export { SourceProviderError } from './types'
export type { SearchRequest, SourceAdapter } from './types'
export { createStaticAdapter } from './static'

export function createAdapters(config: Config): SourceAdapter[] {
  return config.sourceAdapters.map((name) => {
    if (name === 'mock') return createMockAdapter({ corpusDir: config.CORPUS_DIR })
    if (name === 'paste') return createPasteAdapter(config.PASTE_DIR!)
    if (name === 'exa') {
      return createExaAdapter({
        apiKey: config.EXA_API_KEY!,
        results: config.EXA_RESULTS,
      })
    }
    return createTavilyAdapter({
      apiKey: config.TAVILY_API_KEY!,
      results: config.TAVILY_RESULTS,
    })
  })
}

export async function searchAll(
  adapters: SourceAdapter[],
  request: SearchRequest,
): Promise<Source[]> {
  const groups = await Promise.all(
    adapters.map((adapter) => adapter.search(request)),
  )
  return groups.flat()
}
