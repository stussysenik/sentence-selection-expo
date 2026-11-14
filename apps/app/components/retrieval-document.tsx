import { useState } from 'react'
import { useRouter } from 'expo-router'
import type { ComponentRef } from 'react'
import { AccessibilityInfo, StyleSheet, View } from 'react-native'
import type { SelectResponse } from '@repo/core/contracts'
import { referenceList } from '../lib/citations'
import type { ThreadMessage } from '@assistant-ui/core'
import type { FlatList } from 'react-native'
import { AnswerBlock } from './answer/answer-block'
import { SourceRail, type ReferenceRow } from './answer/source-rail'
import { Contents, type ContentsEntry } from './contents'

type RetrievalDocumentProps = {
  response: SelectResponse
  listRef: React.RefObject<FlatList<ThreadMessage> | null>
  listTopRef: React.RefObject<ComponentRef<typeof View> | null>
  listOffset: React.RefObject<number>
  /** reload the query (assistant-ui message reload); required by the v2 not-found state */
  onRetry: () => void
}

const CONTENTS_ENTRIES: readonly ContentsEntry[] = [
  { id: 'query', label: 'Query' },
  { id: 'answer', label: 'Answer' },
  { id: 'references', label: 'References' },
]

export function RetrievalDocument({
  response,
  listRef,
  listTopRef,
  listOffset,
  onRetry,
}: RetrievalDocumentProps) {
  const router = useRouter()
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

  const jumpToCitation = (citation: number) => {
    setExpanded(true)
    setActiveCitation(citation)
    AccessibilityInfo.announceForAccessibility(
      `Reference ${citation} of ${references.cited.length}`,
    )
    listRef.current?.scrollToEnd({ animated: true })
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
    response.results.flatMap((result) =>
      result.status === 'selected'
        ? [
            [
              result.selection.citation,
              {
                sourceId: result.selection.sourceId,
                start: result.selection.start,
                end: result.selection.end,
              },
            ] as const,
          ]
        : [],
    ),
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
      <AnswerBlock
        response={response}
        activeCitation={activeCitation}
        listRef={listRef}
        listTopRef={listTopRef}
        listOffset={listOffset}
        onJumpToCitation={jumpToCitation}
        onRetry={onRetry}
      />

      <Contents entries={CONTENTS_ENTRIES} onJump={jump} />

      <SourceRail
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
})
