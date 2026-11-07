import {
  useAui,
  useAuiState,
  type ThreadListItemState,
} from '@assistant-ui/react-native'
import { useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Masthead } from '../components/masthead'
import { colors, fonts } from '../lib/tokens'

export default function ThreadsScreen() {
  const router = useRouter()
  const aui = useAui()
  const items = useAuiState((state) => state.threads.threadItems)
  const mainThreadId = useAuiState((state) => state.threads.mainThreadId)
  const isLoading = useAuiState((state) => state.threads.isLoading)

  const openThread = (threadId: string) => {
    aui.threads.switchToThread(threadId)
    router.back()
  }

  const openNewThread = () => {
    aui.threads.switchToNewThread()
    router.back()
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <Masthead leading="back" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>PAST THREADS</Text>
        <Text style={styles.subtitle}>THIS SESSION · IN MEMORY</Text>

        {items.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {isLoading ? 'Loading threads.' : 'No threads yet.'}
            </Text>
            <Text style={styles.emptyCopy}>
              {isLoading
                ? 'The session list is opening.'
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
  onPress,
}: {
  item: ThreadListItemState
  current: boolean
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
      accessibilityState={{ selected: current }}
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
      <Text style={styles.rowArrow}>→</Text>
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
