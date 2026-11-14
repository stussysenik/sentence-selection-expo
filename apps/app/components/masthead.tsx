import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, typeStyles } from '../lib/tokens'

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
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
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
    backgroundColor: colors.textPrimary,
  },
  back: {
    ...typeStyles.code02,
    color: colors.textPrimary,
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
    ...typeStyles.code02,
    borderWidth: 1,
    borderColor: colors.textPrimary,
    paddingHorizontal: 4,
    paddingVertical: 3,
    color: colors.textPrimary,
  },
  name: {
    ...typeStyles.label01,
    color: colors.textPrimary,
    textTransform: 'uppercase',
  },
  spacer: {
    width: 24,
    height: 24,
  },
})
