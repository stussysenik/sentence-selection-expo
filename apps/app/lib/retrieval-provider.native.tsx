import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import {
  AssistantRuntimeProvider,
  useLocalRuntime,
} from '@assistant-ui/react-native'
import type { SelectResponse } from '@repo/core/contracts'
import type { StrategyName } from '@repo/core/types'
import { createRetrievalAdapter } from './adapter'
import { INITIAL_MESSAGES, SAMPLE_SELECT_RESPONSE } from './mock-data'
import { RetrievalContextProvider } from './retrieval-context'

const INITIAL_STRATEGY: StrategyName = 'lexical_floor'

export function RetrievalProvider({ children }: PropsWithChildren) {
  const [result, setResult] = useState<SelectResponse | null>(SAMPLE_SELECT_RESPONSE)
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
        onResult: setResult,
      }),
    [],
  )

  const runtime = useLocalRuntime(adapter, {
    initialMessages: INITIAL_MESSAGES,
  })
  const value = useMemo(
    () => ({ result, strategy, setStrategy }),
    [result, strategy, setStrategy],
  )

  return (
    <RetrievalContextProvider value={value}>
      <AssistantRuntimeProvider runtime={runtime}>
        {children}
      </AssistantRuntimeProvider>
    </RetrievalContextProvider>
  )
}
