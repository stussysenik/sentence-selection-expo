import { describe, expect, test } from 'vitest'
import { createActor } from 'xstate'
import { RETRY_POLICY } from './http'
import { initialRunView, runMachine, runView } from './run-machine'

describe('run machine', () => {
  test('SUCCEED in retrying lands in succeeded without an intervening ATTEMPT', () => {
    const actor = createActor(runMachine).start()
    actor.send({ type: 'START', requestId: 'req-1' })
    actor.send({
      type: 'RETRY',
      attempt: 1,
      maxAttempts: RETRY_POLICY.maxAttempts,
      waitMs: 750,
    })
    expect(actor.getSnapshot().value).toBe('retrying')
    actor.send({ type: 'SUCCEED' })
    expect(actor.getSnapshot().value).toBe('succeeded')
  })

  test('CANCEL is accepted from failed', () => {
    const actor = createActor(runMachine).start()
    actor.send({ type: 'START', requestId: 'req-2' })
    actor.send({ type: 'FAIL', error: 'boom' })
    actor.send({ type: 'CANCEL' })
    expect(actor.getSnapshot().value).toBe('cancelled')
  })

  test('CANCEL is accepted from idle', () => {
    const actor = createActor(runMachine).start()
    actor.send({ type: 'CANCEL' })
    expect(actor.getSnapshot().value).toBe('cancelled')
  })

  test('attempt limit comes from RETRY_POLICY, not a literal', () => {
    expect(initialRunView.maxAttempts).toBe(RETRY_POLICY.maxAttempts)
    const actor = createActor(runMachine).start()
    actor.send({ type: 'START', requestId: 'req-3' })
    expect(actor.getSnapshot().context.maxAttempts).toBe(RETRY_POLICY.maxAttempts)
  })

  test('RETRY carries the scheduled wait; ATTEMPT clears it', () => {
    const actor = createActor(runMachine).start()
    actor.send({ type: 'START', requestId: 'req-5' })
    actor.send({
      type: 'RETRY',
      attempt: 2,
      maxAttempts: RETRY_POLICY.maxAttempts,
      waitMs: 3_000,
    })
    expect(actor.getSnapshot().context.retryWaitMs).toBe(3_000)
    actor.send({
      type: 'ATTEMPT',
      attempt: 2,
      maxAttempts: RETRY_POLICY.maxAttempts,
    })
    expect(actor.getSnapshot().context.retryWaitMs).toBeNull()
  })
})

describe('runView', () => {
  const context = {
    requestId: 'req-4',
    attempt: 1,
    maxAttempts: RETRY_POLICY.maxAttempts,
    error: null,
    retryWaitMs: null,
  }

  test('known statuses pass through', () => {
    expect(runView('retrying', context).status).toBe('retrying')
    expect(runView('cancelled', context).status).toBe('cancelled')
  })

  test('unknown snapshot values surface as failed with RUNTIME_STATE', () => {
    const view = runView('exploded', context)
    expect(view.status).toBe('failed')
    expect(view.error).toBe('RUNTIME_STATE')
  })
})
