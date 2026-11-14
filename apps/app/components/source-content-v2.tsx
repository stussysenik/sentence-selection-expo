import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import {
  AccessibilityInfo,
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SOURCE_PINNED_EXCERPT } from '../lib/flags'
import { formatHost } from '../lib/format'
import { getSourceBlocks } from '../lib/api'
import {
  citedBlockIndexes,
  coveringBlockIndex,
  type SelectedForSource,
  type SourceBlocksResponse,
} from '../lib/source-blocks'
import {
  initialPosition,
  stepNavigator,
  wrapAnnouncement,
} from '../lib/source-navigator'
import type { SelectResponse } from '@repo/core/contracts'
import { SourceBlockView } from './source-block'
import { SourceNavigator } from './source-navigator'
import { colors, layout, space, typeStyles } from '../lib/tokens'

// v2 source content (12B/09A/10B/11A). Fallback chain per the source-page
// spec: blocks endpoint fails → single raw block with in-document highlight;
// that cannot render → 10A pinned excerpt behind SOURCE_PINNED_EXCERPT, else
// the honest error row. Nothing here synthesizes source text.

const FLASH_MS = 1200

type Source = SelectResponse['sources'][number]

type SourceContentV2Props = {
  source: Source
  /** selected sentences of this source (stored run, byte-identical), document order */
  selected: readonly SelectedForSource[]
  /** anchor from the route (chip tap); null when opened without offsets */
  anchor: { readonly start: number; readonly end: number } | null
  contentWidth: { paddingHorizontal: number; maxWidth: number }
}

type BlocksStatus = 'loading' | 'ready' | 'failed'

export function SourceContentV2({
  source,
  selected,
  anchor,
  contentWidth,
}: SourceContentV2Props) {
  const [status, setStatus] = useState<BlocksStatus>('loading')
  const [payload, setPayload] = useState<SourceBlocksResponse | null>(null)
  const [fetchTick, setFetchTick] = useState(0)
  const [flashedId, setFlashedId] = useState<string | null>(null)
  const [navPos, setNavPos] = useState<number | null>(null)

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const yMap = useRef<Record<string, number>>({})
  const pendingScroll = useRef<string | null>(null)
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // biome-ignore lint/correctness/useExhaustiveDependencies: fetchTick re-runs the blocks fetch on retry
  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    getSourceBlocks(source.id)
      .then((blocks) => {
        if (cancelled) return
        setPayload(blocks)
        setStatus('ready')
      })
      .catch(() => {
        if (cancelled) return
        setStatus('failed')
      })
    return () => {
      cancelled = true
    }
  }, [source.id, fetchTick])

  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current)
    },
    [],
  )

  const blocks = useMemo(() => payload?.blocks ?? [], [payload])

  const ranges = useMemo(
    () => selected.map(({ citation, start, end }) => ({ citation, start, end })),
    [selected],
  )

  // the anchor chip's own block is the flash target; the navigator's cycle is
  // the cited blocks only — never the uncited ones (11A)
  const citedBlockIdxs = useMemo(
    () => citedBlockIndexes(blocks, ranges),
    [blocks, ranges],
  )

  const anchorBlockIndex = useMemo(() => {
    if (!anchor || blocks.length === 0) return null
    const index = coveringBlockIndex(blocks, anchor.start, anchor.end)
    return index === -1 ? null : index
  }, [anchor, blocks])

  // initialize the navigator position once the blocks and the anchor resolve
  useEffect(() => {
    if (status !== 'ready' || blocks.length === 0) return
    setNavPos((current) => {
      if (current !== null) return current
      const citedPos =
        anchorBlockIndex === null ? null : citedBlockIdxs.indexOf(anchorBlockIndex)
      return initialPosition(
        citedBlockIdxs.length,
        citedPos === -1 ? null : citedPos,
      )
    })
  }, [status, blocks, citedBlockIdxs, anchorBlockIndex])

  const figureNumbers = useMemo(() => {
    const map = new Map<string, number>()
    let n = 0
    for (const block of blocks) {
      if (block.kind === 'figure') {
        n += 1
        map.set(block.id, n)
      }
    }
    return map
  }, [blocks])

  const scrollToBlockId = useCallback((blockId: string) => {
    const y = yMap.current[blockId]
    if (y === undefined) {
      pendingScroll.current = blockId
      return
    }
    scrollRef.current?.scrollTo({ y: Math.max(0, y - space['16']), animated: true })
  }, [])

  const flash = useCallback((blockId: string) => {
    setFlashedId(blockId)
    if (flashTimer.current) clearTimeout(flashTimer.current)
    flashTimer.current = setTimeout(() => setFlashedId(null), FLASH_MS)
  }, [])

  // on first ready + anchor: scroll in place and flash the cited block (10B)
  useEffect(() => {
    if (status !== 'ready' || anchorBlockIndex === null) return
    const block = blocks[anchorBlockIndex]
    if (!block) return
    scrollToBlockId(block.id)
    flash(block.id)
  }, [status, anchorBlockIndex, blocks, scrollToBlockId, flash])

  const handleLayout = useCallback(
    (blockId: string) => (event: { nativeEvent: { layout: { y: number } } }) => {
      yMap.current[blockId] = event.nativeEvent.layout.y
      if (pendingScroll.current === blockId) {
        pendingScroll.current = null
        scrollRef.current?.scrollTo({
          y: Math.max(0, event.nativeEvent.layout.y - space['16']),
          animated: true,
        })
      }
    },
    [],
  )

  const handleStep = useCallback(
    (direction: 'prev' | 'next') => {
      const count = citedBlockIdxs.length
      if (count < 2) return
      const step = stepNavigator(navPos ?? 0, count, direction)
      setNavPos(step.position)
      const target = citedBlockIdxs[step.position]
      const block = target === undefined ? undefined : blocks[target]
      if (block) {
        scrollToBlockId(block.id)
        flash(block.id)
      }
      AccessibilityInfo.announceForAccessibility(
        wrapAnnouncement(step.wrapped) ?? `Cited ${step.position + 1} of ${count}`,
      )
    },
    [navPos, citedBlockIdxs, blocks, scrollToBlockId, flash],
  )

  const host = formatHost(source.url)
  const citedCount = selected.length

  return (
    <>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, contentWidth]}
        keyboardShouldPersistTaps="handled"
      >
        {/* 09A anatomy — fixed order: title, host, date, license, type */}
        <Text style={styles.eyebrow}>
          {citedCount > 0 ? `SOURCE · CITED ${citedCount}×` : 'SOURCE'}
        </Text>
        <Text style={styles.title}>{source.title}</Text>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open source URL for ${source.title}`}
          onPress={() => void Linking.openURL(source.url)}
        >
          <Text style={styles.url}>{source.url}</Text>
        </Pressable>
        <Text style={styles.anatomy}>{'PUBLISHED · unknown'}</Text>
        <Text style={styles.anatomy}>{'LICENSE · unknown'}</Text>
        <Text style={styles.anatomy}>{'TYPE · unknown'}</Text>
        <View style={styles.rule} />

        {status === 'loading' ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={colors.textPrimary} />
            <Text style={styles.eyebrow}>Loading source</Text>
          </View>
        ) : null}

        {status === 'ready'
          ? blocks.map((block) => (
              <View
                key={block.id}
                collapsable={false}
                onLayout={handleLayout(block.id)}
                style={[styles.block, flashedId === block.id && styles.flashed]}
              >
                <SourceBlockView
                  block={block}
                  figureNumber={figureNumbers.get(block.id) ?? 1}
                  host={host}
                />
              </View>
            ))
          : null}

        {/* a ready payload with zero blocks (empty raw source) falls into the
            same fallback chain — never a silent empty below the rule */}
        {status === 'failed' || (status === 'ready' && blocks.length === 0) ? (
          <RawFallback
            source={source}
            anchor={anchor}
            selected={selected}
            onRetry={() => setFetchTick((tick) => tick + 1)}
          />
        ) : null}
      </ScrollView>

      {status === 'ready' && navPos !== null && citedBlockIdxs.length >= 2 ? (
        <SourceNavigator
          position={navPos}
          count={citedBlockIdxs.length}
          onStep={handleStep}
        />
      ) : null}
    </>
  )
}

// single-block fallback: the stored raw text, one block, in-document offset
// highlight. Byte-identical source text; nothing sanitized, nothing invented.
function RawFallback({
  source,
  anchor,
  selected,
  onRetry,
}: {
  source: Source
  anchor: { readonly start: number; readonly end: number } | null
  selected: readonly SelectedForSource[]
  onRetry: () => void
}) {
  let rawText: string | null = null
  try {
    rawText = typeof source.text === 'string' ? source.text : null
  } catch {
    rawText = null
  }

  if (rawText === null) {
    return <PinnedExcerpt selected={selected} onRetry={onRetry} />
  }

  const hasHighlight =
    anchor !== null &&
    anchor.start >= 0 &&
    anchor.end > anchor.start &&
    anchor.end <= rawText.length

  return (
    <View style={styles.rawCard}>
      {hasHighlight && anchor ? (
        <Text
          style={styles.rawOffset}
        >{`OFFSET ${anchor.start}–${anchor.end}`}</Text>
      ) : null}
      <Text style={styles.body}>
        {hasHighlight && anchor ? (
          <>
            {rawText.slice(0, anchor.start)}
            <Text style={styles.highlight}>
              {rawText.slice(anchor.start, anchor.end)}
            </Text>
            {rawText.slice(anchor.end)}
          </>
        ) : (
          rawText
        )}
      </Text>
    </View>
  )
}

// 10A pinned excerpt — terminal fallback, behind SOURCE_PINNED_EXCERPT.
// Renders the run's byte-identical selected sentences; never network, never
// synthesized.
function PinnedExcerpt({
  selected,
  onRetry,
}: {
  selected: readonly SelectedForSource[]
  onRetry: () => void
}) {
  if (!SOURCE_PINNED_EXCERPT) {
    return (
      <View style={styles.loadError} accessibilityRole="alert">
        <Text style={styles.errorTitle}>Couldn&apos;t load source</Text>
        <Text style={styles.errorText}>
          The saved source text could not be read back. Check the connection, then
          retry.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry loading the source"
          onPress={onRetry}
          style={styles.retry}
        >
          <Text style={styles.retryLabel}>Retry</Text>
        </Pressable>
      </View>
    )
  }
  return (
    <View style={styles.excerptCard}>
      <Text style={styles.excerptLabel}>CITED EXCERPT</Text>
      {selected.map((sentence) => (
        <View
          key={`${sentence.citation}-${sentence.start}`}
          style={styles.excerptItem}
        >
          <Text style={styles.rawOffset}>
            {`RANGE ${sentence.start}–${sentence.end}`}
          </Text>
          <Text style={styles.body}>{sentence.text}</Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: 16,
    width: '100%',
    alignSelf: 'center',
  },
  eyebrow: {
    ...typeStyles.label01,
    color: colors.textHelper,
    textTransform: 'uppercase',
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
  anatomy: {
    ...typeStyles.code01,
    marginTop: 4,
    color: colors.textHelper,
  },
  rule: {
    height: 1,
    marginVertical: 16,
    backgroundColor: colors.textPrimary,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['12'],
    paddingVertical: space['16'],
  },
  block: { paddingVertical: space['8'] },
  flashed: {
    backgroundColor: colors.highlight,
    borderLeftWidth: 3,
    borderColor: colors.action,
  },
  body: { ...typeStyles.body02, color: colors.textPrimary },
  rawCard: {
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space['12'],
    gap: space['8'],
  },
  rawOffset: { ...typeStyles.code01, color: colors.textHelper },
  highlight: { backgroundColor: colors.highlight },
  excerptCard: {
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space['12'],
    gap: space['12'],
  },
  excerptLabel: { ...typeStyles.code01, color: colors.textHelper },
  excerptItem: { gap: space['4'] },
  loadError: { gap: space['8'], paddingVertical: space['16'] },
  errorTitle: { ...typeStyles.heading01, color: colors.textPrimary },
  errorText: { ...typeStyles.body02, color: colors.textHelper },
  retry: {
    alignSelf: 'flex-start',
    minHeight: layout.control,
    justifyContent: 'center',
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: colors.textPrimary,
  },
  retryLabel: { ...typeStyles.heading01, color: colors.textPrimary },
})
