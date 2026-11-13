import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('./api', () => ({
  select: vi.fn(),
}))

import type { ThreadMessage } from '@assistant-ui/core'
import { createRetrievalAdapter, RETRIEVAL_ERROR_PART } from './adapter'
import { select } from './api'
import { HttpError } from './http'
import type { RunViewState } from './run-machine'

const selectMock = vi.mocked(select)

function userMessage(id: string, text: string): ThreadMessage {
  return {
    id,
    role: 'user',
    content: [{ type: 'text', text }],
    createdAt: new Date(),
  } as unknown as ThreadMessage
}

async function drain<T>(
  generator: AsyncGenerator<T, void>,
): Promise<{ parts: T[]; error: unknown }> {
  const parts: T[] = []
  let error: unknown
  try {
    for await (const part of generator) parts.push(part)
  } catch (cause) {
    error = cause
  }
  return { parts, error }
}

beforeEach(() => {
  selectMock.mockReset()
})

describe('createRetrievalAdapter', () => {
  test('user cancel aborts the in-flight request and ends the run cancelled', async () => {
    const controller = new AbortController()
    selectMock.mockImplementation(
      () =>
        new Promise<never>((_resolve, reject) => {
          controller.signal.addEventListener('abort', () => {
            const error = new Error('The operation was aborted.')
            error.name = 'AbortError'
            reject(error)
          })
        }),
    )

    const states: RunViewState[] = []
    const adapter = createRetrievalAdapter({
      getStrategy: () => 'lexical_floor',
      onResult: vi.fn(),
      onRunState: (state) => states.push(state),
    })

    const run = adapter.run({
      messages: [userMessage('u1', 'Who won?')],
      abortSignal: controller.signal,
      unstable_threadId: 't1',
      runConfig: {},
      context: {},
      unstable_getMessage: () => userMessage('u1', 'Who won?'),
    }) as AsyncGenerator<{ content: ReadonlyArray<{ type: string }> }, void>
    const drained = drain(run)
    await new Promise((resolve) => setTimeout(resolve, 10))
    controller.abort()

    const { error } = await drained
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).name).toBe('AbortError')
    expect(states.map((state) => state.status)).toContain('requesting')
    expect(states.at(-1)?.status).toBe('cancelled')
  })

  test('a transport failure surfaces a truthful error without leaking the API URL', async () => {
    selectMock.mockRejectedValue(
      new HttpError(
        'Network request failed at http://internal.local:8787: connection refused',
        { code: 'network' },
      ),
    )

    const states: RunViewState[] = []
    const adapter = createRetrievalAdapter({
      getStrategy: () => 'lexical_floor',
      onResult: vi.fn(),
      onRunState: (state) => states.push(state),
    })

    const run = adapter.run({
      messages: [userMessage('u1', 'Who won?')],
      abortSignal: new AbortController().signal,
      unstable_threadId: 't1',
      runConfig: {},
      context: {},
      unstable_getMessage: () => userMessage('u1', 'Who won?'),
    }) as AsyncGenerator<
      { content: ReadonlyArray<{ type: string; name?: string; data?: unknown }> },
      void
    >
    const { parts } = await drain(run)

    const errorPart = parts[0]?.content.find(
      (part) => part.type === 'data' && part.name === RETRIEVAL_ERROR_PART,
    )
    expect(errorPart).toBeDefined()
    const data = errorPart?.data as { code: string; message: string }
    expect(data.code).toBe('NETWORK')
    expect(data.message).not.toContain('internal.local')
    expect(states.at(-1)?.status).toBe('failed')
  })
})
