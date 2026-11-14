# harden-run-runtime

Make the run pipeline fail atomically per prompt, degrade visibly, and terminate truthfully — server and client machines agree, links in queries become first-class, and no single failure discards a completed selection. Production UI surface is out of scope.

## Why

The audit of the runtime (2026-11-13) found one asymmetry at the center of the app: **decompose fails open (silent single-prompt fallback), but every other stage fails closed into a run-fatal throw.** Concretely:

- `selectOne` has no try/catch — one LLM timeout or 5xx in any of the ≤5 prompts throws out of `runSelection`, discards every prompt that already succeeded, and surfaces as HTTP 503 (`app.ts`).
- `searchAll` runs adapters with `Promise.all` — one failing or slow provider zeroes retrieval for the whole run; there is no per-adapter isolation or retry.
- The idempotency machine is inconsistent: stored runs replay without the fingerprint check (different query + same `requestId` returns the *old* stored answer); only the inflight path enforces it (`app.ts:192-195` vs `197-202`).
- `saveRun` failure after a successful selection returns HTTP 500 and discards the selection; a client retry re-pays the full LLM cost.
- Degradation is invisible: decompose silently downgrades to `fallback`; the only observable is `meta.decomposedBy`. `'single'` is declared in `DecompositionMode` and the zod schema but never produced — contract drift.
- Links inside a user query are not detected, fetched, or gated anywhere. x.com-style asks pass the URL to providers as grounding-blind text.
- Client machines disagree on their own constants: `maxAttempts=3` is hardcoded in `run-machine.ts` and duplicated in `http.ts`; `retrying` has no `SUCCEED` transition (a SUCCEED arriving there is silently dropped); `ConnectionEvent` has a catch-all `{ type: string }` variant defeating exhaustiveness.
- Failures are expensive for people and invisible to agents: no structured record of *why* a run degraded exists anywhere.

This change makes the runtime contract explicit, testable, and terminal. It is the backend/spine of "my state machine needs to be much more robust"; the answer surface itself ships under the pending Carbon direction, untouched here.

## What Changes

### 1. Per-prompt fault isolation

- Each prompt stage (search → index → candidates → select → gates) is wrapped per prompt. An infrastructure failure in one prompt resolves **that prompt** to a terminal `rejected` outcome with the new gate code `G5_RUNTIME` (additive to `GateCodeSchema`; app and API ship from `@repo/core` together).
- Surviving prompts keep their selections. No prompt's result is discarded because a sibling failed.
- A total failure across all prompts still returns HTTP 200 with every outcome `rejected` (the honest total-gap lane — S-6 in the interactive breakdown) — never a 503 with lost work.

### 2. Per-adapter fault isolation

- Retrieval calls each configured adapter independently. A provider error yields zero sources *from that provider* for that prompt; the run continues.
- `meta.adapters` reports `{ name, ok, sources }` per provider so a degraded run is diagnosable, not surprising.
- Total provider failure yields zero candidates per prompt → `G0_NO_CANDIDATES` per prompt, standard rejection accounting, HTTP 200.

### 3. LINK stage — first-class handling of URLs in queries

- URLs in the query are detected and resolved exactly once, before retrieval (max 3 per run).
- Fetch is opt-in: `LINK_FETCH_ENABLED=true` (default **false** — fail closed). Disabled or unreadable links resolve to `meta.links[] = { url, status, reason }` (`disabled | unreadable | timeout | too_large | blocked_scheme | …`); reasons are machine-readable.
- A successfully fetched link becomes a `Source` with `provider: 'link'` and may ground sentences. An unreadable one never contributes candidates and never silently passes through — the answer covers the surrounding web only, and the unreadable fact travels to diagnostics and (later, under the Carbon change) the UI as the LINK stage notice mocked in S-4.
- SSRF guards: `http/https` only, resolved-IP check against private/loopback/link-local ranges, ≤3 redirects, ≤32 KB body, `content-type: text/*` only, 8s timeout, no credentials or cookies forwarded.

### 4. Idempotency, consistent in both paths

- Stored runs enforce the same fingerprint as the inflight path. Replay whose fingerprint — `[query, normalized strategy, normalized topK]` — differs from the stored/original run returns HTTP 409 `idempotency_conflict`, and does not return the stored answer. Matching fingerprint replays the stored response verbatim. `threadId` is excluded: the stored response carries no thread identity, so it cannot participate; both paths normalize through the same `normalizeStrategy`.

### 5. Persistence failure does not discard a selection

- If `saveRun` throws after a successful selection, the run returns HTTP 200 with `meta.persisted: false` and a structured diagnostic record. The selection is never lost silently into a 500. (Behavior change, called out for owner review — see design D5.)

### 6. Degradation is visible, everywhere

- `meta.degraded` (optional) is set whenever a stage falls back or a failure is absorbed: `{ stage: 'decompose' | 'select' | 'search' | 'persist', reason: string }`.
- `DecompositionMode` loses the dead `'single'` value (types + zod). Decompose fallback now emits `mode: 'fallback'` plus `meta.degraded { stage: 'decompose', reason }`.
- A structured `run_summary` record (requestId, mode, adapters, per-prompt outcome counts, links, persisted, durationMs) is emitted to the existing log sink per run — one line, no payload, no source text.
- The rejection sink is no longer awaited inline in the prompt loop: bounded buffer, drops counted in `run_summary`, file JSONL unchanged when enabled.

### 7. Client runtime hygiene (`apps/app/lib`)

- `run-machine.ts`: `retrying` gains `SUCCEED → succeeded`; `CANCEL` is accepted in every non-terminal state; the unchecked `status as RunStatus` cast in `runView()` becomes an exhaustive total mapping; an unknown snapshot value surfaces as `failed` with code `RUNTIME_STATE`.
- One retry policy: `RETRY_POLICY = { maxAttempts: 3, budgetMs: 120_000 }` exported from `http.ts` and consumed by `run-machine.ts` — no duplicated literals. The machine's stored `delayMs` (never used) is dropped from context.
- Toast queue ids are unique per enqueue (same-batch duplicates fixed).
- `sources.tsx`: the retry affordance is not rendered without a `runId` (today it bumps `retryTick` against an early return — a silent no-op).
- `connection.tsx`: `ConnectionEvent` loses its catch-all `{ type: string }`; backoff gains full jitter.
- Dead code, removed only with owner sign-off on the task list: `components/top-composer-dock.tsx`, `components/empty-document.tsx` (native; unreachable).

### 8. Diagnostic record for agents

- `run_summary` and `meta.degraded` give every run an answer to "why did this degrade?" without logs of payloads: which stage, which reason, which adapters, persisted or not. Mock/adapter failure drills remain reproducible via `MOCK_LLM_MODE` and injected faults (new in tests only; no network in tests).

## Capabilities

### New Capabilities

- `selection-pipeline`: per-prompt and per-adapter fault isolation, consistent idempotent replay, persist-failure semantics, visible degradation, additive contract evolution, structured run diagnostics.
- `link-in-query`: detection, guarded opt-in fetch, explicit unreadable outcomes, zero-claim guarantee for unreadable links.
- `client-runtime`: run-machine correctness, one retry policy, total status view, toast identity, honest retry affordance, typed connection events.

### Modified Capabilities

- None. `run-lifecycle` (authored under `adopt-carbon-interface`) owns shell-visible run UI and stays untouched; `client-runtime` fixes the library underneath it. If `adopt-carbon-interface` archives first, deltas merge cleanly.

## Impact

- `packages/core/src/types.ts` — `G5_RUNTIME` in `GateCode`; `DecompositionMode` minus `'single'`; `meta` optional fields typed.
- `packages/core/src/contracts.ts` — `GateCodeSchema` += `G5_RUNTIME`; `decomposedBy` enum minus `'single'`; `meta` gains optional `adapters`, `links`, `persisted`, `degraded`; strict objects stay strict.
- `packages/core/src/pipeline.ts` — per-prompt try/catch composing per-prompt outcomes; `run_summary`; sink off hot loop; citation behavior unchanged.
- `packages/core/src/decompose.ts` — `degraded` marker on fallback; unchanged external behavior otherwise.
- `apps/api/src/adapters/index.ts` — independent adapter invocation; `meta.adapters` aggregation.
- `apps/api/src/app.ts` — stored-run fingerprint check; `saveRun` failure → 200 `persisted:false`; `run_summary` emission point.
- `apps/api/src/links.ts` (new) — detection, guarded fetch, outcome objects; no dependency on adapters.
- `apps/api/src/config.ts` — `LINK_FETCH_ENABLED` (default false), `LINK_TIMEOUT_MS`, `LINK_MAX_BYTES`.
- `apps/app/lib/run-machine.ts`, `http.ts`, `api.ts` — retry policy single-sourced; machine fixes; total view.
- `apps/app/components/ui/toast.tsx`, `apps/app/app/sources.tsx`, `apps/app/lib/connection.tsx` — small correctness fixes.
- `apps/api/src/*.test.ts`, `packages/core/src/*.test.ts`, `apps/app/lib/*.test.ts` — red-first tests per tasks.md Phase 1.
- `README.md` — gates table order corrected (G1→G3→G2→G4 as implemented), provider auto-order corrected (`LLM_API_KEY` first), new `meta` fields and `LINK_FETCH_ENABLED` documented.
- `docs/journal.md` — append entry linking this change.

No database schema change. No retrieval-strategy, model, or provider change. No UI surface work.

## Out of Scope

- The answer surface (A/B/C skeleton, M-a/M-b/M-c corpus control) — pending owner picks; belongs to the Carbon completion track.
- `effect.ts` or any new runtime dependency — XState 5 remains the client machine; the server stays plain async with an explicit failure taxonomy. Revisit only via its own proposal if the isolation logic outgrows it.
- Citation-vs-source order mismatch (`pipeline.ts` assigns citation in selection order; `sources[]` returns id-sorted) — known issue, separate fix, touches display contract.
- Web/native `sources` parity and silent persistence failures in `history-adapter.ts` / `thread-list-adapter.ts` — owned by the Carbon completion track (surfaces and persistence feedback are one decision).
- Streaming responses, answer regeneration, sentence editing, model-written prose.
- Rate limiting/auth — README already documents the boundary; unchanged here.

## Assumptions (correct me or they ship)

1. The audience ships app + API together (both consume `@repo/core`); no external API consumers exist for `/api/select`.
2. "Make the state machines robust" covers the run spine — not the answer-surface redesign, and not new features.
3. Failing prompts render as honest per-prompt rejections (as today, web already renders them; native renders counts) — no UI work required for correctness.
4. Fail-closed link fetch (default off, guarded, no auth cookies) is acceptable for the first ship; the owner can flip `LINK_FETCH_ENABLED` per environment.
5. Dropping `'single'` from the enum is safe: it was never produced, so no stored run can contain it.
