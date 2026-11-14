import {
  useAui,
  useAuiState,
  type ThreadListItemState,
} from '@assistant-ui/react-native'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'expo-router'
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Easing,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Masthead } from '../components/masthead'
import { Icon } from '../components/ui/icon'
import { threadRowLabel } from '../lib/a11y-labels'
import { useReducedMotion } from '../lib/use-reduced-motion'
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
  const reducedMotion = useReducedMotion()
  const skeletonOpacity = useRef(new Animated.Value(1)).current

  useEffect(() => {
    if (reducedMotion || !(isLoading && items.length === 0)) {
      skeletonOpacity.setValue(1)
      return
    }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(skeletonOpacity, {
          toValue: 0.35,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(skeletonOpacity, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    )
    pulse.start()
    return () => pulse.stop()
  }, [reducedMotion, isLoading, items.length, skeletonOpacity])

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
        <Text style={styles.title}>Past threads</Text>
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
              <Animated.View
                key={index}
                style={[styles.skeletonRow, { opacity: skeletonOpacity }]}
              >
                <View style={styles.skeletonLineLong} />
                <View style={styles.skeletonLineShort} />
              </Animated.View>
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
      </ScrollView>
      <View style={styles.newThreadBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start a new thread"
          onPress={openNewThread}
          style={({ pressed }) => [
            styles.newThread,
            pressed && styles.newThreadPressed,
          ]}
        >
          <Text style={styles.newThreadLabel}>New thread</Text>
        </Pressable>
      </View>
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
    selected !== undefined ? `${selected} selected` : null,
    sources !== undefined ? `${sources} sources` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const meta = [current ? 'Current' : null, facts || 'no result']
    .filter(Boolean)
    .join(' · ')
  const name = query ?? item.title ?? 'New thread'

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: current, busy }}
      accessibilityLabel={threadRowLabel({
        name,
        facts: facts || null,
        busy,
      })}
      accessibilityHint={busy ? undefined : 'Opens thread'}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        current && styles.rowCurrent,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={styles.rowBody}>
        <Text
          numberOfLines={2}
          style={[styles.rowTitle, current && styles.rowTitleCurrent]}
        >
          {name}
        </Text>
        <Text style={styles.rowMeta}>{meta}</Text>
      </View>
      {busy ? (
        <ActivityIndicator size="small" color={colors.action} />
      ) : (
        <Icon name="arrow-right" size={16} color={colors.action} />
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
    minHeight: layout.row,
    paddingVertical: 12,
    paddingRight: 4,
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  rowCurrent: {
    backgroundColor: colors.layer,
    borderLeftColor: colors.action,
  },
  rowPressed: { backgroundColor: colors.layer },
  rowBody: {
    flex: 1,
    gap: 4,
  },
  rowTitle: {
    ...typeStyles.bodyCompact01,
    color: colors.textPrimary,
  },
  rowTitleCurrent: {
    fontFamily: fonts.sans.semibold,
  },
  rowMeta: {
    ...typeStyles.code01,
    color: colors.textHelper,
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
    minHeight: layout.row,
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
  },
  skeletonLineLong: {
    height: 16,
    width: '70%',
    backgroundColor: colors.borderSubtle,
  },
  skeletonLineShort: {
    height: 8,
    width: '35%',
    backgroundColor: colors.borderSubtle,
  },
  emptyTitle: {
    ...typeStyles.body01,
    color: colors.textPrimary,
  },
  emptyCopy: {
    ...typeStyles.body01,
    marginTop: 4,
    color: colors.textHelper,
  },
  newThreadBar: {
    paddingHorizontal: layout.gutter,
    paddingTop: layout.inner,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.background,
  },
  newThread: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: layout.control,
    borderRadius: radii.none,
    backgroundColor: colors.action,
  },
  newThreadPressed: { backgroundColor: colors.actionPressed },
  newThreadLabel: {
    ...typeStyles.heading01,
    color: colors.background,
  },
})
