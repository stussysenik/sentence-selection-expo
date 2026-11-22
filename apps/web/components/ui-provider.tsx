'use client'

import { UIProvider as SharedUIProvider } from '@repo/ui/provider'
import type { ReactNode } from 'react'

export function UIProvider({ children }: { children: ReactNode }) {
  return <SharedUIProvider>{children}</SharedUIProvider>
}
