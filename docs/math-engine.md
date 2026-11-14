# Math engine — reference (what, and by what rules)

Role: this file answers *what the answer engine computes with* and the licensing and safety rules that bind it. Decisions and their history live in `docs/journal.md`; the spec lives in `openspec/changes/answer-surface-v2/`.

## Owner decision (2026-11-14)

Free/dev-licensed tooling only. No paid production licenses. Server-side execution only; the app is a renderer (KaTeX + figures + interactions) and never ships computation.

## Service shape

```text
Expo app — renderer only (typed API calls, short-lived tokens)
      │
      ▼
apps/api (Hono/Bun) — auth, rate limits, quotas, corpus + citations
      │
      ▼
engine service (private) — FastAPI + pinned libs, in a private image
```

## Library register

| Library | License | Role | Notes |
|---|---|---|---|
| SymPy | BSD | Symbolic algebra/calculus, exact rationals, step verification (LLM narrates, SymPy proves) | Core. MathViz FastAPI sidecar pattern is the proven runtime shape. |
| Giac/Xcas (libgiac) | GPLv3+ | Heavier CAS: geometry, polynomial factoring, speed | Only as a separate process inside the service. Never linked into our code. |
| Z3 (`z3-solver`) | MIT | SMT verification tier: inequalities, constraint checks, "does this step follow" | Backs the VERIFIED badge. |
| Pint | BSD 3 | Units, dimensional analysis, conversions | Kills the #1 physics/eng error class. |
| scipy.constants | BSD | CODATA 2018/2022 physical constants | Pin the data version; cite which CODATA is used. |
| mpmath + `fractions` | BSD | Arbitrary precision, exact rational arithmetic | Default to exact types in verification code. |
| NumPy / SciPy | BSD | Numeric work | Core for science answers. |
| RDKit | BSD | Chemistry: molecules, SMILES, molar mass, properties | Phase 2. |
| mendeleev | MIT | Periodic table data | Pin the data file version. |
| Astropy | BSD | Astronomy constants/positions | Optional; add if astro questions ship. |
| Open Babel | GPL | Chemistry file-format conversions | Only as a separate service; reuse `passagemath-giac`-style patterns if Giac is needed — a GPL boundary must stay a process boundary. |
| Lean 4 + mathlib | Apache 2.0 | Formal proof verification tier | Phase 3, optional. Strongest VERIFIED badge; heavy. |
| math.js | Apache-2.0 | Offline basic math in the client | Optional fallback only. Not the engine; exposes whatever it computes. Client-side, so it is not IP and is not verification. |
| SageMath | GPL-family | Consolidated CAS | Rejected — too heavy, subsumes SymPy with nothing we need. |
| Wolfram Engine (Community Edition) | paid for production | — | Rejected for production — dev-license only; exploring output is not licensed. |
| Wolfram\|Alpha API | hosted, per-query fees + output-license terms | — | Rejected — cost and licensing friction on stored, cited answers. |

## Rules that bind the register

- No paid production licenses. Dev/eval licenses are never a dependency of shipped code.
- GPL code reaches us only across a process/service boundary, never as linked source.
- Engine and data versions are pinned in the image; containers rebuild only on deliberate bumps.
- LLM-generated SymPy passes an AST whitelist before exec: no imports, no dunder/attribute access, bounded recursion, timeouts, rlimits, read-only filesystem.
- Determinism is enforced by a known-answer bank (Kreyszig-style items) run as a CI gate — not by hope.
- Derived figures render server-side; the client receives SVG/PNG bytes only.
- Reuse from `stussysenik/math-*` repos is pattern-level (sidecar shape, prompt wording, gate vocabulary, invariant). No package imports across repos.

## Phases

1. SymPy + Pint + scipy.constants + Z3 — verify-mode only (LLM narrates, engines prove).
2. RDKit chemistry + Giac as separate-process CAS.
3. Lean 4 proof tier (optional, strongest VERIFIED).
