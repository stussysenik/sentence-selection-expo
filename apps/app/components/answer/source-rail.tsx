import { Pressable, StyleSheet, Text, View } from 'react-native'
import { referenceRowLabel } from '../../lib/a11y-labels'
import { formatHost } from '../../lib/format'
import { colors, layout, radii, typeStyles } from '../../lib/tokens'
import { Chevron } from '../ui/chevron'
import { Icon } from '../ui/icon'

export type ReferenceRow = {
  readonly key: string
  readonly citation: number | null
  readonly title: string
  readonly url: string
  readonly onOpen: () => void
}

type SourceRailProps = {
  readonly expanded: boolean
  readonly onToggle: () => void
  readonly showAll: boolean
  readonly onToggleShowAll: () => void
  readonly activeCitation: number | null
  readonly cited: readonly ReferenceRow[]
  readonly uncited: readonly ReferenceRow[]
}

export function SourceRail({
  expanded,
  onToggle,
  showAll,
  onToggleShowAll,
  activeCitation,
  cited,
  uncited,
}: SourceRailProps) {
  return (
    <View style={styles.rail}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`Sources, ${cited.length} cited`}
        onPress={onToggle}
        style={styles.toggleRow}
      >
        <Text style={styles.toggleLabel}>Sources</Text>
        <Text style={styles.toggleCount}>{cited.length} cited</Text>
        <View style={styles.chevronWrap}>
          <Chevron expanded={expanded} />
        </View>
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
              showAll ? 'Show cited only' : `View ${uncited.length} more sources`
            }
            onPress={onToggleShowAll}
            style={styles.more}
          >
            <Text style={styles.moreLabel}>
              {showAll ? 'Show cited only' : `View ${uncited.length} more sources`}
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
      accessibilityLabel={referenceRowLabel(row)}
      accessibilityHint="Opens source"
      accessibilityState={{ selected: active }}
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
      <Icon name="arrow-right" size={16} color={colors.action} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  rail: { borderTopWidth: 1, borderColor: colors.borderSubtle },
  toggleRow: {
    minHeight: layout.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.inner,
    paddingHorizontal: 2,
  },
  toggleLabel: { ...typeStyles.heading01, color: colors.textPrimary },
  toggleCount: { ...typeStyles.code01, color: colors.textHelper },
  chevronWrap: { marginLeft: 'auto' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: layout.row,
    borderTopWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: layout.inner,
    paddingHorizontal: 12,
    backgroundColor: colors.background,
  },
  rowActive: {
    backgroundColor: colors.layer,
    borderLeftWidth: 3,
    borderLeftColor: colors.action,
    paddingLeft: 9,
  },
  index: {
    minWidth: layout.index,
    minHeight: layout.index,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderMuted,
    borderRadius: radii.none,
  },
  indexActive: { backgroundColor: colors.action, borderColor: colors.action },
  indexText: { ...typeStyles.code01, color: colors.textPrimary },
  indexTextActive: { color: colors.background },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  title: { ...typeStyles.bodyCompact01, color: colors.textPrimary },
  host: { ...typeStyles.code01, color: colors.textHelper },
  more: {
    minHeight: layout.control,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  moreLabel: {
    ...typeStyles.code01,
    color: colors.action,
    textDecorationLine: 'underline',
  },
})
