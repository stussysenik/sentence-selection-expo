import { Pressable, StyleSheet, Text, View } from 'react-native'
import { STRATEGY_OPTIONS } from '../lib/strategy-options'
import { useRetrieval } from '../lib/retrieval-context'
import { colors, fonts } from '../lib/tokens'

export function StrategyControl() {
  const { strategy, setStrategy } = useRetrieval()

  return (
    <View flex="row" items="center" gap="1">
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
  label: {
    marginRight: 4,
    color: colors.muted,
    fontFamily: fonts.sans,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  option: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 8,
  },
  optionActive: {
    borderColor: colors.ink,
    backgroundColor: colors.ink,
  },
  optionText: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  optionTextActive: { color: colors.paper },
})
