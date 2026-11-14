import { StyleSheet, Text, View } from 'react-native'
import { colors, typeStyles } from '../lib/tokens'

export function HomeHero() {
  return (
    <View style={styles.hero}>
      {/* <View style={styles.markBox}>
        <Text style={styles.mark}>S/S</Text>
      </View> */}
      <Text style={styles.title}>DETERMINISTIC SELECTION</Text>
      {/* <Text style={styles.copy}>
        The model returns one sentence ID. The app renders that sentence with its
        exact source offset.
      </Text> */}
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
  },
  markBox: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.textPrimary,
  },
  mark: {
    ...typeStyles.code02,
    color: colors.textPrimary,
  },
  title: {
    ...typeStyles.heading03,
    marginTop: 24,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  copy: {
    ...typeStyles.body01,
    maxWidth: 280,
    marginTop: 8,
    color: colors.textHelper,
    textAlign: 'center',
  },
})
