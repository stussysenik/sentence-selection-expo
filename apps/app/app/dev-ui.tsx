import { Panel, TARGET_MIN, UIProvider, carbonTokens } from '@repo/ui'
import { ScrollView, Text, View } from 'react-native'

// Isolated native proof for @repo/ui. No existing screen imports this file.
export default function DevUiScreen() {
  return (
    <UIProvider>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        <Text>Shared UI · native proof</Text>
        <Panel>
          <View>
            <Text>Target floor {TARGET_MIN}</Text>
            <Text>Action {carbonTokens.colors.action}</Text>
          </View>
        </Panel>
      </ScrollView>
    </UIProvider>
  )
}
