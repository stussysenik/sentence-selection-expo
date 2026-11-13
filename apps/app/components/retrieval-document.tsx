import { useState } from 'react'
import { useRouter } from 'expo-router'
import {
  AccessibilityInfo,
  StyleSheet,
  Text,
  View,
  type FlatList,
} from 'react-native'
import { consolidateSelections } from '@repo/core'
import type { SelectResponse } from '@repo/core/contracts'
import { referenceList } from '../lib/citations'
import { colors, fonts } from '../lib/tokens'
import { Contents, type ContentsEntry } from './contents'
import { ReferencesList, type ReferenceRow } from './references-list'

type RetrievalDocumentProps = {
  response: SelectResponse
  listRef: React.RefObject<FlatList | null>
}

const CONTENTS_ENTRIES: readonly ContentsEntry[] = [
  { id: 'query', label: 'Query' },
  { id: 'answer', label: 'Answer' },
  { id: 'references', label: 'References' },
]

export function RetrievalDocument({ response, listRef }: RetrievalDocumentProps) {
  const router = useRouter()
  const consolidated = consolidateSelections(response)
  const references = referenceList(response)
  const [expanded, setExpanded] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [activeCitation, setActiveCitation] = useState<number | null>(null)

  const openSource = (sourceId: string, start?: number, end?: number) =>
    router.push({
      pathname: '/sources',
      params: {
        id: sourceId,
        runId: response.requestId,
        ...(start !== undefined && end !== undefined
          ? { start: String(start), end: String(end) }
          : {}),
      },
    })

  const focusReference = (citation: number) => {
    setExpanded(true)
    setActiveCitation(citation)
    AccessibilityInfo.announceForAccessibility(
      `Reference ${citation} of ${references.cited.length}`,
    )
  }

  const jump = (part: ContentsEntry['id']) => {
    if (part === 'query') {
      listRef.current?.scrollToOffset({ offset: 0, animated: true })
      AccessibilityInfo.announceForAccessibility('Query')
      return
    }
    if (part === 'answer') {
      listRef.current?.scrollToOffset({ offset: 0, animated: true })
      AccessibilityInfo.announceForAccessibility('Answer')
      return
    }
    setExpanded(true)
    listRef.current?.scrollToEnd({ animated: true })
    AccessibilityInfo.announceForAccessibility('References')
  }

  const offsetByCitation = new Map(
    consolidated.segments.map((segment) => [
      segment.citation,
      { sourceId: segment.sourceId, start: segment.start, end: segment.end },
    ]),
  )

  const rowsFor = (
    source: { id: string; title: string; url: string },
    citation: number | null,
  ): ReferenceRow => {
    const offset = citation === null ? undefined : offsetByCitation.get(citation)
    return {
      key: source.id,
      citation,
      title: source.title,
      url: source.url,
      onOpen: () => openSource(source.id, offset?.start, offset?.end),
    }
  }

  const cited = references.cited.map((reference) =>
    rowsFor(reference.source, reference.citation),
  )
  const uncited = references.uncited.map((source) => rowsFor(source, null))

  return (
    <View style={styles.container}>
      <View style={styles.answerBlock}>
        <Text style={styles.label}>ANSWER</Text>
        {consolidated.segments.length > 0 ? (
          <Text style={styles.answer}>
            {consolidated.segments.map((segment, index) => (
              <Text key={segment.id}>
                {segment.text.replace(/\s+/g, ' ')}{' '}
                <Text
                  accessibilityRole="link"
                  accessibilityLabel={`Citation ${segment.citation} of ${references.cited.length}, ${segment.sourceTitle}. Jump to reference`}
                  onPress={() => focusReference(segment.citation)}
                  style={styles.chip}
                >
                  {segment.citation}
                </Text>
                {index < consolidated.segments.length - 1 ? ' ' : ''}
              </Text>
            ))}
          </Text>
        ) : (
          <Text style={styles.answerEmpty}>
            No sentences cleared the gates for this run.
          </Text>
        )}
        <Text style={styles.answerMeta}>
          {response.meta.selected} SELECTED · {response.meta.rejected} REJECTED ·{' '}
          {response.sources.length} RETRIEVED
        </Text>
      </View>

      <Contents entries={CONTENTS_ENTRIES} onJump={jump} />

      <ReferencesList
        expanded={expanded}
        onToggle={() => setExpanded((value) => !value)}
        showAll={showAll}
        onToggleShowAll={() => setShowAll((value) => !value)}
        activeCitation={activeCitation}
        cited={cited}
        uncited={uncited}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  answerBlock: { gap: 8 },
  label: {
    color: colors.muted,
    fontFamily: fonts.sans,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  answer: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 24,
  },
  answerEmpty: {
    color: colors.muted,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 21,
  },
  chip: {
    color: colors.blue,
    fontFamily: fonts.mono,
    fontSize: 10,
    fontWeight: '600',
    borderWidth: 1,
    borderColor: colors.blue,
    borderRadius: 2,
  },
  answerMeta: {
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
})
