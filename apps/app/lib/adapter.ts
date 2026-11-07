import { createActor } from 'xstate'
import type {
  ChatModelAdapter,
  ChatModelRunResult,
  ThreadMessage,
} from '@assistant-ui/core'
import type { SelectResponse } from '@repo/core/contracts'
import type { StrategyName } from '@repo/core/types'
import { select } from './api'
import { isAbortError, newRequestId } from './http'
import { runMachine, runView, type RunViewState } from './run-machine'

export const RETRIEVAL_PART = 'retrieval'
export const RETRIEVAL_ERROR_PART = 'retrieval_error'

export type RetrievalError = {
  readonly code: string
  readonly message: string
}

export type RetrievalAdapterOptions = {
  readonly getStrategy: () => StrategyName
  readonly onResult: (result: SelectResponse, threadId?: string) => void
  readonly onRunState?: (state: RunViewState) => void
}

function errorMessage(error: unknown): string {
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
  onRunState,
}: RetrievalAdapterOptions): ChatModelAdapter {
  return {
    async *run({
      messages,
      abortSignal,
      unstable_threadId,
    }): AsyncGenerator<ChatModelRunResult, void> {
      const requestId = newRequestId()
      const actor = createActor(runMachine)
      const publish = () => {
        const snapshot = actor.getSnapshot()
        onRunState?.(runView(String(snapshot.value), snapshot.context))
      }
      const subscription = actor.subscribe(publish)
      actor.start()
      actor.send({ type: 'START', requestId })

      try {
        const query = lastUserText(messages)
        if (!query) {
          actor.send({ type: 'FAIL', error: 'Query is required.' })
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

        const result = await select({
          query,
          strategy: getStrategy(),
          topK: 10,
          threadId: unstable_threadId,
          requestId,
          signal: abortSignal,
          onAttempt: (attempt, maxAttempts) =>
            actor.send({ type: 'ATTEMPT', attempt, maxAttempts }),
          onRetry: ({ attempt, maxAttempts, delayMs }) =>
            actor.send({ type: 'RETRY', attempt, maxAttempts, delayMs }),
        })
        actor.send({ type: 'SUCCEED' })
        onResult(result, unstable_threadId)
        yield {
          content: [{ type: 'data', name: RETRIEVAL_PART, data: result }],
        }
      } catch (error) {
        if (isAbortError(error)) {
          actor.send({ type: 'CANCEL' })
          throw error
        }
        const message = errorMessage(error)
        actor.send({ type: 'FAIL', error: message })
        yield {
          content: [
            {
              type: 'data',
              name: RETRIEVAL_ERROR_PART,
              data: { code: 'REQUEST_FAILED', message },
            },
          ],
        }
      } finally {
        subscription.unsubscribe()
        actor.stop()
      }
    },
  }
}
