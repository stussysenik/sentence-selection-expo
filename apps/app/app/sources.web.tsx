import { useEffect, useState } from 'react'
import { Link, useLocalSearchParams } from 'expo-router'
import type { SelectResponse } from '@repo/core/contracts'
import { getRun } from '../lib/api'
import { useRetrieval } from '../lib/retrieval-context'

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default function SourcesScreen() {
  const params = useLocalSearchParams<{
    id?: string
    runId?: string
    start?: string
    end?: string
  }>()
  const { result } = useRetrieval()
  const [stored, setStored] = useState<SelectResponse | null>(null)
  const id = first(params.id)
  const runId = first(params.runId)

  useEffect(() => {
    if (!runId) return
    let cancelled = false
    getRun(runId)
      .then((run) => {
        if (!cancelled) setStored(run)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [runId])

  const response = result?.requestId === runId ? result : stored
  const source = response?.sources.find((item) => item.id === id)

  const start = Number(first(params.start))
  const end = Number(first(params.end))
  const hasRange =
    source !== undefined &&
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= 0 &&
    end > start &&
    end <= source.text.length

  return (
    <main className="sources-page">
      <header className="masthead">
        <div className="brand">
          <span className="brand-mark">S/S</span>
          <span className="brand-name">Source</span>
        </div>
        <Link className="command" href="/">
          Back
        </Link>
      </header>

      <article className="source-document">
        {source ? (
          <>
            <div className="label">{source.provider ?? 'Source'}</div>
            <h1 className="source-title">{source.title}</h1>
            <p className="source-url">{source.url}</p>
            <div className="rule" />
            <p className="source-text">
              {hasRange ? (
                <>
                  {source.text.slice(0, start)}
                  <mark>{source.text.slice(start, end)}</mark>
                  {source.text.slice(end)}
                </>
              ) : (
                source.text
              )}
            </p>
          </>
        ) : (
          <>
            <div className="label">Source</div>
            <p className="empty-value">Not loaded</p>
          </>
        )}
      </article>
    </main>
  )
}
