## Context

The repository already has a deterministic text pipeline in `@repo/core` (decompose, index, rank, select, gates, consolidate), a Hono API on Bun with Drizzle/Turso storage, a Next.js web app, an Expo native app, and a Tamagui shared UI package. The product thesis in `docs/product-thesis.md` calls for a format-agnostic evidence engine with replayable proof, an inverted claim-audit path, and an MCP surface. `.env.local` supplies search (`EXA_API_KEY`, `TAVILY_API_KEY`), LLM (`GEMINI_API_KEY`, `GROQ_API_KEY`, `NVIDIA_NIM_API_KEY`), and storage (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`) credentials; it is gitignored. No OCR or ASR vendor key exists, so those modalities begin local-first.

External signals fetched 2026-11-23: YC Winter 2027 asks for typed decisions instead of generated text and verifiable rewards; Stanford RegLab measured >17% hallucination in paid legal AI tools; Gartner calls AI governance an emerging market; Exa already sells grounded web search.

```mermaid
flowchart TD
    subgraph CLIENTS[Surfaces]
        WEB[Next evidence workbench]
        NATIVE[Expo native]
        MCP[MCP client]
    end
    subgraph EDGE[apps/api - Hono on Bun]
        HTTP[Typed routes]
        MCPS[MCP server]
    end
    subgraph PURE[@repo/core - no I/O]
        UNIT[Evidence unit]
        LADDER[Cheap-first ladder]
        GATES[Context and coverage gates]
        MANIFEST[Manifest and replay]
        CLAIMS[Claim decomposition]
    end
    subgraph ADAPTERS[packages/adapters - local first]
        PDF[PDF and text]
        OCR[Image OCR]
        ASR[Audio and video]
        CODE[Code repo and HTML]
        WEBAD[Web search]
    end
    subgraph STORE[Persistence]
        INDEX[Hybrid index]
        EVENTS[Decision event log]
        TURSO[(Drizzle / Turso)]
    end
    CLIENTS --> HTTP
    CLIENTS --> MCPS
    HTTP --> UNIT
    MCPS --> UNIT
    ADAPTERS --> UNIT
    UNIT --> INDEX
    INDEX --> LADDER
    LADDER --> GATES
    GATES --> MANIFEST
    CLAIMS --> LADDER
    MANIFEST --> EVENTS
    EVENTS --> TURSO
    HTTP --> EVENTS
```

## Goals / Non-Goals

**Goals**

- One evidence unit shape across every format, with a lossless pointer and source version.
- Deterministic selection with a manifest and replay that a customer can run.
- Context, coverage, and negation gates that make ungrounded answers impossible.
- The inverted claim-audit path for drafts.
- One MCP surface sharing the same core as HTTP.
- Offline golden set, measured hallucination rate, and a cost-per-query gate.
- All credentials server-side.

**Non-Goals**

- Training or fine-tuning a model in this change.
- Building a vector database from scratch; use an embedded/local index first.
- Paid OCR/ASR integration before local quality is measured.
- Launching the ad-funded free tier; the trust boundary is enforced, monetisation is later.
- Migrating existing Expo screens to the new UI.
- Changing `selection-pipeline`, `client-runtime`, or `link-in-query` contracts.

## Decisions

**D1 — Where the engine lives.** `@repo/core` stays pure: unit model, ladder, gates, manifest, replay, claim decomposition. `packages/adapters` owns all format I/O. `apps/api` owns Hono, MCP, and persistence. Alternative rejected: putting parsers in core, which would break its no-I/O rule and make the pipeline untestable offline.

**D2 — Unit identity.** `unit_id = hash(source_bytes) + ":" + ordinal`. Re-ingest is idempotent by construction. Pointer carries char range, timecode, bounding box, or AST range plus `sourceVersion` and `capturedAt`. Alternative rejected: random UUIDs, which break replay after re-ingest.

**D3 — Local first, paid fallback.** PDF and text use local parsers. Images use Tesseract. Audio and video use local Whisper plus `ffmpeg`. A paid service is used only when a golden-set case fails local quality, and the fallback is recorded in the manifest. No OCR/ASR key exists today, so this is also the only workable path.

**D4 — Cheap-first ladder.** Lexical → vector → rerank → constrained ID decode → gates. Escalation is driven by gate failure, not by habit. Prefill dominates cost because the model emits one ID, so prompt-prefix caching and candidate packing come before decoding optimizations.

**D5 — Gates as the product.** Membership, uniqueness, grounding, offsets, context negation, and coverage. A coverage receipt is a first-class output, distinct from an empty state or a transport error. The golden set is the spec for these gates.

**D6 — Claim audit is the inverted pipeline.** Draft → atomic claims → per-claim evidence → report. Each claim carries its own trace hash so a reviewer can replay one row, not the whole run. This is the student and general-writing feature.

**D7 — MCP mirrors HTTP.** Both call the same core functions. Same question, same scope, same answer ID and trace hash. Evidence units are exposed as MCP resources with pointers but no secrets.

**D8 — Frontend shape.** `apps/web` gains three routes: `/files`, `/search`, `/audit`. Page layout stays in the web app; evidence card, citation chip, status line, and coverage receipt come from `@repo/ui`. All five states render visible text from `FEEDBACK_STATES`. Ads, when introduced, render only in a slot outside the evidence panel.

**D9 — Credential boundary.** Secrets are read in `apps/api` only, from `.env.local` in development and the host environment in production. `.env.example` gains `GEMINI_API_KEY` (present in `.env.local`, absent in the example). Client bundles and MCP payloads are scanned in tests.

**D10 — Verification before scale.** Golden set runs offline with fixed fixtures and repeatable counts. Cost per answered query is recorded per stage. A paid escalation above the configured ceiling is rejected. Every phase commits only after `pnpm verify` is green and a dated journal entry exists.

**D11 — Frontend first, by owner direction.** The magic upload interface is built before the engine: throwaway HTML mock and screenshot, then the Next.js workbench, then the Expo cross-platform upload screen, then the unit model, gates, adapters, and the rest. Fixtures are acceptable in the first slice; fabricated success is not. This reverses the order in the original proposal and follows the house rule that a surface which is the product ships operably before the logic beneath it.

## Frontend design

| Route | Primary control | Evidence view | State text |
|---|---|---|---|
| `/files` | Artifact upload and scope picker | Evidence card with source version and pointer | Ready, Loading, Done, coverage receipt, Action failed |
| `/search` | Query plus web scope toggle | Same citation chip as FILES | Same five states |
| `/audit` | Draft paste and claim list | Per-claim supported or unsupported rows | One trace hash per row |

Shared primitives in `@repo/ui`: `EvidenceCard`, `CitationChip`, `StatusLine`, `CoverageReceipt`, `ClaimRow`. The 60/30/10 split is evidence (60), controls (30), state (10). Target floor is 48px from the interaction foundation. Reduced motion uses the mirrored Carbon durations.

```mermaid
sequenceDiagram
    participant U as User
    participant W as Next workbench
    participant A as Hono API
    participant C as @repo/core
    participant AD as Local adapter
    U->>W: Upload file or paste draft
    W->>A: POST /api/ingest or /api/audit
    A->>AD: Parse to evidence units
    AD-->>A: Units with pointers and versions
    A->>C: Select or audit with scope
    C-->>A: Answer or report with trace hashes
    A-->>W: Typed response
    W-->>U: Evidence card or claim rows
```

## Backend design

`apps/api/src/app.ts` keeps existing routes unchanged and adds `/api/ingest`, `/api/audit`, `/api/replay`, plus `/api/evidence/[id]`. `apps/api/src/mcp/` registers the five tools and the evidence resource template. Drizzle schema gains `sources`, `units`, `decisions`, `gate_results`, and `traces` tables; Turso remains the only hosted writer. The event log is append-only; the answer is a fold.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Lexical: query
    Lexical --> Vector: gate failed
    Lexical --> Done: gate passed
    Vector --> Rerank: still unresolved
    Rerank --> Decode: still unresolved
    Decode --> Done: gates pass
    Vector --> Coverage: scope exhausted
    Rerank --> Coverage: scope exhausted
    Decode --> Coverage: gates fail
    Coverage --> [*]
    Done --> [*]
```

## Risks / Trade-offs

- **Local OCR/ASR quality** → golden-set threshold decides; no paid key is invented; record the gap honestly.
- **Vector index dependency** → start with an embedded local index; do not introduce a hosted vector service in this change.
- **Turso schema growth** → additive migrations only; no destructive migration, no rewrite of existing rows.
- **Claim decomposition quality** → a bad claim split produces a bad report; golden set includes drafting traps.
- **Cost ceiling** → a too-low ceiling stops at lexical and reduces recall; publish the measured trade-off.
- **Session budget** → deliver in small verified phases; `docs/product-thesis.md` is the handoff.

## Migration Plan

- **P0 Plan** — this change; `openspec validate`; commit.
- **P1 Unit model** — evidence unit, pointer, version, timestamp, content hash, event fold; contract tests; commit.
- **P2 Gates and replay** — context, coverage, negation gates; manifest; `replay`; golden set v1; commit.
- **P3 Local adapters** — PDF, text, Markdown, HTML, image OCR, audio, video, code repo; commit.
- **P4 Index and ladder** — hybrid index, sharding, cheap-first escalation, cost metric; commit.
- **P5 Claim audit** — inverted path and report; commit.
- **P6 MCP and API** — tools, resources, routes, credential boundary tests; commit.
- **P7 Workbench UI** — three routes and shared primitives; screenshot proof; commit.
- **P8 Close** — `pnpm verify`, openSpec validation, README and journal; commit. Archiving stays an owner gate.

Rollback is per phase commit; no data migration requires a destructive step.

## Open Questions

- Does the owner want the free tier built in this change or after the B2B wedge?
- Which model revision is pinned in the first manifest? `.env.local` has three LLM keys.
- Is the first gold set legal-domain or general-writing?
- Which vector index library is acceptable locally?
- Does the Expo native app need the new surfaces, or only the existing screens?
