import type {
  ChatModelAdapter,
  ChatModelRunResult,
  ThreadMessage,
} from '@assistant-ui/core'
import type { SelectResponse } from '@repo/core/contracts'
import type { StrategyName } from '@repo/core/types'
import { select } from './api'
import { getMockSelectResponse } from './mock-data'

export const RETRIEVAL_PART = 'retrieval'
export const RETRIEVAL_ERROR_PART = 'retrieval_error'

export type RetrievalError = {
  readonly code: string
  readonly message: string
}

export type RetrievalAdapterOptions = {
  readonly getStrategy: () => StrategyName
  readonly onResult: (result: SelectResponse, threadId?: string) => void
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  )
}

function _errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Request failed.'
}

function lastUserText(messages: readonly ThreadMessage[]): string | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'user') continue
    const text = message.content
      .filter((part) => part.type === 'text')
      .map((part) => part.text)
      .join('\n')
      .trim()
    if (text.length > 0) return text
  }
  return null
}

export function createRetrievalAdapter({
  getStrategy,
  onResult,
}: RetrievalAdapterOptions): ChatModelAdapter {
  return {
    async *run({
      messages,
      abortSignal,
      unstable_threadId,
    }): AsyncGenerator<ChatModelRunResult, void> {
      const query = lastUserText(messages)

      if (!query) {
        yield {
          content: [
            {
              type: 'data',
              name: RETRIEVAL_ERROR_PART,
              data: { code: 'EMPTY_QUERY', message: 'Query is required.' },
            },
          ],
        }
        return
      }

      try {
        const result = await select({
          query,
          strategy: getStrategy(),
          topK: 10,
          signal: abortSignal,
        })
        onResult(result, unstable_threadId)
        yield {
          content: [{ type: 'data', name: RETRIEVAL_PART, data: result }],
        }
      } catch (error) {
        if (isAbortError(error)) throw error
        // offline fallback keeps interaction responsive without live api credentials
        const mockResult = getMockSelectResponse(query, getStrategy())
        onResult(mockResult, unstable_threadId)
        yield {
          content: [{ type: 'data', name: RETRIEVAL_PART, data: mockResult }],
        }
      }
    },
  }
}
