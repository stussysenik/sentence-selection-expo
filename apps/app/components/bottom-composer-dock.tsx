import { ComposerPrimitive, useAuiState } from '@assistant-ui/react-native'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fonts } from '../lib/tokens'

type BottomComposerDockProps = {
  placeholder?: string
}

export function BottomComposerDock({
  placeholder = 'What do you want to know?',
}: BottomComposerDockProps) {
  const canSend = useAuiState((state) => state.composer.canSend)

  return (
    <ComposerPrimitive.Root style={styles.dock}>
      <View style={styles.card}>
        <ComposerPrimitive.Input
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          accessibilityLabel="Search query input"
          multiline
          submitMode="none"
        />
        <View style={styles.footer}>
          <ComposerPrimitive.Send
            accessibilityLabel="Send search query"
            accessibilityRole="button"
            style={[styles.sendButton, !canSend && styles.sendDisabled]}
          >
            <Text style={[styles.arrow, !canSend && styles.arrowDisabled]}>↑</Text>
          </ComposerPrimitive.Send>
        </View>
      </View>
    </ComposerPrimitive.Root>
  )
}

const styles = StyleSheet.create({
  dock: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: colors.paper,
  },
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.wash,
    padding: 12,
    gap: 8,
  },
  input: {
    minHeight: 48,
    maxHeight: 120,
    color: colors.ink,
    fontSize: 16,
    fontFamily: fonts.sans,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingTop: 4,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    backgroundColor: colors.line,
  },
  arrow: {
    color: colors.paper,
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22,
  },
  arrowDisabled: {
    color: colors.muted,
  },
})
