import { Pressable, StyleSheet, Text, View } from 'react-native'
import { STRATEGY_OPTIONS } from '../lib/strategy-options'
import { useRetrieval } from '../lib/retrieval-context'
import { colors, space, typeStyles } from '../lib/tokens'

export function StrategyControl() {
  const { strategy, setStrategy } = useRetrieval()

  return (
    <View style={styles.root}>
      <Text style={styles.label}>STRATEGY</Text>
      {STRATEGY_OPTIONS.map((option) => {
        const active = strategy === option.value
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => setStrategy(option.value)}
            style={[styles.option, active && styles.optionActive]}
          >
            <Text style={[styles.optionText, active && styles.optionTextActive]}>
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: space['4'] },
  label: {
    ...typeStyles.label01,
    marginRight: 4,
    color: colors.textHelper,
    textTransform: 'uppercase',
  },
  option: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 8,
  },
  optionActive: {
    borderColor: colors.action,
    backgroundColor: colors.action,
  },
  optionText: {
    ...typeStyles.label01,
    color: colors.textPrimary,
    textTransform: 'uppercase',
  },
  optionTextActive: { color: colors.background },
})
