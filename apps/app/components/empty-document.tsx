import { StyleSheet, Text, View } from 'react-native'
import { colors, space, typeStyles } from '../lib/tokens'

export function EmptyDocument() {
  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <Text style={styles.label}>QUERY</Text>
        <Text style={styles.value}>No query</Text>
      </View>
      <View style={styles.rule} />
      <View style={styles.grid}>
        <Fact label="PROMPTS" value="0" />
        <Fact label="SELECTED" value="0" />
        <Fact label="REJECTED" value="0" />
        <Fact label="SOURCES" value="0" />
      </View>
    </View>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.cell}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { paddingTop: 8, gap: space['16'] },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  label: {
    ...typeStyles.label01,
    color: colors.textHelper,
    textTransform: 'uppercase',
  },
  value: {
    ...typeStyles.code02,
    color: colors.textPrimary,
  },
  rule: { height: 1, backgroundColor: colors.textPrimary },
  grid: { flexDirection: 'row', gap: space['8'] },
  cell: {
    flex: 1,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 12,
  },
})
