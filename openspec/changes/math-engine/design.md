## Context

`answer-surface-v2` consumes labels and step statuses; this change produces them. Today there is no engine: math answers are prose + KaTeX typesetting of whatever the model wrote. The owner's decisions (2026-11-14, journaled): free/dev licenses only; server-side-only (client delivery cannot protect the engine); verify-mode spine with a labeled COMPUTED class; offline layers committed as "we're building this"; reuse from the six `stussysenik/math-*` repos at pattern level only. MathViz's FastAPI sidecar (`localhost:8100`) is the proven runtime shape.

Pipeline context (`packages/core/src/pipeline.ts`, `select.ts`): decompose → per-prompt gates → selection → `SelectResponse`. The core packages stay pure — no Python I/O, no network. Verification is an apps/api orchestrator post-processing step that annotates the response additively.

```text
apps/app (renderer)          apps/api (Hono/Bun :8787)            apps/engine (FastAPI :8100, private)
  renders labels  ◀────────  POST /answers (existing flow)
  from derived[]             decompose → gates → SelectResponse
                             verify: unit balance + symbolic/sampled identity
                             annotate response: derived[]          SymPy · Pint · scipy.constants · Z3
                             └── engine down? → UNVERIFIED,         · uv.lock pinned · no egress
                                 never an error                        · AST whitelist · rlimits · RO fs
GET /sources/:id/blocks ◀──  sanitized structured blocks (owned by answer-surface-v2's sanitizer path)
```

## Goals / Non-Goals

**Goals:** the steps that can be engine-checked, are — deterministically, with honest failure states; COMPUTED class ships labeled; storage and the verbatim contract untouched; the engine cannot execute arbitrary model-generated code; offline degrades truthfully. **Non-Goals:** KaTeX/WebView rendering; mhchem; keyboard; Option 1; Lean 4 (phase 3); chemistry beyond registered RDKit (phase 2); changing gates or citations.

## Decisions

**D1 — Sidecar topology.** `apps/engine/` (Python 3.12, uv.lock pinned: `sympy`, `pint`, `scipy`, `mpmath`, `z3-solver`, `fastapi`, `uvicorn[standard]`), Docker image, no public registry. Dev: `localhost:8100` alongside the API. Prod default: same private network as the API (Fly.io private app or Railway private service) — substrate finalized at rollout, not in this document. `apps/api/src/engine.ts`: typed client, `AbortSignal.timeout(10_000)`, shared `ENGINE_TOKEN` bearer, circuit breaker after 3 consecutive failures (30s cooldown) → calls return `unchecked`, never errors.

**D2 — packages/core stays pure.** No engine calls inside `runSelection`; the verify stage is an apps/api orchestrator step after selection, annotating the response with an additive, optional `derived` array. Contracts (`SelectResponse`) grow the field; absent field must parse as today (backward compatible; web and old builds unaffected).

**D3 — v1 verifier: three tiers, all deterministic.** (a) *Symbolic*: for identity-shaped claims `lhs = rhs` parsed from selected sentences, `simplify(sympify(lhs) - sympify(rhs)) == 0` within 2s CPU. (b) *Sampled*: fixed-seed deterministic evaluation of both sides over 25 points (integers 0, ±1, ±2, ±3, ½, ¼, π-ish fractions — locked list); all equal within `1e-9` → checked; any mismatch → failed; parse failure → unchecked. (c) *Units*: Pint-parses quantity sentences; dimensional balance across `lhs` → `rhs` → checked; mismatch → failed; unparseable → unchecked. Any engine error/exception at any tier degrades that claim to `unchecked` and records a degraded note in `meta.degraded` — the answer ships regardless.

**D4 — COMPUTED class (letter 2).** Eligibility: `math_complexity != 'none'` AND zero candidates selected for the decomposition's math sub-questions. Endpoint task `compute`: engine generates the full derivation steps itself (SymPy), checks every step, returns `{ class: 'computed', steps[], statuses[], latex[] }`. UI shows the labeled block; citations never attach; `consolidateSelections` never sees COMPUTED text as selections — the class rides in `derived[]`, outside the citation contract.

**D5 — Sandbox.** Every engine request passes an AST whitelist before evaluation: no imports; no dunder/attribute access except a whitelist map (`sympy` namespace: `solve`, `diff`, `integrate`, `simplify`, `expand`, `factor`, `limit`, `summation`, `Matrix`, `Eq`, `And`, `Or`, `assumptions`); `sympify` with `locals` restricted; no `eval`/`exec`; `resource` rlimits (2s CPU, 256MB, 0 open files beyond 3), read-only filesystem, dropped privileges, no outbound network. Violations reject with `{ok: false, error: 'unsafe_expression'}` — logged, never executed. This is security *and* determinism: identical inputs produce byte-identical status vectors.

**D6 — Determinism infrastructure.** `apps/engine/tests/known_answers.json` — Kreyszig-style bank (integrals, derivatives, systems, unit conversions), recorded with the expected symbolic form, engine version, and CODATA pin; CI gate: bank must pass on every change and on every dependency bump. No wall-clock, RNG without fixed seed, or network in engine output paths.

**D7 — License discipline.** `docs/math-engine.md` is normative. Phase 1 deps all permissive (SymPy/Pint/scipy/mpmath BSD · pytest MIT). Phase 2: RDKit + mendeleev (BSD/MIT) only; Giac/Open Babel only as separate processes behind the same HTTP boundary, never linked. Wolfram Engine and Wolfram|Alpha API are excluded by decision. Violations fail CI (image build asserts lockfile contains only the allowlisted set + transitive licenses check via a script; manual review signs the lockfile diff).

**D8 — Cross-change payload.** `derived[]: Array<{ class: 'computed' | 'verified', steps: Array<{ latex: string; status: 'unchecked' | 'checked' | 'failed'; citeIndex?: number }> }>`. `answer-surface-v2` renders; it never inspects SymPy. Step citations stay `citeIndex → sourceId → offset` — the 4.3 contract untouched.

**D9 — Offline layers.** H1: `ThreadsRepository` interface in `apps/app/lib/repository/` with `ApiThreadsRepository` (today's behavior) and `OfflineThreadsRepository` (H2) — UI consumes through the seam; the honest-states taxonomy gains `offline`. H2: expo-sqlite store (downloaded answers, threads, citations, source blocks cached per sourceId+hash) ships first; Turso embedded replica / `@tursodatabase/sync` stays behind `SYNC_TURSO` flag, re-evaluated when the beta exits (TS/Rust only today; conflict *detection*, no resolution) — device matrix testing required before default-on. H3: opt-in only; iOS 18+ → Apple Foundation Models via `react-native-ai` (zero download); else llama.rn with GGUF (user-initiated download, byte counts, cellular warning); mode labeled `UNVERIFIED — OFFLINE DRAFT`; no citation/verification claims ever; local model output never enters `selected[]` storage as-is (stored as `draft` rows, excluded from citation maps). H4: Nerdamer (Apache-2.0) for algebra subset (`solve`, `diff`, `integrate` ≤ simple classes), labeled `unverified`, client-side, never cached as engine-checked.

**D10 — Telemetry without honesty damage.** Engine latency/status aggregates logged to rejections sink with a new `G6_ENGINE` record type (non-blocking; for dashboards only); failures never flip gates, never rerank citations, never hide the answer.

## Risks / Trade-offs

- Symbolic check timeout on gnarly integrals → tier fallback (symbolic → sampled → unchecked); bank coverage bounds the blast radius; log-timeout metric.
- COMPUTED eligibility false positives (an answer exists in sources but extraction failed) → eligibility requires `math_complexity != 'none'` AND zero selected for math sub-questions; a `sourced` variant check runs first; false positives render as COMPUTED anyway (labeled, honest) — tuned via journal.
- Engine supply chain → pinned uv.lock + allowlist CI; re-sign lockfile on review.
- WebView memory (answer-surface D1) × 25 formulas → capped; engine caching unrelated; measure on device.
- H2 store drift vs server truth → cache rows carry `sourceId`/`hash`/`engineVersion`; on reconnect, stale rows invalidate wholesale (correctness > partial merge, offline is degraded by design).
- H3 quality (1–3B cannot cite) → strictly draft-labeled; never rendered with citation chrome.
- Sampled-check false negatives on conditional identities (e.g. `x>0` domain) → sample vectors exclude constrained domains; undecidable claims honestly degrade to `unchecked`, never to `failed`.

## Migration Plan

Engine ships shadow-first: page 1–2 rollout has `derived[]` absent-but-accepted by clients (both web and native tolerate its absence). apps/api gains the post-selection verify step behind `ENGINE_VERIFY=1`; rollback is deleting the env var — answers ship unannotated, exactly as today. apps/engine deploys independently; api degrades on engine failure by D1's breaker. H1 ships with the seam only; H2/H3/H4 each behind their own flags; each phase ends at its own device review.

## Open Questions

- Prod substrate: same-host sidecar vs private Fly app vs Railway — resolve at rollout (needs owner's infra preference).
- `math_complexity` hint origin: produced by decompose prompt change (LLM-tagged) vs deterministic source features — LLM-tagged v1 with safe `complex` default; deterministic check later.
- Whether the verify response rides inside the existing SSE stream or as a trailing event — implementation-time call, must not change render semantics.
- Tolerance calibration for sampled checks (1e-9 default) — tune with bank corpus at tasks time.
