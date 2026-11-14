## 1. Engine service

- [x] 1.1 `apps/engine/` — Python package (runtime 3.13.5 over the 3.12 floor); `uv.lock` (sympy, pint, mpmath, fastapi, uvicorn, pytest — scipy deferred, disk); slim non-root Dockerfile; no outbound network at runtime
- [x] 1.2 AST whitelist module: no imports/dunders/unlisted attributes; `sympify`/`parse_expr` with restricted validation; rlimits (2s CPU, 512MB, 64 fds); read-only fs; no network; tests prove `unsafe_expression` and timeout paths
- [x] 1.3 `GET /health` + `POST /api/engine` (`verify` / `compute` tasks); `ENGINE_TOKEN` bearer (fail-closed 503/401); versions in response; request-id logs; payload never logged (rejection `raw` capped at 4000 chars)
- [x] 1.4 `apps/api/src/engine.ts` — typed client; 10s `AbortSignal.timeout`; circuit breaker (3 failures → 30s); env `ENGINE_URL` / `ENGINE_TOKEN`; failure → `meta.degraded` note (`G6_ENGINE`), body shape unchanged
- [x] 1.5 Post-selection verify orchestrator in `apps/api` behind `ENGINE_VERIFY=1`; annotate `derived[]` additively; gate refs/citations untouched; test asserts selected payloads byte-identical pre/post annotation

## 2. Verification tiers

- [x] 2.1 Symbolic tier: `simplify(lhs - rhs) == 0` with 2s CPU budget; tier reported in meta
- [x] 2.2 Sampled tier: fixed-seed locked assignment grid (10 single-var points; ≤8 assignments over {1/2,1,2,3} multi-symbol; supersedes the 25-point set — soundness); tolerance 1e-9; branch-cut/pole points skipped; failure reports witness (var, value)
- [x] 2.3 Units tier: Pint; CODATA pinned; dimensional balance; mismatch reason string; charset+length gate on quantity strings
- [x] 2.4 Tier ordering with fall-through; ambiguity → `unchecked` (never `failed`); per-step tier tagged; tri-state `is_zero`
- [x] 2.5 Known-answer bank `apps/engine/tests/known_answers.json` — 64 items (34 identities, 11 unit conversions, 19 compute: 5 solve / 7 diff / 7 integrate) with expected forms + versions; systems deferred (v1 is single-equation solve) — journal 2026-11-14
- [x] 2.6 CI gate: `.github/workflows/ci.yml` `engine` job replays the bank (`uv sync --frozen` + `uv run pytest tests/ -q`) on every push/PR; bump PRs need the bank green or a revert

## 3. COMPUTED class

- [ ] 3.1 Eligibility: `math_complexity != 'none'` AND zero selected candidates for math sub-questions; sourced-variant pre-check runs first — **v1 approximation shipped: query-parses-as-supported-compute-pattern AND zero selected (math_complexity hint unwired — decompose does not emit it; Open Question, owner to rule)**
- [x] 3.2 `compute` task: engine-generated steps, each engine-checked (antiderivatives differentiated back; solve back-substituted; tri-state); response `{ class, steps[]{latex,status} }`
- [x] 3.3 Citation-free by construction: tests assert `consolidateSelections` unchanged; citation counts exclude COMPUTED; per design D8 payload shape
- [ ] 3.4 Engine down with zero evidence → not-found fallback; no partial/unlabeled steps can render (API sets class+label atomically so an UNLABELED COMPUTED block can never be emitted; the not-found render itself is slice 3)

## 4. Offline layers

- [ ] 4.1 `ThreadsRepository` interface + `ApiThreadsRepository` (today's behavior) behind `OFFLINE_V2` flag; `offline` state added to honest-states taxonomy
- [ ] 4.2 H2: expo-sqlite store — threads, answers, citations, source blocks (`sourceId + hash` keys); wholesale stale invalidation on reconnect
- [ ] 4.3 `SYNC_TURSO` flag (default off): embedded-replica/sync spike; dark until beta exit + device matrix
- [ ] 4.4 H3: opt-in draft mode; iOS 18+ Apple Foundation Models (`react-native-ai`), else llama.rn GGUF (user-initiated download, byte counts, cellular warning); spans labeled `UNVERIFIED — OFFLINE DRAFT` (render + VoiceOver + export); stored as `draft` rows excluded from citation maps
- [ ] 4.5 H4: Nerdamer subset; labeled `unverified-offline`; unsupported expressions defer to not-found, never approximate

## 5. Verification & gates

- [x] 5.1 Golden tests: bank pass on clean lockfile; sandbox corpus; breaker cooldown; eligibility paths
- [x] 5.2 Fixture check: `answer-surface-v2` consumes `derived[]` shapes exactly as contracted (D8)
- [ ] 5.3 Device pass with owner; `openspec archive math-engine` after sign-off
