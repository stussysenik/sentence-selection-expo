## Why

Retrieval alone cannot answer derivation — a trustworthy math/science answer needs symbolic engines that prove the steps, not prose asserting them. Owner decisions, 2026-11-14: adaptive surface; SymPy-class open-source tooling; server-side-only after the IP analysis (client-side delivery cannot protect the engine); free/dev licenses only — no paid production licenses; "we're building this" including offline layers. The six `stussysenik/math-*` repos proved the patterns (sidecar shape, prompt wording, gate taxonomy, the invariant) without shipping an integrated product; this change ports the patterns into this repository's pipeline.

## What Changes

1. **New private engine service (sidecar)** — FastAPI + SymPy core, called only by `apps/api`; private image, auth token, never a public package. Runtime topology deferred to design (docs-checked); the MathViz FastAPI sidecar (`localhost:8100`) is the proven shape.
2. **Verify-mode spine (letter 2)** — LLM narrates; engines prove. The existing decompose → gate-select flow selects sentences; the engine checks the derivation steps (equivalence, unit balance, constant sanity) attached to those steps. Every derived step carries a citation chip (evidence) **and** a verification status; failure is presented inline, never silently rendered as checked.
3. **COMPUTED answer class (letter 2, closes decision 2)** — when a query is pure computation with zero usable retrieved evidence, the surface renders a separated block labeled `COMPUTED — DERIVED, NOT FROM YOUR SOURCES`: steps engine-proven, no citation chips, never presented as sourced. A remains the spine whenever evidence exists.
4. **Sandbox + determinism** — LLM-generated SymPy passes an AST whitelist before exec (no imports, no dunder/attribute access); rlimits, read-only filesystem, timeouts, pinned engine and data versions, deterministic seeds. Known-answer bank (Kreyszig-style items) runs as a CI gate. Engine-versioned cache keys where caching is used.
5. **License discipline (register: `docs/math-engine.md`, normative)** — free/dev licenses only: SymPy (BSD), Pint (BSD 3, units), scipy.constants (CODATA, pinned), mpmath/`fractions` (exact arithmetic), Z3 (MIT, inequality/constraint verification), NumPy/SciPy (BSD). RDKit (BSD) + mendeleev (MIT) in phase 2 as a separate-process CAS addition (Giac/Xcas, GPLv3 — process boundary only). Wolfram Engine / Wolfram|Alpha API rejected (production license paid; citation republishing terms). Lean 4 + mathlib (Apache 2.0) optional phase 3. Nothing imports across repos.
6. **Offline layers (owner committed 2026-11-14 — "we're building this")** — H1: `ThreadsRepository` seam + offline entry in the honest-states taxonomy (rides with `answer-surface-v2`'s `evidence-states`). H2: Turso embedded replica / `@tursodatabase/sync` (public beta; TS/Rust; conflict *detection* only — no resolution yet; feasibility gate in design) or expo-sqlite cache. H3: opt-in local LLM *draft mode* — llama.rn (llama.cpp/GGUF) or react-native-executorch, or Apple Foundation Models via `react-native-ai` (iOS 18+, no download) — labeled `UNVERIFIED — OFFLINE DRAFT`, never writing citations or verification claims. H4: client CAS subset (nerdamer Apache-2.0 / Algebrite MIT) for basic algebra offline, labeled unverified. Hard boundary: the verbatim promise is server-truth; offline is degraded and labeled, never a fidelity claim.
7. **Reuse rule** — pattern-level only from the six math repos (MathViz sidecar contract shape; math-chat 5-prompt wording; math-inference's invariant "LLMs are never in the verification path; symbolic engines are the sole ground truth" + gate taxonomy; KaTeX config from zig-elixir-math-katex). No package imports across repos; math-inference stays an unfinished scaffold, not a dependency.

## Capabilities

### New Capabilities

- `math-engine-service`: sidecar API contract (request/response shape, timeouts, degrade behavior), AST-whitelist sandbox, pinned engine/data versions, private deploy + auth between `apps/api` and the engine, engine health/degradation as an honest run state.
- `step-verification`: the verify stage in the pipeline — what gets checked, status taxonomy (`unchecked | checked | failed`), honest failure handling, known-answer bank CI gate, engine-versioned caching.
- `computed-answer-class`: eligibility rule (zero usable evidence), labeled block contract (`COMPUTED — DERIVED, NOT FROM YOUR SOURCES`), engine-proven step payload, citation-free by construction.
- `offline-threads`: repository seam (H1), local persistence (H2), opt-in local-LLM draft mode (H3), client CAS subset (H4), offline state + labeling; each phase separately reviewable.

### Modified Capabilities

- None. The selection pipeline is untouched; verification consumes its outputs without changing gate outcomes. `consolidateSelections` and the verbatim contract are untouched (4.3 intact).

## Impact

- New `apps/engine` (or `services/engine`) package — Python sidecar + its CI (known-answer bank, sandbox tests: import/dunder rejection).
- `apps/api/src/llm.ts`, `pipeline.ts` (selection flow) — verify stage hook after selection; request budgets unchanged; engine failures degrade to `UNVERIFIED`, never to blocked answers.
- `apps/api/package.json` — engine client; no new heavy JS deps (JSON over HTTP).
- `apps/app` — `ThreadsRepository` seam + (H2–H4) later phases; H3 adds opt-in model download UI with byte counts and cellular warning.
- `docs/math-engine.md` — normative license register; `docs/journal.md` — decision trail.
- Devices (adopt-carbon-interface 8.2/8.3/8.5) unaffected; KaTeX renderer choice deferred to design.

## Out of Scope

- Lean 4 formally-proven badge (phase 3, optional).
- Chemistry at full depth (RDKit beyond basics), Wolfram anything, mhchem, plotting/figure generation beyond the `figure-provenance` payload shape.
- Composer math keyboard (decision 3), Option 1 (indexSources filter), KaTeX renderer — all pending in `answer-surface-v2`.
