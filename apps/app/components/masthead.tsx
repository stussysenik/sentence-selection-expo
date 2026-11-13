import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fonts } from '../lib/tokens'

type MastheadProps = {
  leading?: 'menu' | 'back'
}

export function Masthead({ leading = 'menu' }: MastheadProps) {
  const router = useRouter()

  return (
    <View style={styles.masthead}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={leading === 'menu' ? 'Open past threads' : 'Back'}
        hitSlop={8}
        onPress={() =>
          leading === 'menu' ? router.push('/threads') : router.back()
        }
        style={styles.leading}
      >
        {leading === 'menu' ? (
          <View style={styles.hamburger}>
            <View style={styles.line} />
            <View style={styles.line} />
            <View style={styles.line} />
          </View>
        ) : (
          <Text style={styles.back}>←</Text>
        )}
      </Pressable>

      {/* <View pointerEvents="none" style={styles.brand}>
        <Text style={styles.mark}>S/S</Text>
        <Text style={styles.name}>SENTENCE SELECTION</Text>
      </View> */}

      <View style={styles.spacer} />
    </View>
  )
}

const styles = StyleSheet.create({
  masthead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  leading: {
    width: 24,
    height: 24,
    justifyContent: 'center',
  },
  hamburger: {
    justifyContent: 'center',
    width: 16,
    gap: 4,
  },
  line: {
    height: 1.5,
    backgroundColor: colors.ink,
  },
  back: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 18,
    lineHeight: 24,
  },
  brand: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mark: {
    borderWidth: 1,
    borderColor: colors.ink,
    paddingHorizontal: 4,
    paddingVertical: 3,
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 0.8,
    lineHeight: 11,
  },
  name: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  spacer: {
    width: 24,
    height: 24,
  },
})
