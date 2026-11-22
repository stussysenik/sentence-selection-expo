import {
  SelectRequestSchema,
  SelectResponseSchema,
  type SelectResponse,
} from '@repo/core/contracts'

export type ApiErrorKind = 'transport' | 'validation'

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export type SelectInput = {
  query: string
  signal?: AbortSignal
}

export function createApiClient(options: {
  baseUrl: string
  fetch?: typeof fetch
}) {
  const send = options.fetch ?? fetch
  const baseUrl = options.baseUrl.replace(/\/$/, '')

  return {
    async select(input: SelectInput): Promise<SelectResponse> {
      const request = SelectRequestSchema.safeParse({ query: input.query })
      if (!request.success) {
        throw new ApiError('validation', 'The query is invalid.')
      }

      let response: Response
      try {
        response = await send(`${baseUrl}/api/select`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(request.data),
          ...(input.signal ? { signal: input.signal } : {}),
        })
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') throw error
        throw new ApiError('transport', 'The API is unreachable.')
      }

      if (!response.ok) {
        throw new ApiError('transport', `The API returned ${response.status}.`)
      }

      let body: unknown
      try {
        body = await response.json()
      } catch {
        throw new ApiError('validation', 'The selection response was not JSON.')
      }

      const parsed = SelectResponseSchema.safeParse(body)
      if (!parsed.success) {
        throw new ApiError('validation', 'The selection response shape is invalid.')
      }

      return parsed.data
    },
  }
}
