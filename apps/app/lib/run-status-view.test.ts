import { describe, expect, test } from 'vitest'
import { RETRY_POLICY } from './http'
import { initialRunView, type RunViewState } from './run-machine'
import { runStatusView } from './run-status-view'

const base: RunViewState = {
  ...initialRunView,
  requestId: 'req-status',
  attempt: 1,
  maxAttempts: RETRY_POLICY.maxAttempts,
  retryWaitMs: null,
}

describe('runStatusView', () => {
  test('idle shows no status block', () => {
    expect(runStatusView({ ...base, status: 'idle' }, false)).toBeNull()
  })

  test('searching: spinner, label, no cancel before 8s', () => {
    expect(runStatusView({ ...base, status: 'requesting' }, false)).toEqual({
      label: 'Searching sources',
      showSpinner: true,
      showCancel: false,
      showTryAgain: false,
    })
  })

  test('still searching after 8s adds cancel', () => {
    expect(runStatusView({ ...base, status: 'requesting' }, true)).toEqual({
      label: 'Still searching',
      showSpinner: true,
      showCancel: true,
      showTryAgain: false,
    })
  })

  test('retrying reads the scheduled wait from the run, not a re-roll', () => {
    const view = runStatusView(
      { ...base, status: 'retrying', attempt: 2, retryWaitMs: 3_000 },
      false,
    )
    expect(view?.label).toBe('Retrying in 3s · attempt 2 of 3')
    expect(view?.showCancel).toBe(true)
    expect(view?.showSpinner).toBe(false)
  })

  test('retrying falls back to the policy delay when the wait is absent', () => {
    const view = runStatusView({ ...base, status: 'retrying', attempt: 2 }, false)
    expect(view?.label).toMatch(/^Retrying in [1-9]\d*s · attempt 2 of 3$/)
  })

  test('cancelled offers try again', () => {
    expect(runStatusView({ ...base, status: 'cancelled' }, false)).toEqual({
      label: 'Search cancelled',
      showSpinner: false,
      showCancel: false,
      showTryAgain: true,
    })
  })

  test('succeeded shows the answer, not a status block', () => {
    expect(runStatusView({ ...base, status: 'succeeded' }, false)).toBeNull()
  })

  test('failed shows the inline error, not a status block', () => {
    expect(
      runStatusView({ ...base, status: 'failed', error: 'G5_RUNTIME' }, false),
    ).toBeNull()
  })
})
