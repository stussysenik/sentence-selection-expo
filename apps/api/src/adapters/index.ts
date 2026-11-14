import type { AdapterReport, Source } from '@repo/core'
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

// One provider's failure must not reject the run; the report keeps who failed.
export async function searchAll(
  adapters: SourceAdapter[],
  request: SearchRequest,
): Promise<{ sources: Source[]; adapters: AdapterReport[] }> {
  const settled = await Promise.allSettled(
    adapters.map((adapter) => adapter.search(request)),
  )
  const reports: AdapterReport[] = adapters.map((adapter, index) => {
    const result = settled[index]
    if (result?.status === 'fulfilled') {
      return {
        name: adapter.name,
        ok: true,
        sources: result.value.length,
        failed: 0,
      }
    }
    return { name: adapter.name, ok: false, sources: 0, failed: 1 }
  })
  return {
    sources: settled.flatMap((result) =>
      result.status === 'fulfilled' ? result.value : [],
    ),
    adapters: reports,
  }
}
