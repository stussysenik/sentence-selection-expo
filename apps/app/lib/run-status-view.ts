import { retryDelay } from './http'
import type { RunViewState } from './run-machine'

export type RunStatusView = {
  readonly label: string
  readonly showSpinner: boolean
  readonly showCancel: boolean
  readonly showTryAgain: boolean
}

// The assistant slot's live states. Succeeded and failed return null because
// the answer and the inline error own their own blocks.
export function runStatusView(
  run: RunViewState,
  slow: boolean,
): RunStatusView | null {
  switch (run.status) {
    case 'requesting':
      return {
        label: slow ? 'Still searching' : 'Searching sources',
        showSpinner: true,
        showCancel: slow,
        showTryAgain: false,
      }
    case 'retrying': {
      // A snapshot from before waitMs existed falls back to the policy delay.
      const waitMs = run.retryWaitMs ?? retryDelay(run.attempt)
      const wait = Math.max(1, Math.round(waitMs / 1_000))
      return {
        label: `Retrying in ${wait}s · attempt ${run.attempt} of ${run.maxAttempts}`,
        showSpinner: false,
        showCancel: true,
        showTryAgain: false,
      }
    }
    case 'cancelled':
      return {
        label: 'Search cancelled',
        showSpinner: false,
        showCancel: false,
        showTryAgain: true,
      }
    default:
      return null
  }
}
