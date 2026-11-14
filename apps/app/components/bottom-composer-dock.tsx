import { ComposerPrimitive, useAuiState } from '@assistant-ui/react-native'
import { StyleSheet, Text, View } from 'react-native'
import { colors, radii, typeStyles } from '../lib/tokens'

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
          placeholderTextColor={colors.textHelper}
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
    backgroundColor: colors.background,
  },
  card: {
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radii.none,
    backgroundColor: colors.layer,
    padding: 12,
    gap: 8,
  },
  input: {
    minHeight: 48,
    maxHeight: 120,
    ...typeStyles.bodyCompact02,
    color: colors.textPrimary,
    textAlignVertical: 'top',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingTop: 4,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: radii.none,
    backgroundColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    backgroundColor: colors.borderSubtle,
  },
  arrow: {
    ...typeStyles.heading03,
    color: colors.background,
  },
  arrowDisabled: {
    color: colors.borderStrong,
  },
})
