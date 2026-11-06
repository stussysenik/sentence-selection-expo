import type { Source } from '@repo/core'

export type SearchRequest = {
  requestId: string
  prompt: string
  signal?: AbortSignal
}

export type SourceAdapter = {
  name: string
  search(request: SearchRequest): Promise<Source[]>
}

export class SourceProviderError extends Error {
  readonly provider: string
  readonly status: number
  readonly detail: string

  constructor(provider: string, message: string, status = 0, detail = '') {
    super(message)
    this.name = 'SourceProviderError'
    this.provider = provider
    this.status = status
    this.detail = detail
  }
}
