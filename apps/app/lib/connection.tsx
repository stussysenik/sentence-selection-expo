import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react'
import { assign, createActor, fromPromise, setup } from 'xstate'
import { health } from './api'

export type ConnectionStatus = 'checking' | 'online' | 'offline'

type ConnectionContextValue = {
  readonly status: ConnectionStatus
  readonly failures: number
  readonly error: string | null
  readonly retry: () => void
}

type ConnectionMachineContext = {
  failures: number
  error: string | null
  lastCheckAt: number | null
}

// xstate.error carries the invoke failure; no catch-all event surface.
type ConnectionEvent =
  | { type: 'CHECK' }
  | { type: 'OFFLINE' }
  | { type: 'xstate.error'; error?: unknown }

const CONNECTION_STATUSES: readonly ConnectionStatus[] = [
  'checking',
  'online',
  'offline',
]

function connectionStatus(value: unknown): ConnectionStatus {
  return (CONNECTION_STATUSES as readonly unknown[]).includes(value)
    ? (value as ConnectionStatus)
    : 'offline'
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Health check failed.'
}

const connectionMachine = setup({
  types: {
    context: {} as ConnectionMachineContext,
    events: {} as ConnectionEvent,
  },
  actors: {
    ping: fromPromise(async () => {
      const result = await health()
      if (!result.ok) throw new Error('The API reported an unhealthy state.')
      return result
    }),
  },
  delays: {
    backoff: ({ context }) =>
      Math.round(
        Math.min(30_000, 1_000 * 2 ** Math.min(context.failures, 5)) *
          (0.5 + Math.random() * 0.5),
      ),
  },
  actions: {
    online: assign({
      failures: 0,
      error: null,
      lastCheckAt: () => Date.now(),
    }),
    offline: assign({
      failures: ({ context }) => context.failures + 1,
      error: ({ event }) =>
        errorMessage('error' in event ? event.error : undefined),
      lastCheckAt: () => Date.now(),
    }),
    markOffline: assign({
      lastCheckAt: () => Date.now(),
    }),
  },
}).createMachine({
  id: 'apiConnection',
  initial: 'checking',
  context: { failures: 0, error: null, lastCheckAt: null },
  states: {
    checking: {
      invoke: {
        src: 'ping',
        onDone: { target: 'online', actions: 'online' },
        onError: { target: 'offline', actions: 'offline' },
      },
    },
    online: {
      after: { 30_000: { target: 'checking' } },
      on: {
        CHECK: { target: 'checking' },
        OFFLINE: { target: 'offline', actions: 'markOffline' },
      },
    },
    offline: {
      after: { backoff: { target: 'checking' } },
      on: {
        CHECK: { target: 'checking' },
      },
    },
  },
})

const ConnectionContext = createContext<ConnectionContextValue | null>(null)

export function ApiConnectionProvider({ children }: PropsWithChildren) {
  const [actor] = useState(() => createActor(connectionMachine))
  const [snapshot, setSnapshot] = useState(() => actor.getSnapshot())

  useEffect(() => {
    const subscription = actor.subscribe(setSnapshot)
    actor.start()
    return () => subscription.unsubscribe()
  }, [actor])

  const retry = useCallback(() => {
    actor.send({ type: 'CHECK' })
  }, [actor])

  const value = useMemo<ConnectionContextValue>(
    () => ({
      status: connectionStatus(snapshot.value),
      failures: snapshot.context.failures,
      error: snapshot.context.error,
      retry,
    }),
    [snapshot, retry],
  )

  return (
    <ConnectionContext.Provider value={value}>
      {children}
    </ConnectionContext.Provider>
  )
}

export function useApiConnection(): ConnectionContextValue {
  const value = useContext(ConnectionContext)
  if (!value) {
    throw new Error('useApiConnection must be used within ApiConnectionProvider.')
  }
  return value
}
