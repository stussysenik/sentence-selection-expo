import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import type { SelectResponse } from '@repo/core/contracts'
import { formatHost } from '../../lib/format'
import { colors, layout, radii, space, typeStyles } from '../../lib/tokens'

type NotFoundProps = {
  response: SelectResponse
  /** reload the query — same affordance as the retrieval_error state */
  onRetry: () => void
}

// 07A pick A (closest, unselected): the honest zero-evidence state. The spec
// fixes the header sentence, caps the list at 3, keeps rows inert (opening a
// source attaches nothing to this answer) and requires a retry affordance.
// Never a synthesized answer sentence.
export function NotFound({ response, onRetry }: NotFoundProps) {
  const router = useRouter()
  const closest = response.sources.slice(0, 3)

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.header}>
        Nothing in your sources answers this.
      </Text>

      {closest.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>Closest, unselected</Text>
            <Text style={styles.sectionMeta}>{closest.length}</Text>
          </View>
          {closest.map((source) => (
            <Pressable
              key={source.id}
              accessibilityRole="link"
              accessibilityLabel={`${source.title}, unselected, not cited. Opens source`}
              accessibilityHint="Opens the source; attaches nothing to this answer"
              onPress={() =>
                router.push({
                  pathname: '/sources',
                  params: { id: source.id, runId: response.requestId },
                })
              }
              style={styles.row}
            >
              <View style={styles.rowText}>
                <Text numberOfLines={2} style={styles.title}>
                  {source.title}
                </Text>
                <Text numberOfLines={1} style={styles.meta}>
                  {`${formatHost(source.url)} · unselected`}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retry"
        onPress={onRetry}
        style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
      >
        <Text style={styles.retryLabel}>Retry</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: space['16'] },
  header: { ...typeStyles.body02, color: colors.textPrimary },
  section: { gap: space['4'] },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionLabel: { ...typeStyles.heading01, color: colors.textPrimary },
  sectionMeta: { ...typeStyles.code01, color: colors.textHelper },
  row: {
    minHeight: layout.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['12'],
    borderTopWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: space['8'],
    paddingHorizontal: space['12'],
  },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  title: { ...typeStyles.bodyCompact01, color: colors.textHelper },
  meta: { ...typeStyles.code01, color: colors.textPlaceholder },
  retry: {
    alignSelf: 'flex-start',
    minHeight: layout.control,
    justifyContent: 'center',
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: colors.textPrimary,
    borderRadius: radii.none,
  },
  retryPressed: { backgroundColor: colors.layer },
  retryLabel: { ...typeStyles.heading01, color: colors.textPrimary },
})
