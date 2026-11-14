import { Pressable, StyleSheet, Text, View } from 'react-native'
import { formatHost } from '../lib/format'
import { colors, fonts, layout, typeStyles } from '../lib/tokens'

export type ReferenceRow = {
  readonly key: string
  readonly citation: number | null
  readonly title: string
  readonly url: string
  readonly onOpen: () => void
}

type ReferencesListProps = {
  readonly expanded: boolean
  readonly onToggle: () => void
  readonly showAll: boolean
  readonly onToggleShowAll: () => void
  readonly activeCitation: number | null
  readonly cited: readonly ReferenceRow[]
  readonly uncited: readonly ReferenceRow[]
}

export function ReferencesList({
  expanded,
  onToggle,
  showAll,
  onToggleShowAll,
  activeCitation,
  cited,
  uncited,
}: ReferencesListProps) {
  return (
    <View style={styles.rail}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`References, ${cited.length} cited`}
        onPress={onToggle}
        style={styles.toggleRow}
      >
        <Text style={styles.label}>REFERENCES</Text>
        <Text style={styles.toggleCount}>{cited.length} CITED</Text>
        <Text style={styles.caret}>{expanded ? '▾' : '▸'}</Text>
      </Pressable>

      {expanded ? (
        <View>
          {cited.map((row) => (
            <ReferenceRowView
              key={row.key}
              row={row}
              active={row.citation === activeCitation}
            />
          ))}
          {showAll
            ? uncited.map((row) => (
                <ReferenceRowView key={row.key} row={row} active={false} />
              ))
            : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              showAll ? 'Show cited only' : `View ${uncited.length} more retrieved`
            }
            onPress={onToggleShowAll}
            style={styles.more}
          >
            <Text style={styles.moreLabel}>
              {showAll
                ? 'SHOW CITED ONLY'
                : `VIEW ${uncited.length} MORE RETRIEVED`}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  )
}

function ReferenceRowView({ row, active }: { row: ReferenceRow; active: boolean }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={
        row.citation === null
          ? `Source: ${row.title}`
          : `Reference ${row.citation}: ${row.title}`
      }
      onPress={row.onOpen}
      style={[styles.row, active && styles.rowActive]}
    >
      <View style={[styles.index, active && styles.indexActive]}>
        <Text style={[styles.indexText, active && styles.indexTextActive]}>
          {row.citation ?? '·'}
        </Text>
      </View>
      <View style={styles.rowText}>
        <Text numberOfLines={2} style={styles.title}>
          {row.title}
        </Text>
        <Text numberOfLines={1} style={styles.host}>
          {formatHost(row.url)}
        </Text>
      </View>
      <Text style={styles.arrow}>→</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  rail: { borderTopWidth: 1, borderColor: colors.borderSubtle },
  toggleRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
  },
  label: {
    ...typeStyles.label01,
    fontFamily: fonts.sans.semibold,
    color: colors.textPrimary,
  },
  toggleCount: {
    ...typeStyles.code01,
    color: colors.textHelper,
  },
  caret: { ...typeStyles.label01, marginLeft: 'auto', color: colors.textHelper },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: layout.row,
    borderTopWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 12,
    backgroundColor: colors.background,
  },
  rowActive: {
    backgroundColor: colors.layer,
    borderLeftWidth: 3,
    borderLeftColor: colors.action,
    paddingLeft: 9,
  },
  index: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderMuted,
  },
  indexActive: { backgroundColor: colors.action, borderColor: colors.action },
  indexText: {
    ...typeStyles.code01,
    color: colors.textPrimary,
  },
  indexTextActive: { color: colors.background },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  title: { ...typeStyles.bodyCompact01, color: colors.textPrimary },
  host: {
    ...typeStyles.code01,
    color: colors.textHelper,
  },
  arrow: { ...typeStyles.code01, color: colors.action },
  more: { height: layout.control, justifyContent: 'center', paddingHorizontal: 2 },
  moreLabel: {
    ...typeStyles.code01,
    color: colors.action,
    textDecorationLine: 'underline',
  },
})
