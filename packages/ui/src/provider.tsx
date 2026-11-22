'use client'

import type { ReactNode } from 'react'
import { TamaguiProvider } from 'tamagui'
import { tamaguiConfig } from './tokens/tamagui.config'

export function UIProvider({
  children,
  defaultTheme = 'light',
}: {
  children: ReactNode
  defaultTheme?: 'light'
}) {
  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme={defaultTheme}>
      {children}
    </TamaguiProvider>
  )
}
