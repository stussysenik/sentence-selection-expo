import { Link } from 'expo-router'
import { consolidateSelections } from '@repo/core'
import type { SelectResponse } from '@repo/core/contracts'
import { formatHost, padIndex } from '../lib/format'

type RetrievalDocumentProps = {
  response: SelectResponse
}

export function RetrievalDocument({ response }: RetrievalDocumentProps) {
  const consolidated = consolidateSelections(response)

  return (
    <section className="results" aria-label="Retrieval results">
      <header className="results-header">
        <span className="label">Results</span>
        <dl className="facts">
          <div className="fact">
            <dt>Prompts</dt>
            <dd>{response.results.length}</dd>
          </div>
          <div className="fact">
            <dt>Selected</dt>
            <dd>{response.meta.selected}</dd>
          </div>
          <div className="fact">
            <dt>Rejected</dt>
            <dd>{response.meta.rejected}</dd>
          </div>
          <div className="fact">
            <dt>Sources</dt>
            <dd>{response.sources.length}</dd>
          </div>
        </dl>
      </header>

      {consolidated.segments.length > 0 ? (
        <section className="consolidated" aria-label="Consolidated answer">
          <span className="label">Consolidated</span>
          <p className="consolidated-text">
            {consolidated.segments.map((segment, index) => (
              <span key={segment.id}>
                {segment.text}{' '}
                <Link
                  className="consolidated-citation"
                  href={{
                    pathname: '/sources',
                    params: {
                      id: segment.sourceId,
                      runId: response.requestId,
                      start: String(segment.start),
                      end: String(segment.end),
                    },
                  }}
                >
                  [{segment.citation}]
                </Link>
                {index < consolidated.segments.length - 1 ? ' ' : ''}
              </span>
            ))}
          </p>
        </section>
      ) : null}

      <ol className="result-list">
        {response.results.map((result, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: ordered heterogeneous results; prompt + position is the stable identity
          <li className="result" key={`${result.prompt}-${index}`}>
            <div className="result-index">{padIndex(index + 1)}</div>
            <div className="result-body">
              <p className="result-prompt">{result.prompt}</p>

              {result.status === 'selected' ? (
                <>
                  <blockquote className="selection">
                    {result.selection.text}
                  </blockquote>
                  <div className="result-source">
                    <span className="citation">[{result.selection.citation}]</span>
                    <Link
                      className="source-link"
                      href={{
                        pathname: '/sources',
                        params: {
                          id: result.selection.sourceId,
                          runId: response.requestId,
                          start: String(result.selection.start),
                          end: String(result.selection.end),
                        },
                      }}
                    >
                      {result.selection.sourceTitle}
                    </Link>
                    <span className="source-host">
                      {formatHost(result.selection.sourceUrl)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="rejection">
                  <span className="status status-rejected">Rejected</span>
                  <span className="gate">{result.rejection.gate}</span>
                  <span className="gate-message">{result.rejection.message}</span>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>

      <footer className="source-index">
        <span className="label">Sources</span>
        <ul>
          {response.sources.map((source) => (
            <li key={source.id}>
              <Link
                className="source-row"
                href={{
                  pathname: '/sources',
                  params: { id: source.id, runId: response.requestId },
                }}
              >
                <span>{source.title}</span>
                <span className="source-host">{formatHost(source.url)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </footer>

      <div className="results-meta">
        <span>{response.meta.provider}</span>
        <span>{response.meta.strategy}</span>
        <span>{response.meta.durationMs} ms</span>
        <span>{response.requestId.slice(0, 8)}</span>
      </div>
    </section>
  )
}
