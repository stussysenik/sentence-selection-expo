import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import {
  AssistantRuntimeProvider,
  useAui,
  useAuiState,
  useLocalRuntime,
  useRemoteThreadListRuntime,
  type ChatModelAdapter,
} from '@assistant-ui/react-native'
import type { SelectResponse } from '@repo/core/contracts'
import type { StrategyName } from '@repo/core/types'
import { createRetrievalAdapter } from './adapter'
import { createApiHistoryAdapter } from './history-adapter'
import { RetrievalContextProvider, useRetrieval } from './retrieval-context'
import { ApiThreadListAdapter } from './thread-list-adapter'

const INITIAL_STRATEGY: StrategyName = 'lexical_floor'

const ChatModelAdapterContext = createContext<ChatModelAdapter | null>(null)

function useSessionThreadRuntime() {
  const adapter = useContext(ChatModelAdapterContext)
  if (!adapter) {
    throw new Error('Retrieval adapter is unavailable.')
  }
  return useLocalRuntime(adapter)
}

export function RetrievalProvider({ children }: PropsWithChildren) {
  const [result, setResult] = useState<SelectResponse | null>(null)
  const resultThreadIdRef = useRef<string | undefined>(undefined)
  const [strategy, setStrategyState] = useState<StrategyName>(INITIAL_STRATEGY)
  const strategyRef = useRef<StrategyName>(INITIAL_STRATEGY)

  const setStrategy = useCallback((next: StrategyName) => {
    strategyRef.current = next
    setStrategyState(next)
  }, [])

  const adapter = useMemo(
    () =>
      createRetrievalAdapter({
        getStrategy: () => strategyRef.current,
        onResult: (next, threadId) => {
          resultThreadIdRef.current = threadId
          setResult(next)
        },
      }),
    [],
  )

  const threadListAdapter = useMemo(
    () =>
      Object.assign(new ApiThreadListAdapter(), {
        unstable_useAdapters: useThreadAdapters,
      }),
    [],
  )
  const runtime = useRemoteThreadListRuntime({
    runtimeHook: useSessionThreadRuntime,
    adapter: threadListAdapter,
  })

  const value = useMemo(
    () => ({ result, strategy, setStrategy }),
    [result, strategy, setStrategy],
  )

  return (
    <ChatModelAdapterContext.Provider value={adapter}>
      <AssistantRuntimeProvider runtime={runtime}>
        <RetrievalContextProvider value={value}>
          <RetrievalMetaBridge resultThreadIdRef={resultThreadIdRef} />
          {children}
        </RetrievalContextProvider>
      </AssistantRuntimeProvider>
    </ChatModelAdapterContext.Provider>
  )
}

function useThreadAdapters() {
  const remoteId = useAuiState((state) => state.threadListItem?.remoteId)
  return useMemo(
    () => (remoteId ? { history: createApiHistoryAdapter(remoteId) } : undefined),
    [remoteId],
  )
}

function RetrievalMetaBridge({
  resultThreadIdRef,
}: {
  resultThreadIdRef: { current: string | undefined }
}) {
  const aui = useAui()
  const { result } = useRetrieval()
  const threadItems = useAuiState((state) => state.threads.threadItems)
  const lastRequestRef = useRef<string | null>(null)

  useEffect(() => {
    if (!result) return
    if (lastRequestRef.current === result.requestId) return
    const resultThreadId = resultThreadIdRef.current
    const owner = threadItems.find(
      (item) => item.id === resultThreadId || item.remoteId === resultThreadId,
    )
    if (!owner) return
    lastRequestRef.current = result.requestId
    aui.threads.item({ id: owner.id }).updateCustom({
      query: result.query,
      selected: result.meta.selected,
      sources: result.sources.length,
    })
  }, [aui, result, resultThreadIdRef, threadItems])

  return null
}
