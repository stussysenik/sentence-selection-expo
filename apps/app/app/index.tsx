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
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { SelectResponse } from '@repo/core/contracts'
import { BottomComposerDock } from '../components/bottom-composer-dock'
import { HomeHero } from '../components/home-hero'
import { Masthead } from '../components/masthead'
import { RetrievalDocument } from '../components/retrieval-document'
import type { RetrievalError } from '../lib/adapter'
import { useRetrieval } from '../lib/retrieval-context'
import { colors, fonts } from '../lib/tokens'

export default function HomeScreen() {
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
            contentContainerStyle={styles.listContent}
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
            style={styles.list}
            contentContainerStyle={styles.listContent}
            autoScroll
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<HomeHero />}
          >
            {({ message }) => {
              if (message.role === 'user') return <UserMessage />
              if (message.role === 'assistant') return <AssistantMessage />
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
        renderText={({ part }) => <Text style={styles.query}>{part.text}</Text>}
      />
    </MessagePrimitive.Root>
  )
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root style={styles.assistantMessage}>
      <MessagePrimitive.Content
        renderText={({ part }) => (
          <Text style={styles.assistantText}>{part.text}</Text>
        )}
        renderData={({ part }) => {
          if (part.name === 'retrieval') {
            return <RetrievalDocument response={part.data as SelectResponse} />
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
  safe: { flex: 1, backgroundColor: colors.paper },
  screen: { flex: 1, backgroundColor: colors.paper },
  thread: { flex: 1 },
  masthead: {
    height: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  mark: {
    borderWidth: 1,
    borderColor: colors.ink,
    paddingHorizontal: 4,
    paddingVertical: 2,
    color: colors.ink,
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  brand: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  meta: {
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 11,
  },
  list: { flex: 1 },
  listContent: { flexGrow: 1, gap: 24, padding: 16 },
  userMessage: {
    gap: 8,
    borderLeftWidth: 1,
    borderColor: colors.ink,
    paddingLeft: 12,
  },
  label: {
    color: colors.muted,
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  query: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 18,
    lineHeight: 24,
  },
  assistantMessage: { gap: 8 },
  assistantText: {
    color: colors.ink,
    fontSize: 14,
    lineHeight: 22,
  },
  error: {
    gap: 8,
    borderTopWidth: 1,
    borderColor: colors.ink,
    paddingTop: 12,
  },
  errorText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  retry: {
    alignSelf: 'flex-start',
    minHeight: 32,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.ink,
    paddingHorizontal: 12,
  },
  retryLabel: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 10,
    letterSpacing: 1,
  },
  status: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    backgroundColor: colors.wash,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  statusText: {
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.8,
  },
})
