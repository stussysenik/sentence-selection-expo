import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fonts, typeStyles } from '../lib/tokens'
import { padIndex } from '../lib/format'

export type ContentsEntry = {
  readonly id: 'query' | 'answer' | 'references'
  readonly label: string
}

type ContentsProps = {
  readonly entries: readonly ContentsEntry[]
  readonly onJump: (id: ContentsEntry['id']) => void
}

export function Contents({ entries, onJump }: ContentsProps) {
  const [expanded, setExpanded] = useState(false)

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`Contents, ${entries.length} entries`}
        onPress={() => setExpanded((value) => !value)}
        style={styles.toggleRow}
      >
        <Text style={styles.label}>CONTENTS</Text>
        <Text style={styles.toggleCount}>{entries.length} ENTRIES</Text>
        <Text style={styles.caret}>{expanded ? '▾' : '▸'}</Text>
      </Pressable>
      {expanded ? (
        <View style={styles.list}>
          {entries.map((entry, index) => (
            <Pressable
              key={entry.id}
              accessibilityRole="link"
              accessibilityLabel={`Jump to ${entry.label}`}
              onPress={() => onJump(entry.id)}
              style={styles.entry}
            >
              <Text style={styles.index}>{padIndex(index + 1)}</Text>
              <Text style={styles.entryLabel}>{entry.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { borderWidth: 1, borderColor: colors.borderSubtle },
  toggleRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  label: {
    ...typeStyles.label01,
    fontFamily: fonts.sans.semibold,
    color: colors.textPrimary,
  },
  toggleCount: {
    ...typeStyles.code01,
    color: colors.textHelper,
    marginLeft: 'auto',
  },
  caret: { ...typeStyles.label01, color: colors.textHelper },
  list: { borderTopWidth: 1, borderTopColor: colors.borderSubtle },
  entry: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: colors.layer,
  },
  index: {
    ...typeStyles.code01,
    color: colors.textHelper,
    width: 16,
  },
  entryLabel: { ...typeStyles.body01, color: colors.action },
})
