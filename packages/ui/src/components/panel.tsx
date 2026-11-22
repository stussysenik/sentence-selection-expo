import type { ReactNode } from 'react'
import { YStack } from 'tamagui'

export function Panel({ children }: { children: ReactNode }) {
  return (
    <YStack
      padding="$4"
      backgroundColor="$background"
      borderWidth={1}
      borderColor="$borderColor"
    >
      {children}
    </YStack>
  )
}
