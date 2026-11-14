import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, layout, radii, typeStyles } from '../../lib/tokens'
import { Icon } from '../ui/icon'

type AnswerErrorProps = {
  code: string
  message: string
  onRetry: () => void
}

// Inline failure in the assistant slot: Red 60 rule, honest code, one action.
// The raw API URL never renders here (adapter strips it before it reaches us).
export function AnswerError({ code, message, onRetry }: AnswerErrorProps) {
  return (
    <View style={styles.block} accessibilityRole="alert">
      <View style={styles.titleRow}>
        <Icon name="error" size={16} color={colors.error} />
        <Text style={styles.title}>Search didn&apos;t finish</Text>
      </View>
      <Text style={styles.message}>{message}</Text>
      <Text style={styles.code}>{code}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retry the request"
        onPress={onRetry}
        style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
      >
        <Text style={styles.retryLabel}>Retry</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  block: {
    gap: layout.inner,
    borderLeftWidth: 3,
    borderLeftColor: colors.error,
    paddingVertical: layout.inner,
    paddingLeft: 16,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: layout.inner },
  title: { ...typeStyles.heading01, color: colors.textPrimary },
  message: { ...typeStyles.bodyCompact01, color: colors.textSecondary },
  code: { ...typeStyles.code01, color: colors.textHelper },
  retry: {
    alignSelf: 'flex-start',
    minHeight: layout.control,
    justifyContent: 'center',
    borderRadius: radii.none,
    backgroundColor: colors.action,
    paddingHorizontal: 24,
  },
  retryPressed: { backgroundColor: colors.actionPressed },
  retryLabel: {
    ...typeStyles.heading01,
    color: colors.background,
  },
})
