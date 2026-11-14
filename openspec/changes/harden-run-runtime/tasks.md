Red before green: every behavior below starts with a failing test (`bun run test`). No production change ships with its test written after. Tests run offline — mock adapters, mock LLM, fixture HTTP server only; no live Exa/Tavily/Gemini.

## 0. Owner sign-off on the change boundary

- [x] 0.1 Owner reviews `proposal.md` assumptions (monorepo-ships-together; 200-instead-of-503; link fetch default-off; `'single'` removal). Sign off or amend before any code.
- [x] 0.2 Owner confirms whether the two dead files (Phase 6) get deleted in this change or journaled as known issues. Resolved on the journal branch 2026-11-14: journaled as known issues, NOT deleted (see docs/journal.md); deletion is one commit away if the owner confirms.

## 1. Red: contract and pipeline tests that must fail today

- [x] 1.1 `packages/core/src/pipeline.test.ts` (extend): a prompt whose `selectOne` throws resolves `{ status:'rejected', gate:'G5_RUNTIME' }` while siblings resolve normally; response still assembled.
- [x] 1.2 `apps/api/src/adapters/index.test.ts` (new): one rejecting adapter contributes zero sources; run proceeds on the other; `meta.adapters` reflects mixed settlement.
- [x] 1.3 `apps/api/src/app.test.ts` (extend): stored run + mismatched fingerprint → 409; stored run + matching fingerprint → stored body; `saveRun`-throw path → 200 with `meta.persisted:false`.
- [x] 1.4 `packages/core/src/contracts.test.ts` (extend): `G5_RUNTIME` accepted; `decomposedBy` rejects `'single'`; stored legacy response (no new meta keys) parses clean.
- [x] 1.5 `packages/core/src/pipeline.test.ts`: `decompose` throw path emits `decomposedBy:'fallback'` and `meta.degraded { stage:'decompose', reason }`; zero-prompt decomposition emits `reason:'no_prompts'`.
- [x] 1.6 `packages/core/src/pipeline.test.ts`: rejection sink blocked/full → rejections dropped, loop continues, `run_summary.rejectionSinkDrops` > 0.
- [x] 1.7 `apps/api/src/links.test.ts` (new, fixture server): detects 4 URLs → first 3 resolve, 4th `skipped`; flag unset → all `disabled`, no egress; `127.0.0.1` target → `unreadable/blocked_address`, no TCP dial; `>32 KB` body → `too_large`; redirect to private range refused; `text/*` success → `provider:'link'` source; diagnostics contain statuses, no body text.
- [x] 1.8 `apps/app/lib/run-machine.test.ts` (new or extend): `retrying.SUCCEED→succeeded`; `CANCEL` accepted from `failed`; `runView` unknown value → `RUNTIME_STATE` failed view; no literal `3` in `apps/app/lib` outside `http.ts`.
- [x] 1.9 `apps/app/components/ui/toast.test.tsx` or extract `nextToastId` pure function test: same-batch enqueues receive distinct ids.
- [x] 1.10 `apps/app/app/sources.tsx` — no `runId` ⇒ retry control absent (logic extract or RNTL; if harness friction, assert at the pure gate function level).

## 2. Green: contract layer

- [x] 2.1 `types.ts`: add `G5_RUNTIME`; drop `'single'`; add optional `AdapterReport`, `LinkOutcome`, `PersistResult`, `DegradedNote` types.
- [x] 2.2 `contracts.ts`: extend `GateCodeSchema`, `decomposedBy`, and `meta` (optional `adapters`, `links`, `persisted`, `degraded`); keep every object `.strict()`.
- [x] 2.3 Correct `README.md` gates table (G1→G3→G2→G4 as implemented) and provider auto-order (`LLM_API_KEY` checked first).

## 3. Green: pipeline isolation

- [x] 3.1 `pipeline.ts`: one try/catch boundary per prompt; map any throw → `G5_RUNTIME` outcome with truncated message; preserve candidates/strategy fields; no sibling cancellation.
- [x] 3.2 `pipeline.ts` / `rejections.ts`: bounded sink (cap, drop policy, drop counter); remove inline `await` from the prompt loop.
- [x] 3.3 `pipeline.ts`: build `meta.adapters` from per-prompt settlement; build `meta.degraded` on fallback paths; emit one `run_summary` (no payloads) via the log sink.

## 4. Green: LINK stage

- [x] 4.1 `apps/api/src/links.ts` (new): raw-query URL detection, cap 3; statuses `disabled|skipped|unreadable|timeout|too_large|bad_content_type|ok`; guarded fetch per design D6 (scheme, DNS-pinned IP range check per redirect hop, ≤3 redirects, ≤32 KB, `text/*`, 8s, no credentials/cookies/auth headers).
- [x] 4.2 `apps/api/src/config.ts`: `LINK_FETCH_ENABLED` (default false), `LINK_TIMEOUT_MS` (default 8000), `LINK_MAX_BYTES` (default 32768); zod-validated.
- [x] 4.3 `apps/api/src/app.ts`: invoke `links.ts` before retrieval; merge `meta.links` into the response; pass `provider:'link'` sources into indexing when fetch ok.

## 5. Green: app shell and API entry

- [x] 5.1 `apps/api/src/app.ts`: stored-run path enforces fingerprint → 409; `saveRun` catch → 200 + `meta.persisted:false` + `persist_failed` in `run_summary`.
- [x] 5.2 `apps/app/lib/http.ts`: export `RETRY_POLICY`; use it internally (no literals).
- [x] 5.3 `apps/app/lib/run-machine.ts`: import `RETRY_POLICY`; drop `delayMs`; add `retrying.SUCCEED→succeeded`; `CANCEL` from every non-terminal state; `runView` total mapping.
- [x] 5.4 `apps/app/lib/connection.tsx`: typed event union; full jitter on backoff.
- [x] 5.5 `apps/app/components/ui/toast.tsx`: monotonic id per enqueue.
- [x] 5.6 `apps/app/app/sources.tsx`: no `runId` ⇒ no retry control, no retry tick.

## 6. Owner-gated cleanup (from 0.2)

- [x] 6.1 Delete `apps/app/components/top-composer-dock.tsx` (unused). Journaled as known issue 2026-11-14; file stays tracked, not deleted (owner had not confirmed deletion).
- [x] 6.2 Delete `apps/app/components/empty-document.tsx` (native; unreachable) or journal it in place. Journaled in place 2026-11-14; file stays tracked, not deleted.

## 7. Diagnostics and docs

- [x] 7.1 `README.md`: document `meta.adapters`, `meta.links`, `meta.persisted`, `meta.degraded`, `run_summary`, `LINK_FETCH_ENABLED`; remove README's incorrect retry/provider claims.
- [x] 7.2 `docs/journal.md`: append entry linking this change and the audit findings it closes.

## 8. Verify

- [x] 8.1 `bun run test` — all green, including the Phase 1 reds now passing.
- [x] 8.2 Benchmark CLI smoke: zero-rejection + min-candidates output unchanged on the mock corpus.
- [x] 8.3 Mock runs verified: HTTP 200 with per-prompt rejections render safely (schema-parsed); mock-`good` path unchanged (benchmark winner identical, 0 rejected); live curl smoke confirmed `links[].status:'disabled'`, `[run_summary]` emitted, no egress. Expo visual pass on the review device deferred to the owner (no UI unchanged in this change).
- [x] 8.4 Review gate, three passes: spec compliance → code quality → domain integrity (G1→G3→G2→G4 order, contract additive-ness, no model prose, no `effect`). Ran 2026-11-14 with parallel fresh-context Standards + Spec reviewers; Spec failed twice (degraded coverage, run_summary URLs) — fixed and re-verified (90/90); see docs/journal.md and the archived change.

## Known issues intentionally not fixed here (journal, not this diff)

- Citation order (selection order) vs `sources[]` (id-sorted) mismatch — display contract decision, separate change.
- Web/native `sources` parity; silent persistence failures in `history-adapter.ts` / `thread-list-adapter.ts` — Carbon-track decision.
- Web connection surfacing (offline banner) — designed under the Carbon shell; not added here.
- Server-side per-prompt deadline — deferred; see design Open Questions.
