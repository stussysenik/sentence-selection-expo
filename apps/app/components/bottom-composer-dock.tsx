import { useState } from 'react'
import { ComposerPrimitive, useAuiState } from '@assistant-ui/react-native'
import { StyleSheet, View } from 'react-native'
import { colors, layout, radii, typeStyles } from '../lib/tokens'
import { Icon } from './ui/icon'

type BottomComposerDockProps = {
  placeholder?: string
}

export function BottomComposerDock({
  placeholder = 'What do you want to know?',
}: BottomComposerDockProps) {
  const canSend = useAuiState((state) => state.composer.canSend)
  const [focused, setFocused] = useState(false)

  return (
    <ComposerPrimitive.Root style={styles.dock}>
      <View style={styles.field}>
        <ComposerPrimitive.Input
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.textPlaceholder}
          accessibilityLabel="Search query input"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          multiline
          submitMode="none"
        />
        <ComposerPrimitive.Send
          accessibilityLabel="Send search query"
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          style={({ pressed }) => [
            styles.sendButton,
            !canSend && styles.sendDisabled,
            pressed && canSend && styles.sendPressed,
          ]}
        >
          <Icon
            name="send-up"
            size={20}
            color={canSend ? colors.background : colors.borderStrong}
          />
        </ComposerPrimitive.Send>
        {focused && <View style={styles.focusRule} pointerEvents="none" />}
      </View>
    </ComposerPrimitive.Root>
  )
}

const styles = StyleSheet.create({
  dock: {
    paddingHorizontal: layout.gutter,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderColor: colors.borderSubtle,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: layout.row,
    maxHeight: 120,
    backgroundColor: colors.layer,
    borderBottomWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.none,
    paddingTop: 12,
    paddingHorizontal: 12,
    paddingBottom: 8,
    paddingLeft: 16,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    ...typeStyles.bodyCompact02,
    color: colors.textPrimary,
    textAlignVertical: 'top',
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: radii.none,
    backgroundColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { backgroundColor: colors.borderSubtle },
  sendPressed: { backgroundColor: colors.actionPressed },
  focusRule: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: colors.action,
  },
})
