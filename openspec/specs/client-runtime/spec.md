# client-runtime Specification

## Purpose
TBD - created by archiving change harden-run-runtime. Update Purpose after archive.
## Requirements
### Requirement: The run machine cannot strand in a non-terminal state

`run-machine.ts` SHALL transition `retrying → succeeded` on `SUCCEED`, in addition to today's `retrying → requesting` via `ATTEMPT`. `CANCEL` SHALL be accepted in every non-terminal state (`idle`, `requesting`, `retrying`, `failed`). All events not listed for a state SHALL be ignored by the machine — documented on the machine, and no unhandled side effects SHALL result.

#### Scenario: SUCCEED arrives during retrying
- **WHEN** the machine is in `retrying` and `SUCCEED` is sent
- **THEN** the snapshot is `succeeded`
- **AND** a subsequent `SUCCEED` is ignored without state change

#### Scenario: Cancel from failed
- **WHEN** the machine is in `failed` and `CANCEL` is sent
- **THEN** the snapshot is `cancelled`

### Requirement: Exactly one module owns the retry policy

`http.ts` SHALL export `RETRY_POLICY = { maxAttempts: 3, budgetMs: 120_000 }`. `run-machine.ts` SHALL import it; the literal `3` SHALL NOT appear as an attempt count anywhere else in `apps/app/lib`. The unused `delayMs` context field SHALL be removed.

#### Scenario: Constant is single-sourced
- **WHEN** `grep` searches `apps/app/lib` for the literal attempt limit
- **THEN** the only definition is `RETRY_POLICY` in `http.ts`

### Requirement: The status view is a total mapping

`runView()` SHALL map every possible snapshot value exhaustively. An unrecognized value SHALL produce a failed view with code `RUNTIME_STATE` — never an unchecked cast to `RunStatus`.

#### Scenario: Unexpected snapshot value
- **WHEN** the actor reports a status string outside the known set
- **THEN** the view shows `failed` with code `RUNTIME_STATE`
- **AND** no cast silently passes the unknown value through

### Requirement: Toast identities are unique per enqueue

Each call to the toast queue SHALL assign a strictly increasing id; toasts enqueued in the same render batch SHALL receive distinct ids.

#### Scenario: Two toasts in one batch
- **WHEN** two toasts are shown in the same event turn
- **THEN** their ids differ
- **AND** dismissing one does not dismiss both

### Requirement: Retry affordance is honest about identity

The `/sources` screen SHALL NOT render a `Retry` control when no `runId` is present in its parameters. It SHALL NOT bump any retry counter in that state.

#### Scenario: Opened without a runId
- **WHEN** `/sources` is opened without a `runId`
- **THEN** no `Retry` control is rendered
- **AND** the body renders its full-text fallback state instead

### Requirement: Connection machine is typed and jittered

`ConnectionEvent` SHALL be a discriminated union without a catch-all `{ type: string }` variant. Health-check backoff SHALL apply full jitter to the exponential delay, consistent with `http.ts`'s retry jitter policy.

#### Scenario: Non-matching event
- **WHEN** an event with an unknown `type` is dispatched
- **THEN** TypeScript rejects it at compile time

