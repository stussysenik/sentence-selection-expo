import { StyleSheet, Text, View } from 'react-native'
import { colors, fonts } from '../lib/tokens'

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
    borderColor: colors.ink,
  },
  mark: {
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 14,
    letterSpacing: 0.8,
  },
  title: {
    marginTop: 20,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 18,
    fontWeight: '500',
    letterSpacing: 1.5,
    lineHeight: 24,
    textAlign: 'center',
  },
  copy: {
    maxWidth: 280,
    marginTop: 8,
    color: colors.muted,
    fontFamily: fonts.sans,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
})
