import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, layout, space, typeStyles } from '../lib/tokens'
import type { NavigatorDirection } from '../lib/source-navigator'

type SourceNavigatorProps = {
  position: number
  count: number
  onStep: (direction: NavigatorDirection) => void
}

// 11A cited navigator: prev/next over CITED blocks only; hidden below two
// citations. Wraps are announced by the caller (AccessibilityInfo) — the
// strip itself only carries the position label and the buttons.
export function SourceNavigator({ position, count, onStep }: SourceNavigatorProps) {
  if (count < 2) return null

  return (
    <View style={styles.strip} accessibilityRole="toolbar">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous cited block"
        accessibilityHint="Wraps to the last cited block"
        onPress={() => onStep('prev')}
        style={({ pressed }) => [styles.control, pressed && styles.pressed]}
      >
        <Text style={styles.chevron}>‹</Text>
      </Pressable>
      <Text style={styles.position} accessibilityLiveRegion="polite">
        {`CITED ${position + 1} OF ${count}`}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next cited block"
        accessibilityHint="Wraps to the first cited block"
        onPress={() => onStep('next')}
        style={({ pressed }) => [styles.control, pressed && styles.pressed]}
      >
        <Text style={styles.chevron}>›</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: space['16'],
    minHeight: layout.row,
  },
  control: {
    minWidth: layout.control,
    minHeight: layout.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.layer },
  chevron: {
    fontSize: 24,
    lineHeight: 32,
    color: colors.textPrimary,
  },
  position: { ...typeStyles.code01, color: colors.textPrimary },
})
