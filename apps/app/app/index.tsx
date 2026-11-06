import {
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAuiState,
} from '@assistant-ui/react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StyleSheet, Text, View } from 'react-native'
import type { SelectResponse } from '@repo/core/contracts'
import { EmptyDocument } from '../components/empty-document'
import { RetrievalDocument } from '../components/retrieval-document'
import { StrategyControl } from '../components/strategy-control'
import type { RetrievalError } from '../lib/adapter'
import { useRetrieval } from '../lib/retrieval-context'
import { colors, fonts } from '../lib/tokens'

export default function HomeScreen() {
  const { result } = useRetrieval()

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ThreadPrimitive.Root style={styles.screen}>
        <View
          flex="row"
          justify="between"
          items="center"
          p="4"
          style={styles.masthead}
        >
          <View flex="row" items="center" gap="2">
            <Text style={styles.mark}>S/S</Text>
            <Text style={styles.brand}>SENTENCE SELECTION</Text>
          </View>
          <View flex="row" gap="3">
            <Text style={styles.meta}>
              {result ? `${result.meta.selected}/${result.results.length}` : '0/0'}
            </Text>
            <Text style={styles.meta}>
              {result ? result.meta.provider.toUpperCase() : 'IDLE'}
            </Text>
          </View>
        </View>

        <ThreadPrimitive.MessagesFlatList
          style={styles.list}
          contentContainerStyle={styles.listContent}
          autoScroll
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<EmptyDocument />}
        >
          {({ message }) => {
            if (message.role === 'user') return <UserMessage />
            if (message.role === 'assistant') return <AssistantMessage />
            return null
          }}
        </ThreadPrimitive.MessagesFlatList>

        <Composer />
      </ThreadPrimitive.Root>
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
  return (
    <View style={styles.error}>
      <View flex="row" justify="between" items="baseline">
        <Text style={styles.label}>ERROR</Text>
        <Text style={styles.label}>{error.code}</Text>
      </View>
      <Text style={styles.errorText}>{error.message}</Text>
    </View>
  )
}

function Composer() {
  const canSend = useAuiState((state) => state.composer.canSend)

  return (
    <ComposerPrimitive.Root style={styles.composer}>
      <StrategyControl />
      <View flex="row" gap="2" style={styles.composerRow}>
        <ComposerPrimitive.Input
          style={styles.input}
          placeholder="Research query"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Research query"
          multiline
          submitMode="none"
        />
        <ComposerPrimitive.Send
          accessibilityLabel="Select"
          style={[styles.send, !canSend && styles.sendDisabled]}
        >
          <Text style={[styles.sendText, !canSend && styles.sendTextDisabled]}>
            SELECT
          </Text>
        </ComposerPrimitive.Send>
      </View>
    </ComposerPrimitive.Root>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  screen: { flex: 1, backgroundColor: colors.paper },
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
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: colors.paper,
  },
  composerRow: {
    alignItems: 'flex-end',
    marginTop: 8,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.ink,
    backgroundColor: colors.paper,
    fontSize: 14,
  },
  send: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.ink,
    backgroundColor: colors.ink,
    paddingHorizontal: 16,
  },
  sendDisabled: {
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  sendText: {
    color: colors.paper,
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  sendTextDisabled: { color: colors.muted },
})
