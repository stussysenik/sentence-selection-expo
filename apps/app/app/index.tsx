import {
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
} from '@assistant-ui/react-native'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  AccessibilityInfo,
} from 'react-native'
import { useCallback, useEffect, useRef, type ComponentRef } from 'react'
import * as Clipboard from 'expo-clipboard'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { SelectResponse } from '@repo/core/contracts'
import { BottomComposerDock } from '../components/bottom-composer-dock'
import { useContentWidth } from '../lib/use-content-width'
import { HomeHero } from '../components/home-hero'
import { AnswerError } from '../components/answer/answer-error'
import { RunStatus } from '../components/answer/run-status'
import { Masthead } from '../components/masthead'
import { RetrievalDocument } from '../components/retrieval-document'
import type { RetrievalError } from '../lib/adapter'
import { haptics } from '../lib/haptics'
import { useRetrieval } from '../lib/retrieval-context'
import { useToast } from '../components/ui/toast'
import { Icon } from '../components/ui/icon'
import { colors, layout, typeStyles } from '../lib/tokens'

export default function HomeScreen() {
  const contentWidth = useContentWidth()
  const { run, result } = useRetrieval()
  const listRef = useRef<ComponentRef<
    typeof ThreadPrimitive.MessagesFlatList
  > | null>(null)
  const listTopRef = useRef<ComponentRef<typeof View> | null>(null)
  const listOffset = useRef(0)
  const previousStatus = useRef(run.status)

  useEffect(() => {
    if (previousStatus.current === run.status) return
    previousStatus.current = run.status
    if (run.status === 'requesting') {
      haptics.send()
      return
    }
    if (run.status === 'succeeded' && result) {
      haptics.completion()
      AccessibilityInfo.announceForAccessibility(
        `Answer ready. ${result.meta.selected} sentences from ${result.sources.length} sources.`,
      )
      return
    }
    if (run.status === 'failed') {
      haptics.error()
      AccessibilityInfo.announceForAccessibility(
        'Search failed. Retry the request.',
      )
    }
  }, [run.status, result])

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}
      >
        <Masthead />

        {/* <View flex="row" items="center" gap="2">
          <Text style={styles.mark}>S/S</Text>
          <Text style={styles.brand}>SENTENCE SELECTION</Text>
        </View> */}
        {/* <View flex="row" gap="3">
          <Text style={styles.meta}>
            {result ? `${result.meta.selected}/${result.results.length}` : '0/0'}
          </Text>
          <Text style={styles.meta}>
            {result ? result.meta.provider.toUpperCase() : 'IDLE'}
          </Text>
        </View> */}

        <View ref={listTopRef} collapsable={false} style={styles.threadWrap}>
          <ThreadPrimitive.Root style={styles.thread}>
            {/* <ThreadPrimitive.MessagesFlatList
            style={styles.list}
            contentContainerStyle={[styles.listContent, contentWidth]}
            autoScroll
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<EmptyDocument />}
          >
            {({ message }) => {
              if (message.role === 'user') return <UserMessage />
              if (message.role === 'assistant') return <AssistantMessage />
              return null
            }}
          </ThreadPrimitive.MessagesFlatList> */}

            <ThreadPrimitive.MessagesFlatList
              ref={listRef}
              style={styles.list}
              contentContainerStyle={[styles.listContent, contentWidth]}
              autoScroll
              onScroll={(event) => {
                listOffset.current = event.nativeEvent.contentOffset.y
              }}
              scrollEventThrottle={16}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={<HomeHero />}
            >
              {({ message }) => {
                if (message.role === 'user') return <UserMessage />
                if (message.role === 'assistant')
                  return (
                    <AssistantMessage
                      listRef={listRef}
                      listTopRef={listTopRef}
                      listOffset={listOffset}
                    />
                  )
                return null
              }}
            </ThreadPrimitive.MessagesFlatList>

            <BottomComposerDock />
          </ThreadPrimitive.Root>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function UserMessage() {
  return (
    <MessagePrimitive.Root style={styles.userMessage}>
      <Text style={styles.label}>QUERY</Text>
      <MessagePrimitive.Content
        renderText={({ part }) => <QueryRow text={part.text} />}
      />
    </MessagePrimitive.Root>
  )
}

function QueryRow({ text }: { text: string }) {
  const toast = useToast()

  const copy = () => {
    void Clipboard.setStringAsync(text).then(() => {
      toast({ title: 'Copied', subtitle: 'Query copied to clipboard' })
      AccessibilityInfo.announceForAccessibility('Copied')
      haptics.copy()
    })
  }

  return (
    <View style={styles.queryRow}>
      <Text style={[styles.query, styles.queryText]}>{text}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Copy query"
        onPress={copy}
        style={styles.copyButton}
      >
        <Icon name="copy" size={16} color={colors.textPrimary} />
      </Pressable>
    </View>
  )
}

function AssistantMessage({
  listRef,
  listTopRef,
  listOffset,
}: {
  listRef: React.RefObject<ComponentRef<
    typeof ThreadPrimitive.MessagesFlatList
  > | null>
  listTopRef: React.RefObject<ComponentRef<typeof View> | null>
  listOffset: React.RefObject<number>
}) {
  const { run } = useRetrieval()
  const aui = useAui()
  const retry = useCallback(() => {
    void aui.message.reload()
  }, [aui])

  return (
    <MessagePrimitive.Root style={styles.assistantMessage}>
      <MessagePrimitive.If running last>
        <RunStatus run={run} onTryAgain={retry} />
      </MessagePrimitive.If>
      <MessagePrimitive.Content
        renderText={({ part }) => (
          <Text style={styles.assistantText}>{part.text}</Text>
        )}
        renderData={({ part }) => {
          if (part.name === 'retrieval') {
            return (
              <RetrievalDocument
                response={part.data as SelectResponse}
                listRef={listRef}
                listTopRef={listTopRef}
                listOffset={listOffset}
              />
            )
          }
          if (part.name === 'retrieval_error') {
            const data = part.data as RetrievalError
            return (
              <AnswerError
                code={data.code}
                message={data.message}
                onRetry={retry}
              />
            )
          }
          return <></>
        }}
      />
      {run.status === 'cancelled' ? (
        <MessagePrimitive.If last>
          <RunStatus run={run} onTryAgain={retry} />
        </MessagePrimitive.If>
      ) : null}
    </MessagePrimitive.Root>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1, backgroundColor: colors.background },
  threadWrap: { flex: 1 },
  thread: { flex: 1 },
  masthead: {
    height: 48,
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
  },
  mark: {
    ...typeStyles.code02,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.textPrimary,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  brand: {
    ...typeStyles.label01,
    color: colors.textPrimary,
    textTransform: 'uppercase',
  },
  meta: {
    ...typeStyles.code01,
    color: colors.textHelper,
  },
  list: { flex: 1 },
  listContent: {
    flexGrow: 1,
    gap: 24,
    paddingVertical: 16,
    width: '100%',
    alignSelf: 'center',
  },
  userMessage: {
    gap: 8,
    borderLeftWidth: 1,
    borderColor: colors.textPrimary,
    paddingLeft: 12,
  },
  label: {
    ...typeStyles.label01,
    color: colors.textHelper,
    textTransform: 'uppercase',
  },
  queryRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  queryText: { flex: 1 },
  copyButton: {
    width: layout.control,
    height: layout.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  query: {
    ...typeStyles.heading03,
    color: colors.textPrimary,
  },
  assistantMessage: { gap: 8 },
  assistantText: {
    ...typeStyles.body01,
    color: colors.textPrimary,
  },
})
