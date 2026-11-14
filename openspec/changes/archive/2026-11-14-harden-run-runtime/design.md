## Context

The audit (2026-11-13) mapped every state machine in the app. What matters for this change: the server side has **no** machine beyond call order, and its failure semantics are accidental:

```
POST /api/select
  └─ app.ts                       idempotency: stored-run? (fingerprint NOT checked) │ inflight? (409 on mismatch) │ miss → run
      └─ pipeline.runSelection
          ├─ decompose             LLM or heuristic — on failure: silent single-prompt fallback
          └─ for each prompt (≤5)  searchAll → indexSources → chooseCandidates → selectOne → applyGates
               └─ ANY throw here escapes runSelection and discards sibling prompts' results
      └─ saveRun (if threadId)     throw → 500, computed selection discarded
```

Client side, `run-machine.ts` models attempts but the runtime it shadows has different constants (`maxAttempts=3` duplicated), a hole in `retrying` (no `SUCCEED`), and unchecked casts at the view boundary.

Constraints:

- Contract changes are additive. `packages/core/contracts.ts` is `.strict()` everywhere; both app and API ship from `@repo/core`. New `meta` keys stay optional; the app and API must ship together (documented in Migration).
- No model-written prose, ever. Isolation changes *outcome bookkeeping*, never content.
- Tests run offline: `bun run test` (vitest), mock adapters and mock LLM only. No live Exa/Tavily/Gemini calls in this change.
- `openspec/changes/adopt-carbon-interface` is in flight. This change touches `apps/app/lib/{run-machine,http,connection,api}` and `components/ui/toast.tsx` — none of which the Carbon surface owns. No overlap with its unfinished tasks.

## Goals / Non-Goals

**Goals:**

- One prompt's failure can never discard another prompt's selection. Every failure has a terminal, typed outcome.
- One provider's failure can never zero retrieval for the run.
- Every degraded run says *why*, in structured data, without payloads — answerable by a human or an agent in one line.
- Stored replays mean the same thing as inflight replays.
- The client machine cannot strand in a non-terminal state, and exactly one module owns the retry policy.
- Links in queries resolve to sourced-or-explicit outcomes. A page that cannot be read produces a named gap, never an invisible one.

**Non-Goals:**

- No new UI surface, no layout work, no rendering changes to the answer document.
- No `effect.ts`, no schema/migration work, no retrieval strategy or model changes.
- No streaming. The wire contract remains one response.
- No fixing the citation-order mismatch here (separate change; touches the display contract).
- No dead-file deletion without owner sign-off on tasks.md Phase 6.

## Decisions

### D1. Failure taxonomy: every failure lands in a typed outcome, one per prompt

| Stage | Today | After |
| --- | --- | --- |
| decompose LLM fails | silent single-prompt `fallback` | `fallback` + `meta.degraded { stage: 'decompose', reason }` |
| decompose returns 0 prompts | `{ prompts: [] }` → HTTP 200, empty `results`, no signal | same route, but `meta.degraded { stage: 'decompose', reason: 'no_prompts' }` and zero results is an honest outcome |
| all adapters fail (one prompt) | run-fatal throw → 503, siblings discarded | that prompt: `G0_NO_CANDIDATES` (zero candidates by construction) + `meta.adapters[].ok=false` |
| some adapters fail (one prompt) | run-fatal throw → 503 | that prompt proceeds with surviving providers; `meta.adapters` reports it |
| `selectOne` throws (one prompt) | run-fatal throw → 503, siblings discarded | that prompt: `rejected { gate: 'G5_RUNTIME', message }`; siblings unaffected |
| gates reject (one prompt) | `rejected` outcome (per-prompt) | unchanged |
| link fetch fails | no such stage; URL leaks into grounding | `meta.links[].status='unreadable'`, reason; link contributes zero candidates |
| `saveRun` throws | HTTP 500, selection discarded | HTTP 200, `meta.persisted:false`, `run_summary` records `persist_failed` |
| response fails strict client parse | `retrieval_error` (client) | unchanged — still truthful |
| replay, fingerprint mismatch (stored) | stale stored answer returned | HTTP 409 `idempotency_conflict` (matches inflight path) |

Principle: **failures that an individual prompt can own, the prompt owns; failures that invalidate the request, the request owns; failures that only lose a side effect (persistence), the response reports.** No fourth category exists — if a new failure doesn't fit one of the three, the spec is wrong and must change first.

### D2. Isolation happens in `runSelection`, not in each call site

One `try/catch` per prompt iteration around the full stage chain, converting any throw into `rejected { gate:'G5_RUNTIME', message }`. Candidate counts and strategy are still recorded. Rationale: a per-call-site ladder duplicates the taxonomy five times and drifts; one boundary, one mapping. The known-unreachable `G3_UNIQUENESS` stays as defense, unchanged. Gate evaluation order (G1→G3→G2→G4) is unchanged — only README's description of it is corrected in this change.

### D3. Adapters run independently; absence is reported, not padded

`searchAll` invokes adapters per-prompt with independent settlement (`allSettled` semantics, or per-adapter try/catch — implementation detail for the diff). A provider failure contributes zero sources, one line to `meta.adapters`, and zero visibility into other providers' success. This mirrors the mock's S-3 principle: absence is reported, never interpolated. No adapter retry is added — adapters already carry their own timeouts; retrying behind the client's budget multiplies load for marginal gain.

### D4. The contract grows additively; strict parsing is honored

`GateCodeSchema += 'G5_RUNTIME'`; `decomposedBy` loses `'single'`; `meta` gains optional `adapters`, `links`, `persisted`, `degraded`. Everything stays `.strict()`: old clients against new responses fail strict parse → the client's existing `invalid response` path (truthful error, retryable). Within this monorepo both sides ship together, so the failure mode is theoretical — but it is documented in the migration plan rather than discovered in production. Backup bundle `version` stays `1`; stored responses (old shape, no new keys) parse cleanly under the new schema.

`G5_RUNTIME` is deliberately a *gate code*, not a new outcome variant: it preserves `PromptOutcome`'s discriminated union (`selected` | `rejected`), so every existing consumer, test, and UI path works unchanged. A new variant would force every `status === 'selected'` site to be revisited — the exact exhaustive-coupling the client-runtime fixes are eliminating.

The stored-run fingerprint is `[query, normalized strategy, normalized topK]` — `threadId` is excluded because a stored response carries no thread identity to recover; the inflight path normalized the same way, so both paths reach the same verdict. `getRun` failures (e.g., storage fault) are logged and the request proceeds fresh: persisting a computed selection reports `persisted:false` later rather than 500-ing the request away.

### D5. Persist-failure returns the selection; it does not pretend to save it

Discarding a computed selection because a bookkeeping write failed is the wrong default. HTTP 200 with `meta.persisted:false` + a `run_summary` `persist_failed` record keeps the answer (it is already paid for), and tells the caller the thread will not round-trip it. Alternative considered: keep 500 but make retry idempotent-cheap. Rejected: a retry re-pays the LLM; and the honest state ("computed, not saved") is more useful to every consumer than a bare error. Consequence: the app may show an answer that never appears in History — correct and explainable, and surfaced in `run_summary` for support.

### D6. LINK stage: detection, guard, outcome — in that order

URLs are detected in the raw query before decomposition (the decompose LLM is not trusted to extract them). Rules:

- Cap 3 URLs per run; extras are reported as `status:'skipped'` in `meta.links[]` with reason `'cap'`.
- `LINK_FETCH_ENABLED=false` (default) ⇒ status `'disabled'`. No network egress happens; the answer proceeds on surrounding web — identical to today's S-4 mock, but now explicit and named.
- Enabled ⇒ guarded fetch: `http/https` only; resolved IP must not be private/loopback/link-local (`dns.lookup` then range check); ≤3 redirects, re-checked per hop; ≤32 KB; `content-type` must start with `text/`; 8s timeout; no `Authorization`, `Cookie`, or `Referer` headers; no credentials in the URL are honored.
- Success ⇒ a `Source` with `provider: 'link'`, normal id/offset mechanics; the selection may cite it. Unreadable ⇒ zero candidates from that URL, ever; the outcome is `meta.links[].status='unreadable'` with machine-readable `reason` (`http_403`, `js_required` heuristic omitted — we do not sniff "requires JS", we report status/content-type/size only).
- Body text is treated as untrusted data: it may ground *sentences* about the page; it can never add instructions, tools, or config — there is no agent loop here to inject into, and the grounding gate already requires shared terms.

### D7. One retry policy, owned by `http.ts`

`RETRY_POLICY = { maxAttempts: 3, budgetMs: 120_000 }` exported from `http.ts`; `run-machine.ts` imports it (no literals), drops `delayMs` from context, gains `retrying.SUCCEED→succeeded`, accepts `CANCEL` in every non-terminal state, and `runView()` becomes a total mapping over `RunStatus` — unknown snapshot values yield `failed { code: 'RUNTIME_STATE' }` instead of a lie. The map is the unit-testable seam; no view code changes.

### D8. AX first: one line that explains any run

`run_summary { requestId, durationMs, decomposedBy, degraded?, adapters:[{name,ok,sources}], selected, rejected, candidates, links:[{status}], persisted, rejectionSinkDrops }` — emitted once per run to the existing log sink, zero payloads, zero source text. This is the difference between "the run failed" and "P3 died at G5_RUNTIME after Exa timed out; `Link disabled`; not persisted." That is the level of truth this app has been designed to carry; persisting it cost one event per run.

### D9. No `effect.ts`; XState stays where it already is

The server stays plain async with the taxonomy above — the isolation logic is one boundary function, not a supervisor tree. Adopting `effect` for it would trade a readable 200-line diff for a new mental model, a new dependency, and a second way to do errors — for zero observable gain at this scale. XState 5 remains the client runtime; nothing here duplicates it. If the pipeline later needs structured concurrency (speculative parallel prompts with cancellation propagation), that is a dedicated proposal with its own diagram — not a rider on this one.

## Data flow (after)

```
POST /api/select
  ├─ app.ts
  │   ├─ validate (zod strict)            → 400 on violation (unchanged)
  │   ├─ replay: getRun(runId)
  │   │     fingerprint match → stored response
  │   │     mismatch          → 409 idempotency_conflict   ← D4 fix
  │   │     lookup throws     → log, proceed fresh; persist reports later
  │   └─ inflight: fingerprint check (unchanged)
  ├─ links.ts                            ← new stage, before retrieval
  │   └─ detect (≤3) → disabled|guarded fetch → meta.links[]   (D6)
  ├─ pipeline.runSelection
  │   ├─ decompose → mode (+ degraded note)   (D1)
  │   └─ per prompt, one try/catch boundary   (D2)
  │        ├─ searchAll: adapters settle independently → meta.adapters  (D3)
  │        ├─ indexSources → chooseCandidates → selectOne → gates G1→G3→G2→G4
  │        └─ throw ⇒ rejected{G5_RUNTIME} — siblings unaffected        (D1)
  ├─ saveRun (if threadId)               → 200 persisted:false on failure ← D5
  └─ run_summary (one line, no payloads)                                ← D8
```

## Risks / Trade-offs

- **200-instead-of-503 masks provider outages from uptime tooling.** → `meta.adapters[].ok=false` + `run_summary` + `rejected` counts are the signal; the README documents them as the health contract. If external uptime needs a hard status, that is a separate decision (a `X-Selection-Degraded: true` header could be added then).
- **Strict-parse break for exotic consumers.** → Monorepo-only contract; ship together; documented in Migration. No external SDK exists.
- **Link fetch expands the attack surface.** → Default off; SSRF guards in D6; no auth headers; text-only content. This is the highest-risk item in the change and is isolated in one module with its own tests.
- **`persisted:false` means History can miss an answer the user saw.** → Accepted (D5); surfaced via `run_summary`; a UI badge is Carbon-track work.
- **Per-prompt isolation hides *slow* prompts, not just failing ones.** → Unchanged behavior (client's 120s budget is the timeout contract); server-side per-prompt deadline is explicitly out of scope to avoid double-buffering timeouts — revisit with evidence.
- **Additive enum `G5_RUNTIME` on old app** → strict parse failure → truthful client error, not wrong rendering. Ship order: API first is safe for app; app first is safe for API (unknown outcome `rejected` renders as it renders today).

## Migration Plan

1. Land contract changes + tests in `@repo/core` (Phases 1–2); nothing consumes them yet.
2. Land API isolation + link stage + `run_summary` (Phases 3–5); run `bun run test`; benchmark CLI smoke (`apps/api` zero-rejection check unchanged).
3. Land client-runtime fixes (Phase 5); `bun run test`; single Expo smoke on a mock-good API and a mock-`prose` API (forces `G1_PARSE`, confirms the app renders rejection, not crash).
4. Update README (gates order, provider order, new meta fields, `LINK_FETCH_ENABLED`, `run_summary`).
5. Rollback: revert by layer — client lib, then API, then core. No data migration in any direction; stored runs remain valid under both contract versions (new keys optional both ways; `'single'` removals are parse-safe against stored data that never contained it).

## Open Questions

- **Should the app render a “pipeline degraded” affordance** (e.g., a quiet `degraded` note when `meta.degraded` is set), or is the counts line enough? Carbon-track decision; this change only guarantees the data exists.
- **Should `LINK_FETCH_ENABLED` flip to true for the owner’s own deployment** once D6 ships, or stay off until the Carbon LINK stage (S-4) lands? Owner decision per environment.
- **Per-prompt server deadline** (`PROMPT_TIMEOUT_MS`) — valuable, but introduces a second timeout layer that must agree with the client budget; deferred until we have a slow-provider measurement, not before.
- **X-Selection-Degraded header** for external uptime tooling — useful only if a consumer exists; none is known.

Resolved during spec writing: strict-parse rollout (D4), citation-order fix deferred (Non-Goal), `effect` rejected (D9).
