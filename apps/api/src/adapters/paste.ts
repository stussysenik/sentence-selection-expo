import { loadCorpus } from '../corpus'
import type { Source } from '@repo/core'
import type { SourceAdapter } from './types'

export function createPasteAdapter(dir: string): SourceAdapter {
  let corpus: Promise<Source[]> | null = null

  return {
    name: 'paste',
    async search() {
      if (!corpus) {
        corpus = loadCorpus(dir).then((sources) =>
          sources.map((source) => ({ ...source, provider: 'paste' })),
        )
      }
      return corpus
    },
  }
}
