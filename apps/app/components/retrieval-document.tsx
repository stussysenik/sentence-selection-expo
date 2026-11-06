import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { SelectResponse } from '@repo/core/contracts'
import { formatHost, padIndex, shortId } from '../lib/format'
import { colors, fonts } from '../lib/tokens'
import { SourcesCarousel } from './sources-carousel'

type RetrievalDocumentProps = {
  response: SelectResponse
}

export function RetrievalDocument({ response }: RetrievalDocumentProps) {
  const router = useRouter()

  return (
    <View gap="5">
      <SourcesCarousel sources={response.sources} />

      <View flex="row" justify="between" items="baseline" style={styles.header}>
        <Text style={styles.label}>RESULTS</Text>
        <View flex="row" gap="2">
          <Fact label="PROMPTS" value={String(response.results.length)} />
          <Fact label="SELECTED" value={String(response.meta.selected)} />
          <Fact label="REJECTED" value={String(response.meta.rejected)} />
          <Fact label="SOURCES" value={String(response.sources.length)} />
        </View>
      </View>

      {response.results.map((result, index) => (
        <View
          flex="row"
          gap="3"
          key={`${result.prompt}-${index}`}
          style={styles.result}
        >
          <Text style={styles.index}>{padIndex(index + 1)}</Text>
          <View style={styles.resultBody}>
            <Text style={styles.prompt}>{result.prompt}</Text>

            {result.status === 'selected' ? (
              <>
                <View style={styles.selection}>
                  <Text style={styles.selectionText}>{result.selection.text}</Text>
                </View>
                <Pressable
                  accessibilityRole="link"
                  onPress={() =>
                    router.push({
                      pathname: '/sources',
                      params: {
                        id: result.selection.sourceId,
                        start: String(result.selection.start),
                        end: String(result.selection.end),
                      },
                    })
                  }
                  style={styles.sourceLink}
                >
                  <Text style={styles.citation}>[{result.selection.citation}]</Text>
                  <Text style={styles.sourceTitle}>
                    {result.selection.sourceTitle}
                  </Text>
                  <Text style={styles.host}>
                    {formatHost(result.selection.sourceUrl)}
                  </Text>
                </Pressable>
              </>
            ) : (
              <View flex="row" gap="2" style={styles.rejection}>
                <Text style={styles.rejected}>REJECTED</Text>
                <Text style={styles.gate}>{result.rejection.gate}</Text>
                <Text style={styles.gateMessage}>{result.rejection.message}</Text>
              </View>
            )}
          </View>
        </View>
      ))}

      <View style={styles.sourceIndex}>
        <Text style={styles.label}>SOURCES</Text>
        {response.sources.map((source) => (
          <Pressable
            key={source.id}
            accessibilityRole="link"
            onPress={() =>
              router.push({ pathname: '/sources', params: { id: source.id } })
            }
            style={styles.sourceIndexRow}
          >
            <Text style={styles.sourceIndexTitle}>{source.title}</Text>
            <Text style={styles.host}>{formatHost(source.url)}</Text>
          </Pressable>
        ))}
      </View>

      <View flex="row" gap="3" style={styles.metaRow}>
        <Text style={styles.meta}>{response.meta.provider}</Text>
        <Text style={styles.meta}>{response.meta.strategy}</Text>
        <Text style={styles.meta}>{response.meta.durationMs} MS</Text>
        <Text style={styles.meta}>{shortId(response.requestId)}</Text>
      </View>
    </View>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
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
  fact: { flexDirection: 'row', gap: 4 },
  factLabel: {
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 11,
    textTransform: 'uppercase',
  },
  factValue: {
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 11,
  },
  result: {
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  index: {
    width: 24,
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 11,
  },
  resultBody: { flex: 1, gap: 8 },
  prompt: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  selection: {
    borderLeftWidth: 1,
    borderColor: colors.ink,
    paddingLeft: 12,
    paddingVertical: 8,
  },
  selectionText: {
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 14,
    lineHeight: 22,
  },
  sourceLink: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 8,
  },
  citation: {
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 11,
  },
  sourceTitle: {
    flexShrink: 1,
    color: colors.ink,
    fontSize: 11,
    letterSpacing: 0.4,
    textDecorationLine: 'underline',
    textTransform: 'uppercase',
  },
  host: {
    flexShrink: 1,
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 11,
  },
  rejection: {
    flexWrap: 'wrap',
    alignItems: 'baseline',
  },
  rejected: {
    borderWidth: 1,
    borderColor: colors.ink,
    paddingHorizontal: 4,
    paddingVertical: 1,
    color: colors.ink,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  gate: {
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 11,
  },
  gateMessage: {
    flexShrink: 1,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  sourceIndex: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: colors.ink,
    gap: 4,
  },
  sourceIndexRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 2,
  },
  sourceIndexTitle: {
    flexShrink: 1,
    color: colors.ink,
    fontSize: 12,
  },
  metaRow: { flexWrap: 'wrap', paddingTop: 0 },
  meta: {
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
})
