# selection-pipeline Specification

## Purpose
TBD - created by archiving change harden-run-runtime. Update Purpose after archive.
## Requirements
### Requirement: One failing prompt never discards another prompt's result

The pipeline SHALL resolve each decomposed prompt to exactly one terminal `PromptOutcome`. An infrastructure failure (retrieval, indexing, selection, or an unexpected throw) inside one prompt SHALL be recorded against that prompt only, as `{ status: 'rejected', rejection: { gate: 'G5_RUNTIME', message } }`. Sibling prompts' outcomes SHALL be unaffected. A run in which every prompt fails SHALL still return HTTP 200 with every outcome `rejected`.

#### Scenario: LLM timeout in one prompt of five
- **WHEN** `selectOne` for prompt P3 throws (e.g., provider timeout)
- **THEN** P3 resolves `rejected` with gate `G5_RUNTIME`
- **AND** prompts P1, P2, P4, P5 keep their computed outcomes
- **AND** the response is HTTP 200 with `selected + rejected` equal to the prompt count

#### Scenario: All prompts fail
- **WHEN** every prompt throws during selection
- **THEN** the response is HTTP 200
- **AND** every outcome is `rejected` with gate `G5_RUNTIME` or `G0_NO_CANDIDATES`
- **AND** `meta.candidates`, `selected`, and `rejected` all equal the prompt count / zero / prompt count

#### Scenario: Gates still own rejection quality
- **WHEN** a prompt throws before reaching gate evaluation
- **THEN** the outcome carries `G5_RUNTIME` and the thrown message (truncated to 4000 chars, never raw payloads beyond that)
- **AND** rejection accounting and `rejections.jsonl` record it like any other rejection

### Requirement: Provider failure isolates to that provider

Each configured retrieval adapter SHALL settle independently per prompt. A provider failure SHALL contribute zero sources from that provider to that prompt and SHALL NOT abort the prompt, sibling prompts, or the run. Retrieval SHALL NOT use all-or-nothing semantics across adapters.

#### Scenario: Exa down, Tavily up
- **WHEN** adapter `exa` throws and adapter `tavily` succeeds for prompt P1
- **THEN** P1 proceeds on Tavily's sources
- **AND** `meta.adapters` contains `{ name: 'exa', ok: false }` and `{ name: 'tavily', ok: true, sources: <n> }`
- **AND** no error response is returned

#### Scenario: All adapters down
- **WHEN** every adapter throws for every prompt
- **THEN** each prompt resolves with zero candidates and gate `G0_NO_CANDIDATES`
- **AND** the response is HTTP 200
- **AND** `meta.adapters` reports `ok: false` for each provider

### Requirement: Persistence failure does not discard a computed selection

If saving the run to durable storage throws after a successful selection, the API SHALL return HTTP 200 with the selection unchanged and `meta.persisted: false`. The error SHALL be recorded in the run's diagnostic record. A retry after `persisted: false` MAY produce a different answer (the LLM is not re-pinned); the contract does not promise otherwise.

#### Scenario: Database write fails after success
- **WHEN** `saveRun` throws after selection completes
- **THEN** the response is HTTP 200
- **AND** `meta.persisted` is `false`
- **AND** the body contains the computed results verbatim
- **AND** `run_summary.persisted` is `false`

#### Scenario: Database write succeeds
- **WHEN** `saveRun` succeeds
- **THEN** `meta.persisted` is `true` (absent is not permitted)
- **AND** the stored response remains replayable byte-for-byte

### Requirement: Stored replays enforce the same fingerprint as inflight

The idempotency contract SHALL be identical whether a request is deduplicated via the inflight map or served from the stored-run path. The fingerprint SHALL be `[query, normalized strategy, normalized topK]`, computed through `normalizeStrategy` on both sides. A replay whose fingerprint differs from the stored/original run SHALL return HTTP 409 `idempotency_conflict` and SHALL NOT return the stored answer. A replay with a matching fingerprint SHALL return the stored response unchanged. `threadId` is excluded: the stored response carries no thread identity to recover it from; both paths must reach the same verdict with the data each holds.

#### Scenario: Same requestId, different query
- **WHEN** a client re-POSTs a `requestId` with a different `query` and the run was already persisted
- **THEN** the response is HTTP 409 `idempotency_conflict`
- **AND** no stored answer is returned

#### Scenario: Same requestId, same query
- **WHEN** a client re-POSTs a `requestId` with an identical fingerprint and the run was persisted
- **THEN** the response is HTTP 200 with the stored response
- **AND** no new pipeline work is started

### Requirement: Degradation is observable and structured

Whenever any stage falls back, downgrades, or absorbs an error, the response SHALL carry `meta.degraded` with `{ stage, reason }` (both machine-readable strings). Every run SHALL emit exactly one `run_summary` diagnostic record containing only non-payload data: `requestId, durationMs, decomposedBy, degraded?, adapters[], candidates, selected, rejected, links[], persisted, rejectionSinkDrops`. It SHALL NOT contain prompts, queries, source text, or URLs.

#### Scenario: Decompose LLM times out
- **WHEN** the decompose call fails for a non-abort reason
- **THEN** the run proceeds with `decomposedBy: 'fallback'`
- **AND** `meta.degraded` is `{ stage: 'decompose', reason: <the error category> }`
- **AND** `run_summary.degraded.stage` is `'decompose'`

#### Scenario: Rejection sink is slow
- **WHEN** the rejection log cannot keep up (bounded buffer full)
- **THEN** subsequent rejections for that run are dropped, not awaited
- **AND** `run_summary.rejectionSinkDrops` reports the count
- **AND** selection latency is unaffected

#### Scenario: Empty decomposition
- **WHEN** `decompose` yields zero prompts at the model layer
- **THEN** the run downgrades to a single-prompt `fallback` with `meta.degraded { stage: 'decompose', reason: 'no_prompts' }`
- **AND** the answer still ships degraded-and-labelled rather than empty

### Requirement: The contract evolves additively

`GateCodeSchema` SHALL gain `G5_RUNTIME` and `decomposedBy` SHALL remove the dead `'single'` value. All other schema shapes SHALL remain `.strict()`; all new `meta` keys SHALL be optional. Stored runs persisted before this change SHALL parse without error under the new schema. The backup bundle format SHALL remain `version: 1`. App and API SHALL ship together from `@repo/core`; mixed deployments fail closed (client strict parse → invalid-response error path), never silently.

#### Scenario: Old stored run, new code
- **WHEN** a `runs` row from before this change is read and re-validated
- **THEN** it parses successfully
- **AND** `meta` simply lacks the new optional keys

#### Scenario: New response, old app
- **WHEN** an app running the pre-change contract parses a response carrying `meta.adapters`
- **THEN** strict parsing fails
- **AND** the app shows its existing invalid-response error, not a partial or wrong answer

