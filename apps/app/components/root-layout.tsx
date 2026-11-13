import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { RetrievalProvider } from '../lib/retrieval-provider'
import { ToastProvider } from './ui/toast'
import { colors } from '../lib/tokens'

export function RootLayout() {
  return (
    <SafeAreaProvider>
      <RetrievalProvider>
        <ToastProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.paper },
            }}
          />
        </ToastProvider>
      </RetrievalProvider>
    </SafeAreaProvider>
  )
}
