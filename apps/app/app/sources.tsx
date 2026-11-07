import { useEffect, useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { SelectResponse } from '@repo/core/contracts'
import { getRun } from '../lib/api'
import { useRetrieval } from '../lib/retrieval-context'
import { colors, fonts } from '../lib/tokens'

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default function SourcesScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{
    id?: string
    runId?: string
    start?: string
    end?: string
  }>()
  const { result } = useRetrieval()
  const [stored, setStored] = useState<SelectResponse | null>(null)
  const id = first(params.id)
  const runId = first(params.runId)

  useEffect(() => {
    if (!runId) return
    let cancelled = false
    getRun(runId)
      .then((run) => {
        if (!cancelled) setStored(run)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [runId])

  const response = result?.requestId === runId ? result : stored
  const source = response?.sources.find((item) => item.id === id)

  const start = Number(first(params.start))
  const end = Number(first(params.end))
  const hasRange =
    source !== undefined &&
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= 0 &&
    end > start &&
    end <= source.text.length

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View
        flex="row"
        justify="between"
        items="center"
        p="4"
        style={styles.masthead}
      >
        {/* <View flex="row" items="center" gap="2">
          <Text style={styles.mark}>S/S</Text>
          <Text style={styles.brand}>SOURCE</Text>
        </View> */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          onPress={() => router.back()}
        >
          <Text style={styles.command}>BACK</Text>
        </Pressable>
      </View>

      {source ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.label}>{source.provider ?? 'SOURCE'}</Text>
          <Text style={styles.title}>{source.title}</Text>
          <Text style={styles.url}>{source.url}</Text>
          <View style={styles.rule} />
          <Text style={styles.sourceText}>
            {hasRange ? (
              <>
                {source.text.slice(0, start)}
                <Text style={styles.highlight}>
                  {source.text.slice(start, end)}
                </Text>
                {source.text.slice(end)}
              </>
            ) : (
              source.text
            )}
          </Text>
        </ScrollView>
      ) : (
        <View style={styles.empty}>
          <Text style={styles.label}>SOURCE</Text>
          <Text style={styles.emptyValue}>Not loaded</Text>
        </View>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  masthead: {
    height: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  mark: {
    borderWidth: 1,
    borderColor: colors.ink,
    paddingHorizontal: 4,
    paddingVertical: 2,
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  brand: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  command: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  content: { padding: 16 },
  label: {
    color: colors.muted,
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  title: {
    marginTop: 8,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 24,
    fontWeight: '600',
    lineHeight: 29,
  },
  url: {
    marginTop: 8,
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 11,
  },
  rule: { height: 1, marginVertical: 16, backgroundColor: colors.ink },
  sourceText: {
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 14,
    lineHeight: 24,
  },
  highlight: { backgroundColor: colors.ink, color: colors.paper },
  empty: { padding: 16, gap: 8 },
  emptyValue: {
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 14,
  },
})
