import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, layout } from '../lib/tokens'
import { Icon } from './ui/icon'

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
        onPress={() =>
          leading === 'menu' ? router.push('/threads') : router.back()
        }
        style={({ pressed }) => [styles.leading, pressed && styles.pressed]}
      >
        <Icon
          name={leading === 'menu' ? 'menu' : 'back'}
          size={20}
          color={colors.textPrimary}
        />
      </Pressable>

      <View style={styles.spacer} />
    </View>
  )
}

const styles = StyleSheet.create({
  masthead: {
    height: layout.masthead,
    paddingHorizontal: layout.gutter,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.background,
  },
  leading: {
    width: layout.control,
    height: layout.control,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 0,
  },
  pressed: { backgroundColor: colors.layer },
  spacer: { width: layout.control, height: layout.control },
})
