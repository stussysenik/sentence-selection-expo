import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, radii, typeStyles } from '../../lib/tokens'

type CitationChipProps = {
  citation: number
  total: number
  /** omit when the title is not at hand (e.g. step chips) — the label degrades to the ordinal alone */
  sourceTitle?: string
  active?: boolean
  onPress: () => void
}

// Inline marker only; the sentence stays the reading surface (D-chip "The chip
// must not turn the answer into a row of buttons").
export function CitationChip({
  citation,
  total,
  sourceTitle,
  active = false,
  onPress,
}: CitationChipProps) {
  const [pressed, setPressed] = useState(false)
  const borderColor = pressed ? colors.actionPressed : colors.action

  return (
    <Text
      accessibilityRole="link"
      accessibilityLabel={
        sourceTitle
          ? `Citation ${citation} of ${total}, ${sourceTitle}. Jump to reference`
          : `Citation ${citation} of ${total}. Jump to reference`
      }
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      suppressHighlighting
      style={[styles.chip, active && styles.chipActive, { borderColor }]}
    >
      {citation}
    </Text>
  )
}

const styles = StyleSheet.create({
  chip: {
    ...typeStyles.code01,
    minWidth: 20,
    minHeight: 20,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderRadius: radii.none,
    color: colors.action,
    textAlign: 'center',
    overflow: 'hidden',
  },
  chipActive: {
    backgroundColor: colors.action,
    color: colors.background,
  },
})
