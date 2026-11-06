import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { RetrievalProvider } from '../lib/retrieval-provider'
import { colors } from '../lib/tokens'

export function RootLayout() {
  return (
    <SafeAreaProvider>
      <RetrievalProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.paper },
          }}
        />
      </RetrievalProvider>
    </SafeAreaProvider>
  )
}
