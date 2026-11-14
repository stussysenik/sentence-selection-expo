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
import { useEffect, useRef, type ComponentRef } from 'react'
import * as Clipboard from 'expo-clipboard'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { SelectResponse } from '@repo/core/contracts'
import { BottomComposerDock } from '../components/bottom-composer-dock'
import { useContentWidth } from '../lib/use-content-width'
import { HomeHero } from '../components/home-hero'
import { Masthead } from '../components/masthead'
import { RetrievalDocument } from '../components/retrieval-document'
import type { RetrievalError } from '../lib/adapter'
import { haptics } from '../lib/haptics'
import { useRetrieval } from '../lib/retrieval-context'
import { useToast } from '../components/ui/toast'
import { colors, typeStyles } from '../lib/tokens'

export default function HomeScreen() {
  const contentWidth = useContentWidth()
  const { run, result } = useRetrieval()
  const listRef = useRef<ComponentRef<
    typeof ThreadPrimitive.MessagesFlatList
  > | null>(null)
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
        <RunStatusBar />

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
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<HomeHero />}
          >
            {({ message }) => {
              if (message.role === 'user') return <UserMessage />
              if (message.role === 'assistant')
                return <AssistantMessage listRef={listRef} />
              return null
            }}
          </ThreadPrimitive.MessagesFlatList>

          <BottomComposerDock />
        </ThreadPrimitive.Root>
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
        hitSlop={8}
        onPress={copy}
        style={styles.copyButton}
      >
        <View style={styles.copyIcon}>
          <View style={styles.copyIconBack} />
          <View style={styles.copyIconFront} />
        </View>
      </Pressable>
    </View>
  )
}

function AssistantMessage({
  listRef,
}: {
  listRef: React.RefObject<ComponentRef<
    typeof ThreadPrimitive.MessagesFlatList
  > | null>
}) {
  return (
    <MessagePrimitive.Root style={styles.assistantMessage}>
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
              />
            )
          }
          if (part.name === 'retrieval_error') {
            return <ErrorDocument error={part.data as RetrievalError} />
          }
          return <></>
        }}
      />
    </MessagePrimitive.Root>
  )
}

function ErrorDocument({ error }: { error: RetrievalError }) {
  const aui = useAui()

  return (
    <View style={styles.error}>
      <View flex="row" justify="between" items="baseline">
        <Text style={styles.label}>ERROR</Text>
        <Text style={styles.label}>{error.code}</Text>
      </View>
      <Text style={styles.errorText}>{error.message}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retry the request"
        onPress={() => aui.message.reload()}
        style={styles.retry}
      >
        <Text style={styles.retryLabel}>RETRY</Text>
      </Pressable>
    </View>
  )
}

function RunStatusBar() {
  const { run } = useRetrieval()

  if (
    run.status === 'idle' ||
    run.status === 'succeeded' ||
    run.status === 'cancelled'
  ) {
    return null
  }

  const label =
    run.status === 'retrying'
      ? `RETRYING · ATTEMPT ${run.attempt}/${run.maxAttempts}`
      : run.status === 'failed'
        ? 'REQUEST FAILED'
        : `SEARCHING · ATTEMPT ${Math.max(1, run.attempt)}/${run.maxAttempts}`

  return (
    <View style={styles.status}>
      <Text style={styles.statusText}>{label}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1, backgroundColor: colors.background },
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
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -2,
    marginRight: -8,
  },
  copyIcon: { width: 14, height: 16 },
  copyIconBack: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 9,
    height: 12,
    borderWidth: 1.4,
    borderColor: colors.textPrimary,
    borderRadius: 1.5,
    backgroundColor: colors.background,
  },
  copyIconFront: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 9,
    height: 12,
    borderWidth: 1.4,
    borderColor: colors.textPrimary,
    borderRadius: 1.5,
    backgroundColor: colors.background,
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
  error: {
    gap: 8,
    borderTopWidth: 1,
    borderColor: colors.textPrimary,
    paddingTop: 12,
  },
  errorText: {
    ...typeStyles.label01,
    color: colors.textHelper,
  },
  retry: {
    alignSelf: 'flex-start',
    minHeight: 32,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.textPrimary,
    paddingHorizontal: 12,
  },
  retryLabel: {
    ...typeStyles.label01,
    color: colors.textPrimary,
  },
  status: {
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.layer,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  statusText: {
    ...typeStyles.code01,
    color: colors.textHelper,
  },
})
