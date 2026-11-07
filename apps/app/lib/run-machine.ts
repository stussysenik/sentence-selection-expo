import { assign, setup } from 'xstate'

export type RunStatus =
  'idle' | 'requesting' | 'retrying' | 'succeeded' | 'failed' | 'cancelled'

export type RunContext = {
  readonly requestId: string | null
  readonly attempt: number
  readonly maxAttempts: number
  readonly delayMs: number
  readonly error: string | null
}

export type RunEvent =
  | { type: 'START'; requestId: string }
  | { type: 'ATTEMPT'; attempt: number; maxAttempts: number }
  | {
      type: 'RETRY'
      attempt: number
      maxAttempts: number
      delayMs: number
    }
  | { type: 'SUCCEED' }
  | { type: 'FAIL'; error: string }
  | { type: 'CANCEL' }

export type RunViewState = RunContext & { readonly status: RunStatus }

export const initialRunView: RunViewState = {
  status: 'idle',
  requestId: null,
  attempt: 0,
  maxAttempts: 3,
  delayMs: 0,
  error: null,
}

export const runMachine = setup({
  types: {
    context: {} as RunContext,
    events: {} as RunEvent,
  },
  actions: {
    begin: assign({
      requestId: ({ event }) => (event.type === 'START' ? event.requestId : null),
      attempt: 0,
      maxAttempts: 3,
      delayMs: 0,
      error: null,
    }),
    attempt: assign({
      attempt: ({ event }) => (event.type === 'ATTEMPT' ? event.attempt : 0),
      maxAttempts: ({ event }) =>
        event.type === 'ATTEMPT' ? event.maxAttempts : 3,
      delayMs: 0,
      error: null,
    }),
    retry: assign({
      attempt: ({ event }) => (event.type === 'RETRY' ? event.attempt : 0),
      maxAttempts: ({ event }) => (event.type === 'RETRY' ? event.maxAttempts : 3),
      delayMs: ({ event }) => (event.type === 'RETRY' ? event.delayMs : 0),
    }),
    fail: assign({
      error: ({ event }) => (event.type === 'FAIL' ? event.error : 'Unknown'),
      delayMs: 0,
    }),
    clearError: assign({ error: null, delayMs: 0 }),
  },
}).createMachine({
  id: 'retrievalRun',
  initial: 'idle',
  context: {
    requestId: null,
    attempt: 0,
    maxAttempts: 3,
    delayMs: 0,
    error: null,
  },
  states: {
    idle: {
      on: {
        START: { target: 'requesting', actions: 'begin' },
      },
    },
    requesting: {
      on: {
        ATTEMPT: { actions: 'attempt' },
        RETRY: { target: 'retrying', actions: 'retry' },
        SUCCEED: { target: 'succeeded', actions: 'clearError' },
        FAIL: { target: 'failed', actions: 'fail' },
        CANCEL: { target: 'cancelled', actions: 'clearError' },
      },
    },
    retrying: {
      on: {
        ATTEMPT: { target: 'requesting', actions: 'attempt' },
        FAIL: { target: 'failed', actions: 'fail' },
        CANCEL: { target: 'cancelled', actions: 'clearError' },
      },
    },
    succeeded: {
      on: {
        START: { target: 'requesting', actions: 'begin' },
      },
    },
    failed: {
      on: {
        START: { target: 'requesting', actions: 'begin' },
        CANCEL: { target: 'cancelled', actions: 'clearError' },
      },
    },
    cancelled: {
      on: {
        START: { target: 'requesting', actions: 'begin' },
      },
    },
  },
})

export function runView(status: string, context: RunContext): RunViewState {
  return {
    status: status as RunStatus,
    requestId: context.requestId,
    attempt: context.attempt,
    maxAttempts: context.maxAttempts,
    delayMs: context.delayMs,
    error: context.error,
  }
}
