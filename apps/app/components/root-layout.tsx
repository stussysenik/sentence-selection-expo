import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useFonts } from 'expo-font'
import {
  IBMPlexSans_400Regular,
  IBMPlexSans_400Regular_Italic,
  IBMPlexSans_600SemiBold,
} from '@expo-google-fonts/ibm-plex-sans'
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { RetrievalProvider } from '../lib/retrieval-provider'
import { ToastProvider } from './ui/toast'
import { colors } from '../lib/tokens'

export function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    IBMPlexSans_400Regular,
    IBMPlexSans_400Regular_Italic,
    IBMPlexSans_600SemiBold,
    IBMPlexMono_400Regular,
  })
  const [fontsSettled, setFontsSettled] = useState(false)

  useEffect(() => {
    if (!fontsLoaded && !fontError) return
    if (fontError)
      console.error('[fonts] failed to load; system face kept', fontError)
    setFontsSettled(true)
  }, [fontsLoaded, fontError])

  if (!fontsSettled) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />
  }

  return (
    <SafeAreaProvider>
      <RetrievalProvider>
        <ToastProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          />
        </ToastProvider>
      </RetrievalProvider>
    </SafeAreaProvider>
  )
}
