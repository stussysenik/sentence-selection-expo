import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { ComposerPrimitive } from '@assistant-ui/react-native'
import { colors, layout, radii, typeStyles } from '../../lib/tokens'
import type { RunViewState } from '../../lib/run-machine'
import { runStatusView } from '../../lib/run-status-view'

type RunStatusProps = {
  run: RunViewState
  onTryAgain?: () => void
}

// The live run rendered where the answer will land; reserves a 64pt block so
// the composer never jumps when the answer arrives.
export function RunStatus({ run, onTryAgain }: RunStatusProps) {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    if (run.status !== 'requesting') {
      setSlow(false)
      return
    }
    const timer = setTimeout(() => setSlow(true), 8_000)
    return () => clearTimeout(timer)
  }, [run.status])

  const view = runStatusView(run, slow)
  if (!view) return null

  return (
    <View style={styles.block} accessibilityLiveRegion="polite">
      {view.showSpinner ? (
        <ActivityIndicator size="small" color={colors.action} />
      ) : null}
      <Text style={styles.label}>{view.label}</Text>
      {view.showCancel ? (
        <ComposerPrimitive.Cancel
          accessibilityRole="button"
          accessibilityLabel="Cancel the search"
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
        >
          <Text style={styles.actionLabel}>Cancel</Text>
        </ComposerPrimitive.Cancel>
      ) : null}
      {view.showTryAgain && onTryAgain ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          onPress={onTryAgain}
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
        >
          <Text style={styles.actionLabel}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  block: {
    minHeight: layout.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  label: { ...typeStyles.label01, color: colors.textSecondary },
  action: {
    minHeight: layout.control,
    justifyContent: 'center',
    borderRadius: radii.none,
    backgroundColor: colors.action,
    paddingHorizontal: 24,
  },
  actionPressed: { backgroundColor: colors.actionPressed },
  actionLabel: { ...typeStyles.heading01, color: colors.background },
})
