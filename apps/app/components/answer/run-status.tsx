import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { ComposerPrimitive } from '@assistant-ui/react-native'
import { colors, layout, radii, typeStyles } from '../../lib/tokens'
import type { RunViewState } from '../../lib/run-machine'
import { retryDelay } from '../../lib/http'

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

  if (run.status === 'cancelled') {
    return (
      <View style={styles.block} accessibilityLiveRegion="polite">
        <Text style={styles.label}>Search cancelled</Text>
        {onTryAgain ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try again"
            onPress={onTryAgain}
            style={({ pressed }) => [
              styles.action,
              pressed && styles.actionPressed,
            ]}
          >
            <Text style={styles.actionLabel}>Try again</Text>
          </Pressable>
        ) : null}
      </View>
    )
  }

  if (run.status === 'retrying') {
    const wait = Math.round(retryDelay(run.attempt) / 1_000)
    return (
      <View style={styles.block} accessibilityLiveRegion="polite">
        <Text style={styles.label}>
          Retrying in {wait}s · attempt {run.attempt} of {run.maxAttempts}
        </Text>
        <ComposerPrimitive.Cancel
          accessibilityRole="button"
          accessibilityLabel="Cancel the search"
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
        >
          <Text style={styles.actionLabel}>Cancel</Text>
        </ComposerPrimitive.Cancel>
      </View>
    )
  }

  // requesting
  return (
    <View style={styles.block} accessibilityLiveRegion="polite">
      <ActivityIndicator size="small" color={colors.action} />
      <Text style={styles.label}>
        {slow ? 'Still searching' : 'Searching sources'}
      </Text>
      {slow ? (
        <ComposerPrimitive.Cancel
          accessibilityRole="button"
          accessibilityLabel="Cancel the search"
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
        >
          <Text style={styles.actionLabel}>Cancel</Text>
        </ComposerPrimitive.Cancel>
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
