import {
  useAui,
  useAuiState,
  type ThreadListItemState,
} from '@assistant-ui/react-native'
import { useEffect, useState } from 'react'
import { useRouter } from 'expo-router'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Masthead } from '../components/masthead'
import { colors, fonts } from '../lib/tokens'

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return 'Unknown error'
}

export default function ThreadsScreen() {
  const router = useRouter()
  const aui = useAui()
  const items = useAuiState((state) => state.threads.threadItems)
  const mainThreadId = useAuiState((state) => state.threads.mainThreadId)
  const isLoading = useAuiState((state) => state.threads.isLoading)
  const loadError = useAuiState((state) => state.threads.loadError)
  const switchError = useAuiState((state) => state.threads.switchError)
  const [openingId, setOpeningId] = useState<string | null>(null)

  const openThread = (threadId: string) => {
    if (openingId) return
    setOpeningId(threadId)
    aui.threads.switchToThread(threadId)
  }

  const openNewThread = () => {
    aui.threads.switchToNewThread()
    router.back()
  }

  useEffect(() => {
    if (!openingId) return
    if (mainThreadId === openingId) {
      setOpeningId(null)
      router.back()
      return
    }
    if (switchError?.threadId === openingId) {
      setOpeningId(null)
    }
  }, [openingId, mainThreadId, switchError, router])

  const retryOpen = () => {
    if (!switchError) return
    openThread(switchError.threadId)
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <Masthead leading="back" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>PAST THREADS</Text>
        {/* <Text style={styles.subtitle}>SAVED THREADS</Text> */}

        {switchError || loadError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorTitle}>
              {switchError ? "Couldn't open thread" : "Couldn't load threads"}
            </Text>
            <Text style={styles.errorBody}>
              {errorMessage(switchError?.error ?? loadError)}
            </Text>
            <View style={styles.errorActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  switchError ? 'Retry opening the thread' : 'Retry loading threads'
                }
                onPress={() => {
                  if (switchError) retryOpen()
                  else void aui.threads.reload()
                }}
                style={styles.errorRetry}
              >
                <Text style={styles.errorRetryLabel}>RETRY</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {isLoading && items.length === 0 ? (
          <View style={styles.list}>
            {[0, 1, 2].map((index) => (
              <View key={index} style={styles.skeletonRow}>
                <View style={styles.skeletonLineLong} />
                <View style={styles.skeletonLineShort} />
              </View>
            ))}
          </View>
        ) : items.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {loadError ? 'Threads are unavailable.' : 'No threads yet.'}
            </Text>
            <Text style={styles.emptyCopy}>
              {loadError
                ? 'Check the connection, then retry above.'
                : 'Ask a question to start the first thread.'}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {items.map((item) => (
              <ThreadRow
                key={item.id}
                item={item}
                current={item.id === mainThreadId}
                busy={item.id === openingId}
                onPress={() => openThread(item.id)}
              />
            ))}
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start a new thread"
          onPress={openNewThread}
          style={styles.newThread}
        >
          <Text style={styles.newThreadLabel}>NEW THREAD</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  )
}

function ThreadRow({
  item,
  current,
  busy,
  onPress,
}: {
  item: ThreadListItemState
  current: boolean
  busy: boolean
  onPress: () => void
}) {
  const query =
    typeof item.custom?.query === 'string' ? item.custom.query : undefined
  const selected =
    typeof item.custom?.selected === 'number' ? item.custom.selected : undefined
  const sources =
    typeof item.custom?.sources === 'number' ? item.custom.sources : undefined

  const facts = [
    selected !== undefined ? `${selected} SELECTED` : null,
    sources !== undefined
      ? `${sources} ${sources === 1 ? 'SOURCE' : 'SOURCES'}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const meta = [current ? 'CURRENT' : null, facts || 'NO RESULTS']
    .filter(Boolean)
    .join(' · ')

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: current, busy }}
      accessibilityLabel={
        busy ? `Opening ${query ?? item.title ?? 'thread'}` : undefined
      }
      onPress={onPress}
      style={styles.row}
    >
      <View style={styles.rowBody}>
        <Text
          numberOfLines={1}
          style={[styles.rowTitle, current && styles.rowTitleCurrent]}
        >
          {query ?? item.title ?? 'New thread'}
        </Text>
        <Text style={styles.rowMeta}>{meta}</Text>
      </View>
      {busy ? (
        <ActivityIndicator size="small" color={colors.ink} />
      ) : (
        <Text style={styles.rowArrow}>→</Text>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: {
    flexGrow: 1,
    padding: 16,
  },
  title: {
    marginTop: 8,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 24,
    fontWeight: '500',
    letterSpacing: 0.5,
    lineHeight: 29,
  },
  subtitle: {
    marginTop: 4,
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  list: {
    marginTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 60,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  rowBody: {
    flex: 1,
    gap: 4,
  },
  rowTitle: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  rowTitleCurrent: {
    fontWeight: '600',
  },
  rowMeta: {
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  rowArrow: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 16,
  },
  empty: {
    marginTop: 16,
    paddingVertical: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  errorBanner: {
    marginTop: 12,
    padding: 12,
    gap: 4,
    borderLeftWidth: 3,
    borderLeftColor: colors.error,
    backgroundColor: colors.wash,
  },
  errorTitle: {
    color: colors.ink,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  errorBody: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  errorActions: { marginTop: 4 },
  errorRetry: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.ink,
  },
  errorRetryLabel: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
  },
  skeletonRow: {
    minHeight: 60,
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  skeletonLineLong: { height: 14, width: '70%', backgroundColor: colors.wash },
  skeletonLineShort: { height: 10, width: '35%', backgroundColor: colors.wash },
  emptyTitle: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  emptyCopy: {
    marginTop: 4,
    color: colors.muted,
    fontFamily: fonts.sans,
    fontSize: 12,
    lineHeight: 18,
  },
  newThread: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    marginTop: 'auto',
    borderRadius: 2,
    backgroundColor: colors.ink,
  },
  newThreadLabel: {
    color: colors.paper,
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
})
