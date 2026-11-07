import {
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
} from '@assistant-ui/react'
import type { SelectResponse } from '@repo/core/contracts'
import { EmptyDocument } from '../components/empty-document.web'
import { RetrievalDocument } from '../components/retrieval-document.web'
import { StrategyControl } from '../components/strategy-control.web'
import type { RetrievalError } from '../lib/adapter'
import { useRetrieval } from '../lib/retrieval-context'

export default function HomeScreen() {
  const { result, run } = useRetrieval()

  return (
    <div className="thread">
      <header className="masthead">
        <div className="brand">
          <span className="brand-mark">S/S</span>
          <span className="brand-name">Sentence Selection</span>
        </div>
        <div className="masthead-meta">
          <span>
            {result ? `${result.meta.selected}/${result.results.length}` : '0/0'}
          </span>
          <span>{result ? result.meta.provider : 'Idle'}</span>
        </div>
      </header>

      {run.status !== 'idle' &&
      run.status !== 'succeeded' &&
      run.status !== 'cancelled' ? (
        <div className="run-status">
          {run.status === 'retrying'
            ? `Retrying · attempt ${run.attempt}/${run.maxAttempts}`
            : run.status === 'failed'
              ? 'Request failed'
              : `Searching · attempt ${Math.max(1, run.attempt)}/${run.maxAttempts}`}
        </div>
      ) : null}

      <ThreadPrimitive.Root className="thread-root">
        <ThreadPrimitive.Viewport className="viewport" turnAnchor="bottom">
          <AuiIf condition={(state) => state.thread.isEmpty}>
            <EmptyDocument />
          </AuiIf>
          <ThreadPrimitive.Messages>
            {({ message }) => {
              if (message.role === 'user') return <UserMessage />
              if (message.role === 'assistant') return <AssistantMessage />
              return null
            }}
          </ThreadPrimitive.Messages>
        </ThreadPrimitive.Viewport>

        <Composer />
      </ThreadPrimitive.Root>
    </div>
  )
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="message user-message">
      <div className="label">Query</div>
      <MessagePrimitive.Parts
        components={{
          Text: ({ text }) => <p className="query-text">{text}</p>,
        }}
      />
    </MessagePrimitive.Root>
  )
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="message">
      <MessagePrimitive.Parts
        components={{
          Text: ({ text }) => <p className="assistant-text">{text}</p>,
          data: {
            by_name: {
              retrieval: ({ data }) => (
                <RetrievalDocument response={data as SelectResponse} />
              ),
              retrieval_error: ({ data }) => (
                <ErrorDocument error={data as RetrievalError} />
              ),
            },
          },
        }}
      />
    </MessagePrimitive.Root>
  )
}

function ErrorDocument({ error }: { error: RetrievalError }) {
  const aui = useAui()

  return (
    <section className="error" aria-label="Request error">
      <div className="results-header">
        <span className="label">Error</span>
        <span className="label">{error.code}</span>
      </div>
      <p className="error-message">{error.message}</p>
      <button className="retry" type="button" onClick={() => aui.message.reload()}>
        Retry
      </button>
    </section>
  )
}

function Composer() {
  return (
    <ComposerPrimitive.Root className="composer">
      <div className="composer-inner">
        <StrategyControl />
        <div className="composer-row">
          <ComposerPrimitive.Input
            className="composer-input"
            aria-label="Research query"
            placeholder="Research query"
            minRows={1}
            maxRows={4}
            submitMode="enter"
          />
          <ComposerPrimitive.Send className="composer-send">
            Select
          </ComposerPrimitive.Send>
        </div>
      </div>
    </ComposerPrimitive.Root>
  )
}
