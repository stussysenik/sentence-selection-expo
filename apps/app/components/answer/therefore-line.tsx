import { StyleSheet, Text, View } from 'react-native'
import { colors, space, typeStyles } from '../../lib/tokens'
import { MathFragment } from '../math-fragment'

type ThereforeLineProps = {
  /** raw TeX terminal value (derived[].solution); empty or whitespace → not rendered */
  value: string
}

// 03B pick: rule-separated ∴ line. D6: the ∴ glyph is decorative and hidden from
// VoiceOver; the container announces "therefore, <value>". The value announces as
// its raw TeX — truthful; no LaTeX-to-speech exists app-side.
export function ThereforeLine({ value }: ThereforeLineProps) {
  const trimmed = value.trim()
  if (!trimmed) return null
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`therefore, ${trimmed}`}
      style={styles.container}
    >
      <View style={styles.rule} />
      <View style={styles.body}>
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.glyph}
        >
          ∴
        </Text>
        <MathFragment tex={trimmed} accessibleLabel={trimmed} />
      </View>
      <View style={styles.rule} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { alignSelf: 'stretch', gap: space['4'] },
  rule: { borderTopWidth: 1, borderTopColor: colors.borderMuted },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['8'],
    paddingVertical: space['4'],
  },
  glyph: { ...typeStyles.body02, color: colors.textPrimary },
})
