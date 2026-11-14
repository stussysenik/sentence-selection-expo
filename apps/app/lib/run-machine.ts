import { assign, setup } from 'xstate'
import { RETRY_POLICY } from './http'

export type RunStatus =
  | 'idle'
  | 'requesting'
  | 'retrying'
  | 'succeeded'
  | 'failed'
  | 'cancelled'

export type RunContext = {
  readonly requestId: string | null
  readonly attempt: number
  readonly maxAttempts: number
  readonly error: string | null
  readonly retryWaitMs: number | null
}

export type RunEvent =
  | { type: 'START'; requestId: string }
  | { type: 'ATTEMPT'; attempt: number; maxAttempts: number }
  | { type: 'RETRY'; attempt: number; maxAttempts: number; waitMs: number }
  | { type: 'SUCCEED' }
  | { type: 'FAIL'; error: string }
  | { type: 'CANCEL' }

export type RunViewState = RunContext & { readonly status: RunStatus }

export const initialRunView: RunViewState = {
  status: 'idle',
  requestId: null,
  attempt: 0,
  maxAttempts: RETRY_POLICY.maxAttempts,
  error: null,
  retryWaitMs: null,
}

export const runMachine = setup({
  types: {
    context: {} as RunContext,
    events: {} as RunEvent,
  },
  actions: {
    // One policy: RETRY_POLICY in http.ts owns the attempt count.
    begin: assign({
      requestId: ({ event }) => (event.type === 'START' ? event.requestId : null),
      attempt: 0,
      maxAttempts: RETRY_POLICY.maxAttempts,
      error: null,
      retryWaitMs: null,
    }),
    attempt: assign({
      attempt: ({ event }) => (event.type === 'ATTEMPT' ? event.attempt : 0),
      maxAttempts: ({ event }) =>
        event.type === 'ATTEMPT' ? event.maxAttempts : RETRY_POLICY.maxAttempts,
      error: null,
      retryWaitMs: null,
    }),
    retry: assign({
      attempt: ({ event }) => (event.type === 'RETRY' ? event.attempt : 0),
      maxAttempts: ({ event }) =>
        event.type === 'RETRY' ? event.maxAttempts : RETRY_POLICY.maxAttempts,
      retryWaitMs: ({ event }) => (event.type === 'RETRY' ? event.waitMs : null),
    }),
    fail: assign({
      error: ({ event }) => (event.type === 'FAIL' ? event.error : 'Unknown'),
    }),
    clearError: assign({ error: null }),
  },
}).createMachine({
  id: 'retrievalRun',
  initial: 'idle',
  context: {
    requestId: null,
    attempt: 0,
    maxAttempts: RETRY_POLICY.maxAttempts,
    error: null,
    retryWaitMs: null,
  },
  states: {
    // Per-state maps only; unlisted events are ignored (XState default).
    idle: {
      on: {
        START: { target: 'requesting', actions: 'begin' },
        CANCEL: { target: 'cancelled', actions: 'clearError' },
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
        // A SUCCEED without an intervening ATTEMPT is still success.
        SUCCEED: { target: 'succeeded', actions: 'clearError' },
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

const RUN_STATUSES: readonly RunStatus[] = [
  'idle',
  'requesting',
  'retrying',
  'succeeded',
  'failed',
  'cancelled',
]

export function runView(status: string, context: RunContext): RunViewState {
  if ((RUN_STATUSES as readonly string[]).includes(status)) {
    return {
      status: status as RunStatus,
      requestId: context.requestId,
      attempt: context.attempt,
      maxAttempts: context.maxAttempts,
      error: context.error,
      retryWaitMs: context.retryWaitMs,
    }
  }
  return {
    status: 'failed',
    requestId: context.requestId,
    attempt: context.attempt,
    maxAttempts: context.maxAttempts,
    error: 'RUNTIME_STATE',
    retryWaitMs: null,
  }
}
