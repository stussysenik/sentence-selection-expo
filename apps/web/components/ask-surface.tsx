'use client'

import { carbonTokens, FEEDBACK_STATES, TARGET_MIN } from '@repo/ui'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, createApiClient } from '../lib/api'
import { answerRows } from '../lib/view-model'
import type { AnswerRow } from '../lib/view-model'
import { AnswerList } from './answer-list'
import { StatusLine } from './status-line'

const client = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8787',
})

type SurfaceState = 'idle' | 'loading' | 'success' | 'empty' | 'error'

export function AskSurface() {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<SurfaceState>('idle')
  const [rows, setRows] = useState<AnswerRow[]>([])
  const [message, setMessage] = useState<string>(FEEDBACK_STATES.idle.announcement)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = query.trim()
    if (text.length === 0) return

    setState('loading')
    setRows([])
    setMessage(FEEDBACK_STATES.loading.announcement)

    try {
      const response = await client.select({ query: text })
      const next = answerRows(response)
      setRows(next)
      setState(next.length > 0 ? 'success' : 'empty')
      setMessage(
        next.length > 0
          ? `${next.length} selected`
          : 'Nothing in your sources answers this.',
      )
    } catch (error) {
      setState('error')
      setMessage(
        error instanceof ApiError
          ? error.message
          : FEEDBACK_STATES.error.announcement,
      )
    }
  }

  return (
    <section>
      <form onSubmit={onSubmit} className="flex gap-2">
        <label className="sr-only" htmlFor="query">
          Search query input
        </label>
        <input
          id="query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="What do you want to know?"
          className="flex-1 border-b border-line bg-paper px-2 text-sm leading-5 text-ink"
          style={{ minHeight: TARGET_MIN }}
        />
        <button
          type="submit"
          disabled={state === 'loading'}
          className="motion-safe:transition-colors bg-action px-4 text-sm text-white disabled:opacity-50"
          style={{
            minHeight: TARGET_MIN,
            minWidth: TARGET_MIN,
            transitionDuration: `${carbonTokens.motion.fast01}ms`,
          }}
        >
          Ask
        </button>
      </form>
      <StatusLine state={state} message={message} />
      {state === 'success' ? <AnswerList rows={rows} /> : null}
    </section>
  )
}
