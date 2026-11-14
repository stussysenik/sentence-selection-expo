import { StyleSheet, Text, View } from 'react-native'
import { colors, radii, typeStyles } from '../lib/tokens'

export function HomeHero() {
  return (
    <View style={styles.hero}>
      <View style={styles.markBox}>
        <Text style={styles.mark}>S/S</Text>
      </View>
      <Text style={styles.title}>DETERMINISTIC SELECTION</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 24,
  },
  markBox: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.textPrimary,
    borderRadius: radii.none,
  },
  mark: {
    ...typeStyles.code02,
    color: colors.textPrimary,
  },
  title: {
    ...typeStyles.heading03,
    color: colors.textPrimary,
    textAlign: 'center',
  },
})
