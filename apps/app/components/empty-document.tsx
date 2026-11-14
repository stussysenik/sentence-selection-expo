import { StyleSheet, Text, View } from 'react-native'
import { colors, typeStyles } from '../lib/tokens'

export function EmptyDocument() {
  return (
    <View gap="4" style={styles.root}>
      <View flex="row" justify="between" items="baseline">
        <Text style={styles.label}>QUERY</Text>
        <Text style={styles.value}>No query</Text>
      </View>
      <View style={styles.rule} />
      <View flex="row" gap="2" style={styles.grid}>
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
  root: { paddingTop: 8 },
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
  grid: {},
  cell: {
    flex: 1,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 12,
  },
})
