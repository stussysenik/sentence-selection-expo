import { useEffect, useMemo, useState } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import type { SelectResponse } from '@repo/core/contracts'
import { getRun } from '../lib/api'
import { ANSWER_SURFACE_V2 } from '../lib/flags'
import { selectedForSource } from '../lib/source-blocks'
import { SourceContentV2 } from '../components/source-content-v2'
import { useRetrieval } from '../lib/retrieval-context'
import { Masthead } from '../components/masthead'
import { colors, layout, radii, typeStyles } from '../lib/tokens'
import { useContentWidth } from '../lib/use-content-width'
import { Linking } from 'react-native'

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default function SourcesScreen() {
  const contentWidth = useContentWidth()
  const params = useLocalSearchParams<{
    id?: string
    runId?: string
    start?: string
    end?: string
  }>()
  const { result } = useRetrieval()
  const id = first(params.id)
  const runId = first(params.runId)
  const [stored, setStored] = useState<SelectResponse | null>(null)
  const [loading, setLoading] = useState(() => Boolean(runId))
  const [loadFailed, setLoadFailed] = useState(false)
  const [retryTick, setRetryTick] = useState(0)

  // biome-ignore lint/correctness/useExhaustiveDependencies: retryTick re-runs the fetch when the user retries
  useEffect(() => {
    if (!runId) {
      setLoading(false)
      setLoadFailed(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setLoadFailed(false)
    getRun(runId)
      .then((run) => {
        if (cancelled) return
        setStored(run)
        setLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setLoadFailed(true)
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [runId, retryTick])

  const response = result?.requestId === runId ? result : stored
  const source = response?.sources.find((item) => item.id === id)

  const selected = useMemo(
    () => (response ? selectedForSource(response, id ?? '') : []),
    [response, id],
  )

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
      <Masthead leading="back" />

      {source ? (
        ANSWER_SURFACE_V2 ? (
          <SourceContentV2
            source={source}
            selected={selected}
            anchor={hasRange ? { start, end } : null}
            contentWidth={contentWidth}
          />
        ) : (
          <ScrollView contentContainerStyle={[styles.content, contentWidth]}>
            <Text style={styles.label}>Source</Text>
            <Text style={styles.title}>{source.title}</Text>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Open source URL for ${source.title}`}
              onPress={() => void Linking.openURL(source.url)}
            >
              <Text style={styles.url}>{source.url}</Text>
            </Pressable>
            {hasRange ? (
              <Text style={styles.offset}>
                Offset {start}–{end}
              </Text>
            ) : null}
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
        )
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color={colors.textPrimary} />
          <Text style={styles.label}>Loading source</Text>
        </View>
      ) : (
        <View style={styles.loadError}>
          <Text style={styles.label}>Source</Text>
          <Text style={styles.errorTitle}>Couldn&apos;t load source</Text>
          <Text style={styles.errorText}>
            {loadFailed
              ? 'The saved run could not be read back. Check the connection, then retry.'
              : 'This source is not available in the current run.'}
          </Text>
          {runId ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading the source"
              onPress={() => setRetryTick((tick) => tick + 1)}
              style={({ pressed }) => [
                styles.retry,
                pressed && styles.retryPressed,
              ]}
            >
              <Text style={styles.retryLabel}>Retry</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingVertical: 16,
    width: '100%',
    alignSelf: 'center',
  },
  label: {
    ...typeStyles.label01,
    color: colors.textHelper,
  },
  title: {
    ...typeStyles.heading03,
    marginTop: 8,
    color: colors.textPrimary,
  },
  url: {
    ...typeStyles.code01,
    marginTop: 8,
    color: colors.action,
    textDecorationLine: 'underline',
  },
  rule: { height: 1, marginVertical: 16, backgroundColor: colors.textPrimary },
  offset: {
    ...typeStyles.code01,
    marginTop: 8,
    color: colors.textHelper,
  },
  sourceText: {
    ...typeStyles.body02,
    color: colors.textPrimary,
  },
  highlight: { backgroundColor: colors.highlight, color: colors.textPrimary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadError: {
    padding: 16,
    gap: 8,
    borderLeftWidth: 3,
    borderLeftColor: colors.error,
    marginTop: 16,
    marginHorizontal: 16,
  },
  errorTitle: {
    ...typeStyles.heading01,
    color: colors.textPrimary,
  },
  errorText: { ...typeStyles.bodyCompact01, color: colors.textHelper },
  retry: {
    alignSelf: 'flex-start',
    minHeight: layout.control,
    justifyContent: 'center',
    borderRadius: radii.none,
    backgroundColor: colors.action,
    paddingHorizontal: 24,
    marginTop: 4,
  },
  retryPressed: { backgroundColor: colors.actionPressed },
  retryLabel: {
    ...typeStyles.heading01,
    color: colors.background,
  },
})
