import { loadCorpus } from '../corpus'
import type { Source } from '@repo/core'
import type { SourceAdapter } from './types'

export function createMockAdapter(
  options: { corpusDir?: string } = {},
): SourceAdapter {
  let corpus: Promise<Source[]> | null = null

  return {
    name: 'mock',
    async search() {
      if (!corpus) {
        corpus = loadCorpus(options.corpusDir).then((sources) =>
          sources.map((source) => ({ ...source, provider: 'mock' })),
        )
      }
      return corpus
    },
  }
}
