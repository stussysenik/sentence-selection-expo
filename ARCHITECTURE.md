# ARCHITECTURE.md — what we are building

Role: the single append-only record of product and system architecture. New
decisions are appended as dated sections; earlier sections are never rewritten.
`DOCS.md` holds the decision queue and task ledger. `docs/architecture.md` is
the repo file-structure reference and is append-only from 2026-11-23.
`docs/journal.md` holds the dated execution record.

## 2026-11-23 — charter, system shape, frontend-first order

### What we are building

An evidence engine that turns any file or web search into verbatim,
citation-grade sentences with a replayable decision trace, exposed as one MCP
tool. Google organized information for humans; we organize evidence so an
institution can defend a claim. The model emits IDs, never prose.

The product is one system with three surfaces: the Next.js evidence workbench,
the Expo cross-platform app, and MCP clients. FILES and SEARCH are ingestion
adapters into one store. The writing feature inverts the pipeline: a draft
becomes claims, each claim becomes evidence, and the report carries a trace hash
per row.

```mermaid
flowchart TD
    subgraph SURFACES[Surfaces]
        WEB[Next workbench - primary]
        EXPO[Expo web and native]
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
        DOC[PDF, text, HTML]
        MEDIA[Image, audio, video]
        CODE[Code repo]
        WEBAD[Web search]
    end
    SURFACES --> HTTP
    SURFACES --> MCPS
    HTTP --> UNIT
    MCPS --> UNIT
    ADAPTERS --> UNIT
    UNIT --> LADDER
    LADDER --> GATES
    GATES --> MANIFEST
    CLAIMS --> LADDER
    MANIFEST --> STORE[(Drizzle / Turso)]
```

### Build order changed by owner decision

The owner directed that the web app, GUI, and cross-platform mobile surface come
first, so the "magic" upload interface exists before the engine beneath it.
This matches the house rule: functional visual first, honest loading and error
states, then the logic that makes the surface truthful. Fixtures are acceptable
in the first slice; fabricated success is not.

| Order | Slice | Outcome |
|---|---|---|
| 1 | Throwaway HTML mock plus screenshot | Owner sees the upload and evidence surface |
| 2 | Next.js workbench with Expo-aligned primitives | Operable upload on web and mobile web |
| 3 | Expo native upload screen | Same `@repo/ui` primitives on device |
| 4 | Evidence unit and gates | The UI becomes truthful |
| 5 | Adapters, index, ladder, claim audit, MCP | Engine depth |

### The magic upload interface

One drop zone accepts PDF, JPG, audio, MP4, HTML, text, and a code-repo URL.
Each accepted file becomes a card with its format noun, detected pointer type,
and honest state. Nothing is labelled "done" until a unit round-trips to its
source. The five states are idle, loading, success, empty with a coverage
receipt, and error with retry. Target floor is 48px; light theme is the base;
dark is a variant proved against it.

### Invariants to encode in types

Grilling pass on the planned model. A type is accepted only if it cannot
represent an invalid state, narrows through control flow, fails at compile time
when misused, and cannot be broken accidentally.

| Area | Type promise today | Gap | Concrete fix |
|---|---|---|---|
| Pointer | One object with optional offsets | A pointer with no offset, bbox, or timecode is representable | Discriminated union on `kind: 'text' \| 'region' \| 'time' \| 'ast'` with required fields per variant |
| Decision log | "Immutable" by comment | `DecisionEvent[]` can be mutated | `ReadonlyArray<Readonly<DecisionEvent>>`; append returns a new array |
| Model output | `string` | Prose is representable as a selection | Parse into `SelectedId` branded against the candidate ID set |
| Candidate | `string[]` | Rank and score are lost | `Candidate = { unitId, score, rank }` |
| Answer state | `null` or `undefined` states | Empty, coverage receipt, and transport error collapse | Discriminated union `AnswerState` with five variants |
| Tenant scope | Optional string | Omission can leak across tenants | Required branded `TenantId` from auth context, never from client input |
| Replay result | Boolean | No reason for a mismatch | `{ ok: true, traceHash } \| { ok: false, reason }` |
| Cost ceiling | `number` | Zero or negative rejects everything | Branded `CostCeiling` validated at construction |
| File format | `string` | Unknown formats reach adapters | Format-code union from the adapter registry |
| Manifest | Object literal | A missing field silently changes determinism | Zod schema with all ten fields required |

### Credentials

Read in `apps/api` only, from `.env.local` in development. Present by name:
`EXA_API_KEY`, `TAVILY_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`,
`NVIDIA_NIM_API_KEY`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`. No OCR or ASR
vendor key exists, so those modalities are local-first. No key value is written
into this file, the journal, MCP resources, or client bundles.
