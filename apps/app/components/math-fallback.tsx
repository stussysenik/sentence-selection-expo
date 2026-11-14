import { StyleSheet, Text, View } from 'react-native'
import { colors, typeStyles } from '../lib/tokens'

// Plain-TeX mono row: the failure shape on native, and the web rendering.
export function MathFallback({
  tex,
  accessibleLabel,
}: {
  tex: string
  accessibleLabel?: string
}) {
  return (
    <View style={styles.fallback}>
      <Text
        style={styles.fallbackText}
        accessibilityLabel={accessibleLabel ?? `Math: ${tex}`}
      >
        {tex}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  fallback: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
    borderLeftWidth: 2,
    borderLeftColor: colors.borderMuted,
    paddingLeft: 8,
  },
  fallbackText: {
    ...typeStyles.code02,
    color: colors.textSecondary,
  },
})
