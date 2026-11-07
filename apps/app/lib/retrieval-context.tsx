import { createContext, useContext, type PropsWithChildren } from 'react'
import type { SelectResponse } from '@repo/core/contracts'
import type { StrategyName } from '@repo/core/types'
import type { RunViewState } from './run-machine'

export type RetrievalValue = {
  readonly result: SelectResponse | null
  readonly strategy: StrategyName
  readonly setStrategy: (strategy: StrategyName) => void
  readonly run: RunViewState
}

const RetrievalContext = createContext<RetrievalValue | null>(null)

export function RetrievalContextProvider({
  value,
  children,
}: PropsWithChildren<{ value: RetrievalValue }>) {
  return (
    <RetrievalContext.Provider value={value}>{children}</RetrievalContext.Provider>
  )
}

export function useRetrieval(): RetrievalValue {
  const value = useContext(RetrievalContext)
  if (!value) throw new Error('useRetrieval must be used within RetrievalProvider.')
  return value
}
