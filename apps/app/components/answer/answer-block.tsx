import { useEffect, useRef } from 'react'
import type { ComponentRef } from 'react'
import { StyleSheet, Text, View, type FlatList } from 'react-native'
import type { ThreadMessage } from '@assistant-ui/core'
import { consolidateSelections } from '@repo/core'
import type { SelectResponse } from '@repo/core/contracts'
import { referenceList } from '../../lib/citations'
import { ANSWER_SURFACE_V2 } from '../../lib/flags'
import { isNotFound } from '../../lib/answer-sections'
import { colors, layout, typeStyles } from '../../lib/tokens'
import { CitationChip } from './citation-chip'
import { AnswerSections } from './sections'
import { NotFound } from './not-found'
import { Icon } from '../ui/icon'

type AnswerBlockProps = {
  response: SelectResponse
  activeCitation: number | null
  listRef: React.RefObject<FlatList<ThreadMessage> | null>
  listTopRef: React.RefObject<ComponentRef<typeof View> | null>
  listOffset: React.RefObject<number>
  onJumpToCitation: (citation: number) => void
  onRetry: () => void
}

export function AnswerBlock({
  response,
  activeCitation,
  listRef,
  listTopRef,
  listOffset,
  onJumpToCitation,
  onRetry,
}: AnswerBlockProps) {
  const consolidated = ANSWER_SURFACE_V2 ? null : consolidateSelections(response)
  const references = referenceList(response)
  const citedTotal = references.cited.length
  const blockRef = useRef<ComponentRef<typeof View> | null>(null)
  const anchoredFor = useRef<string | null>(null)

  // 4.11: after success the viewport anchors at the answer header, not the bottom.
  useEffect(() => {
    if (!response || anchoredFor.current === response.requestId) return
    anchoredFor.current = response.requestId
    const timer = setTimeout(() => {
      blockRef.current?.measureInWindow((_x: number, y: number) => {
        listTopRef.current?.measureInWindow((_lx: number, ly: number) => {
          const offset = Math.max(
            0,
            (listOffset.current ?? 0) + (y - ly) - layout.inner,
          )
          listRef.current?.scrollToOffset({ offset, animated: true })
        })
      })
    }, 80)
    return () => clearTimeout(timer)
  }, [response, listRef, listTopRef, listOffset])

  // legacy (flag off) keeps its historical header byte-identical; v2 gets the honest red dash
  const nothingSelected = ANSWER_SURFACE_V2 && response.meta.selected === 0
  const header = (
    <View style={styles.header} accessibilityRole="header">
      <Text style={styles.headerLabel}>ANSWER</Text>
      <View style={styles.headerRight}>
        {/* zero selections must never wear the green check — the dash is the red state */}
        <Icon
          name={nothingSelected ? 'dash' : 'check'}
          size={16}
          color={nothingSelected ? colors.error : colors.verified}
        />
        <Text
          style={[styles.headerCount, nothingSelected && styles.headerCountEmpty]}
        >
          {response.meta.selected} selected
        </Text>
      </View>
    </View>
  )

  if (ANSWER_SURFACE_V2) {
    return (
      <View ref={blockRef} style={styles.block}>
        {header}
        {isNotFound(response) ? (
          <NotFound response={response} onRetry={onRetry} />
        ) : (
          <AnswerSections
            response={response}
            activeCitation={activeCitation}
            citedTotal={citedTotal}
            onJumpToCitation={onJumpToCitation}
          />
        )}
      </View>
    )
  }

  return (
    <View ref={blockRef} style={styles.block}>
      {header}

      {consolidated && consolidated.segments.length > 0 ? (
        <Text style={styles.answer}>
          {consolidated.segments.map((segment, index) => (
            <Text key={segment.id}>
              {segment.text.replace(/\s+/g, ' ')}{' '}
              <CitationChip
                citation={segment.citation}
                total={citedTotal}
                sourceTitle={segment.sourceTitle}
                active={segment.citation === activeCitation}
                onPress={() => onJumpToCitation(segment.citation)}
              />
              {index < consolidated.segments.length - 1 ? ' ' : ''}
            </Text>
          ))}
        </Text>
      ) : (
        <Text style={styles.empty}>
          No sentences cleared the gates for this run.
        </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: layout.inner },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 16,
  },
  headerLabel: {
    ...typeStyles.label01,
    color: colors.textSecondary,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerCount: { ...typeStyles.label01, color: colors.textSecondary },
  headerCountEmpty: { color: colors.error },
  answer: { ...typeStyles.body02, color: colors.textPrimary },
  empty: { ...typeStyles.body01, color: colors.textHelper },
})
