## 1. Engine service

- [ ] 1.1 `apps/engine/` — Python 3.12 package; `uv.lock` (sympy, pint, scipy, mpmath, fastapi, uvicorn, pytest); slim Dockerfile; no outbound network at runtime
- [ ] 1.2 AST whitelist module: no imports/dunders/unlisted attributes; `sympify` with restricted `locals`; rlimits (2s CPU, 256MB); read-only fs; no network; tests prove `unsafe_expression` and timeout paths
- [ ] 1.3 `GET /health` + `POST /api/engine` (`verify` / `compute` tasks); `ENGINE_TOKEN` bearer; versions in response; request-id logs; payload echo ≤4000 chars
- [ ] 1.4 `apps/api/src/engine.ts` — typed client; 10s `AbortSignal.timeout`; circuit breaker (3 failures → 30s); env `ENGINE_URL` / `ENGINE_TOKEN`; failure → `meta.degraded` note (`G6_ENGINE`), body shape unchanged
- [ ] 1.5 Post-selection verify orchestrator in `apps/api` behind `ENGINE_VERIFY=1`; annotate `derived[]` additively; gate refs/citations untouched; test asserts selected payloads byte-identical pre/post annotation

## 2. Verification tiers

- [ ] 2.1 Symbolic tier: `simplify(lhs - rhs) == 0` with 2s CPU budget; tier reported in meta
- [ ] 2.2 Sampled tier: fixed-seed 25-point locked set; tolerance 1e-9 (tunable via tasks review); failure reports witness (var, value)
- [ ] 2.3 Units tier: Pint; CODATA pinned; dimensional balance; mismatch reason string
- [ ] 2.4 Tier ordering with fall-through; ambiguity → `unchecked` (never `failed`); per-step tier tagged
- [ ] 2.5 Known-answer bank `apps/engine/tests/known_answers.json` — ≥40 Kreyszig-style items (integrals, derivatives, systems, unit conversions) with expected symbolic forms + versions
- [ ] 2.6 CI gate: bank fails on any dependency bump; bump PRs require bank updates signed by owner or revert

## 3. COMPUTED class

- [ ] 3.1 Eligibility: `math_complexity != 'none'` AND zero selected candidates for math sub-questions; sourced-variant pre-check runs first
- [ ] 3.2 `compute` task: engine-generated steps, each engine-checked; response `{ class, steps[]{latex,status} }`
- [ ] 3.3 Citation-free by construction: tests assert `consolidateSelections` unchanged; citation counts exclude COMPUTED; per design D8 payload shape
- [ ] 3.4 Engine down with zero evidence → not-found fallback; no partial/unlabeled steps can render (component test asserts)

## 4. Offline layers

- [ ] 4.1 `ThreadsRepository` interface + `ApiThreadsRepository` (today's behavior) behind `OFFLINE_V2` flag; `offline` state added to honest-states taxonomy
- [ ] 4.2 H2: expo-sqlite store — threads, answers, citations, source blocks (`sourceId + hash` keys); wholesale stale invalidation on reconnect
- [ ] 4.3 `SYNC_TURSO` flag (default off): embedded-replica/sync spike; dark until beta exit + device matrix
- [ ] 4.4 H3: opt-in draft mode; iOS 18+ Apple Foundation Models (`react-native-ai`), else llama.rn GGUF (user-initiated download, byte counts, cellular warning); spans labeled `UNVERIFIED — OFFLINE DRAFT` (render + VoiceOver + export); stored as `draft` rows excluded from citation maps
- [ ] 4.5 H4: Nerdamer subset; labeled `unverified-offline`; unsupported expressions defer to not-found, never approximate

## 5. Verification & gates

- [ ] 5.1 Golden tests: bank pass on clean lockfile; sandbox corpus; breaker cooldown; eligibility paths
- [ ] 5.2 Fixture check: `answer-surface-v2` consumes `derived[]` shapes exactly as contracted (D8)
- [ ] 5.3 Device pass with owner; `openspec archive math-engine` after sign-off
