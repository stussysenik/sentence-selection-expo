import type { Source } from '@repo/core'
import type { SourceAdapter } from './types'

export function createStaticAdapter(
  name: string,
  sources: Source[],
): SourceAdapter {
  return {
    name,
    async search() {
      return sources
    },
  }
}
