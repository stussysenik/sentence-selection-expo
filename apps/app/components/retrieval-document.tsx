import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { consolidateSelections } from '@repo/core'
import type { SelectResponse } from '@repo/core/contracts'
import { formatHost } from '../lib/format'
import { colors, fonts } from '../lib/tokens'
import { SourcesCarousel } from './sources-carousel'

type RetrievalDocumentProps = {
  response: SelectResponse
}

export function RetrievalDocument({ response }: RetrievalDocumentProps) {
  const router = useRouter()
  const consolidated = consolidateSelections(response)
  const selections = response.results.filter(
    (item): item is Extract<typeof item, { status: 'selected' }> =>
      item.status === 'selected',
  )

  const openSource = (sourceId: string, start: number, end: number) =>
    router.push({
      pathname: '/sources',
      params: {
        id: sourceId,
        runId: response.requestId,
        start: String(start),
        end: String(end),
      },
    })

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>RESULTS</Text>
        <Text style={styles.facts}>
          {response.meta.selected}/{response.results.length} SELECTED ·{' '}
          {response.meta.rejected} REJECTED
        </Text>
      </View>

      {consolidated.segments.length > 0 ? (
        <View style={styles.consolidated}>
          <Text style={styles.label}>CONSOLIDATED</Text>
          <Text style={styles.consolidatedText}>
            {consolidated.segments.map((segment, index) => (
              <Text key={segment.id}>
                {segment.text}{' '}
                <Text
                  accessibilityRole="link"
                  accessibilityLabel={`Citation ${segment.citation}: ${segment.sourceTitle}`}
                  onPress={() =>
                    openSource(segment.sourceId, segment.start, segment.end)
                  }
                  style={styles.consolidatedCitation}
                >
                  [{segment.citation}]
                </Text>
                {index < consolidated.segments.length - 1 ? ' ' : ''}
              </Text>
            ))}
          </Text>
        </View>
      ) : null}

      {selections.map((result) => (
        <View key={result.selection.id} style={styles.card}>
          <Text style={styles.quoteText}>{result.selection.text}</Text>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Citation ${result.selection.citation}: ${result.selection.sourceTitle}`}
            hitSlop={8}
            onPress={() =>
              openSource(
                result.selection.sourceId,
                result.selection.start,
                result.selection.end,
              )
            }
            style={styles.citationRow}
          >
            <View style={styles.citationBadge}>
              <Text style={styles.citationNumber}>{result.selection.citation}</Text>
            </View>
            <Text numberOfLines={1} style={styles.sourceTitle}>
              {result.selection.sourceTitle}
            </Text>
            <Text numberOfLines={1} style={styles.host}>
              {formatHost(result.selection.sourceUrl)}
            </Text>
          </Pressable>
        </View>
      ))}

      <SourcesCarousel sources={response.sources} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: 14 },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderColor: colors.ink,
  },
  label: {
    color: colors.muted,
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  facts: {
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  consolidated: {
    gap: 6,
    backgroundColor: colors.wash,
    padding: 12,
  },
  consolidatedText: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 23,
  },
  consolidatedCitation: {
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 11,
  },
  card: {
    gap: 12,
    borderLeftWidth: 2,
    borderColor: colors.ink,
    paddingLeft: 12,
    paddingVertical: 4,
  },
  quoteText: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 22,
  },
  citationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 24,
  },
  citationBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
  },
  citationNumber: {
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 10,
    fontWeight: '700',
  },
  sourceTitle: {
    flexShrink: 1,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 12,
    fontWeight: '500',
  },
  host: {
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 11,
  },
})
