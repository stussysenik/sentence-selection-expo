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
import { colors, fonts, layout, radii, typeStyles } from '../lib/tokens'
import { useContentWidth } from '../lib/use-content-width'

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return 'Unknown error'
}

export default function ThreadsScreen() {
  const contentWidth = useContentWidth()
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
      <ScrollView contentContainerStyle={[styles.content, contentWidth]}>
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
        <ActivityIndicator size="small" color={colors.textPrimary} />
      ) : (
        <Text style={styles.rowArrow}>→</Text>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    paddingVertical: 16,
    width: '100%',
    alignSelf: 'center',
  },
  title: {
    ...typeStyles.heading03,
    marginTop: 8,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typeStyles.code01,
    marginTop: 4,
    color: colors.textHelper,
    textTransform: 'uppercase',
  },
  list: {
    marginTop: 16,
    borderTopWidth: 1,
    borderColor: colors.borderSubtle,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 64,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
  },
  rowBody: {
    flex: 1,
    gap: 4,
  },
  rowTitle: {
    ...typeStyles.body01,
    color: colors.textPrimary,
  },
  rowTitleCurrent: {
    fontFamily: fonts.sans.semibold,
  },
  rowMeta: {
    ...typeStyles.code01,
    color: colors.textHelper,
    textTransform: 'uppercase',
  },
  rowArrow: {
    ...typeStyles.code02,
    color: colors.action,
  },
  empty: {
    marginTop: 16,
    paddingVertical: 24,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
  },
  errorBanner: {
    marginTop: 12,
    padding: 12,
    gap: 4,
    borderLeftWidth: 3,
    borderLeftColor: colors.error,
    backgroundColor: colors.layer,
  },
  errorTitle: {
    ...typeStyles.heading01,
    color: colors.textPrimary,
  },
  errorBody: { ...typeStyles.label01, color: colors.textHelper },
  errorActions: { marginTop: 4 },
  errorRetry: {
    alignSelf: 'flex-start',
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.textPrimary,
  },
  errorRetryLabel: {
    ...typeStyles.heading01,
    color: colors.textPrimary,
  },
  skeletonRow: {
    minHeight: 60,
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
  },
  skeletonLineLong: { height: 16, width: '70%', backgroundColor: colors.layer },
  skeletonLineShort: { height: 8, width: '35%', backgroundColor: colors.layer },
  emptyTitle: {
    ...typeStyles.body01,
    color: colors.textPrimary,
  },
  emptyCopy: {
    ...typeStyles.body01,
    marginTop: 4,
    color: colors.textHelper,
  },
  newThread: {
    alignItems: 'center',
    justifyContent: 'center',
    height: layout.control,
    marginTop: 'auto',
    borderRadius: radii.none,
    backgroundColor: colors.action,
  },
  newThreadLabel: {
    ...typeStyles.label01,
    fontFamily: fonts.sans.semibold,
    color: colors.background,
    textTransform: 'uppercase',
  },
})
