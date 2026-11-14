import { describe, expect, test } from 'vitest'
import type { Source } from '@repo/core'
import { searchAll } from './index'
import { SourceProviderError } from './types'
import type { SourceAdapter } from './types'

const sky: Source = {
  id: 'sky',
  url: 'https://example.com/sky',
  title: 'Why the sky is blue',
  text: 'The sky is blue because of Rayleigh scattering of sunlight.',
}

const request = { requestId: 'req-adapters', prompt: 'why is the sky blue' }

const okAdapter: SourceAdapter = {
  name: 'tavily',
  search: async () => [sky],
}
const deadAdapter: SourceAdapter = {
  name: 'exa',
  search: async () => {
    throw new SourceProviderError('exa', 'exa 503', 503, 'upstream')
  },
}

describe('per-adapter fault isolation', () => {
  test('one failing provider contributes zero sources; the surviving provider is used', async () => {
    const result = await searchAll([deadAdapter, okAdapter], request)

    expect(result.sources).toEqual([sky])
    expect(result.adapters).toEqual([
      { name: 'exa', ok: false, sources: 0, failed: 1 },
      { name: 'tavily', ok: true, sources: 1, failed: 0 },
    ])
  })

  test('total provider failure yields zero sources and ok:false for each provider, without throwing', async () => {
    const result = await searchAll(
      [deadAdapter, { ...deadAdapter, name: 'paste' }],
      request,
    )

    expect(result.sources).toEqual([])
    expect(result.adapters).toEqual([
      { name: 'exa', ok: false, sources: 0, failed: 1 },
      { name: 'paste', ok: false, sources: 0, failed: 1 },
    ])
  })
})
