## Build record 2026-11-25

Landed this session, verified by `pnpm typecheck`, `pnpm lint`, `pnpm test`
(283 pass) and `pnpm build:web`:

- `@repo/core/src/evidence`: pointer-bearing units, content-hash unit ids,
  append-only decision events, fold, replay verifier, determinism manifest,
  golden set v1, and pointer/offset/context/coverage gates.
- `apps/api/src/ingest`: one registry with seven adapters. PDF via `pdftotext`,
  images via `tesseract` TSV with bounding boxes, HTML via DOM paths, text and
  code via offsets and line ranges, audio/video via transcript sidecars.
- `apps/api/src/ingest/routes.ts`: `/api/formats`, `/api/ingest`,
  `/api/evidence/:id`, `/api/replay`. Evidence store is in-memory and says so.
- Upload UI is now real: file picker and drag/drop, honest states, no demo
  cards; the existing evidence-card and ad-slot shape is unchanged.

Deviations from this ledger: types live in `packages/core/src/evidence` rather
than `contracts.ts`, and adapters live in `apps/api/src/ingest` rather than a new
`packages/adapters`, matching the repo's existing I/O boundary. Audio and video
use transcript sidecars because no local ASR model is installed.

## Build record 2026-11-25, second slice

Verified by `pnpm typecheck`, `pnpm lint`, `pnpm test` (298 pass), plus live
curl and MCP stdio handshake against the running API.

- Three additive Drizzle tables (`evidence_sources`, `evidence_units`,
  `decision_traces`) with migration `0002_silent_hulk.sql`. Unit and trace keys
  are namespaced by tenant so two tenants can hold identical content.
- `apps/api/src/db/evidence-repo.ts` owns save/get/list for evidence and traces.
  `/api/ingest`, `/api/sources`, `/api/evidence/:id`, `/api/replay` and
  `/api/audit` use the database when configured, in-memory otherwise.
- Claim audit in `@repo/core/src/evidence/audit.ts`: draft → stable claims →
  supported, unsupported or uncertain rows with a coverage receipt and a trace.
- `apps/api/src/mcp/server.ts` implements a stdio JSON-RPC MCP server with five
  tools; `main.ts` is the entry point. Live handshake returned initialize,
  tools/list and a verified `verify_answer` result.

Deviations: tenant ids are validated strings, not branded `TenantId` types;
code pointers are line ranges, not AST ranges; audio/video remain sidecar-only
because no local ASR model is installed.

## Build record 2026-11-25, third slice

- `@huggingface/transformers` pinned in `apps/api`; `onnxruntime-node` and
  `protobufjs` approved in `pnpm-workspace.yaml`. Whisper tiny.en loads lazily
  and runs locally — no media leaves the machine.
- `apps/api/src/ingest/asr.ts` decodes media to 16 kHz mono PCM with `ffmpeg`
  and transcribes with chunk timecodes. Sidecars still take precedence; a
  failure returns `asr-unavailable` with zero units.
- `pnpm asr:golden` generated a known sentence with `say`, transcribed it, and
  scored 0.83 against expected terms (pass threshold 0.6).
- `apps/api/src/metering.ts` adds `meta.cost` and a `[cost_summary]` line per
  selection, with configurable per-million prices and `estimated: true`.
- Billed-usage path added: `CompleteInput.onUsage` carries provider token
  counts, `apps/api/src/llm.ts` normalizes OpenAI and Gemini usage shapes, and
  `measureCost` prefers those counts over the character estimate. 5.5 ticked.

## 0. Plan (P0)

- [ ] 0.1 Read `docs/product-thesis.md`, root `ARCHITECTURE.md`, and the existing `@repo/core` pipeline
- [ ] 0.2 Create proposal, eight delta specs, design, and this task ledger
- [ ] 0.3 Validate the change with `openspec validate build-evidence-engine`
- [ ] 0.4 Append the P0 journal entry and commit

## 1. Magic upload interface first (P1) — owner direction

- [x] 1.1 Target-first wireframe: Next web app primary, Expo web and native as the cross-platform variant; light theme base
- [x] 1.2 Throwaway HTML mock at `docs/mocks/2026-11-23-magic-upload/mock.html` with three variants and `shot-a.png`, `shot-b.png`, `shot-c.png`; not imported by any app
- [ ] 1.3 Owner review of the mock screenshot before production code moves
- [ ] 1.4 Next.js drop zone accepting PDF, JPG, audio, MP4, HTML, text, and a code-repo URL with a format-code union
- [ ] 1.5 File cards with format noun, detected pointer type, and the five honest states from `FEEDBACK_STATES`
- [ ] 1.6 Evidence preview panel with `EvidenceCard` and `CitationChip` from `@repo/ui`, driven by offline fixtures
- [ ] 1.7 Expo cross-platform upload screen using the same `@repo/ui` primitives and platform overrides only where needed
- [ ] 1.8 Ad slot rendered outside the evidence panel with a placement test
- [ ] 1.9 Real-browser screenshot of the running web surface; append design deltas to the journal
- [ ] 1.10 Run typecheck, lint, tests, `next build`, Expo export; append the P1 journal entry; commit

## 2. Evidence unit model (P2)

- [ ] 2.1 Define `EvidenceUnit`, discriminated `Pointer`, `SourceVersion`, and `ReadonlyArray<Readonly<DecisionEvent>>` in `packages/core/src/contracts.ts`
- [ ] 2.2 Implement content-hash unit IDs and idempotent re-ingest in `packages/core/src/evidence/unit.ts`
- [ ] 2.3 Implement the immutable event fold, branded `SelectedId`, and typed replay result in `packages/core/src/evidence/trace.ts`
- [ ] 2.4 Add round-trip, idempotency, version-rejection, and cross-tenant contract tests
- [ ] 2.5 Run typecheck, lint, tests; append the P2 journal entry; commit

## 3. Gates and replay (P3)

- [ ] 3.1 Add membership, uniqueness, grounding, and offset gates alongside existing gates
- [ ] 3.2 Add the context-negation gate using neighbor pointers
- [ ] 3.3 Add the coverage gate, `CoverageReceipt`, and a five-variant `AnswerState`
- [x] 3.4 Add the determinism manifest with all ten required fields and `replay(answer_id)`
- [x] 3.5 Build golden set v1 with negation, context collapse, superseded version, empty scope, and malformed output traps
- [ ] 3.6 Run typecheck, lint, tests; append the P3 journal entry; commit

## 4. Local modality adapters (P4)

- [ ] 4.1 Create `packages/adapters` with one interface and a format-code registry
- [x] 4.2 PDF and text adapters with page and character pointers
- [x] 4.3 Markdown and HTML adapters with DOM path pointers
- [x] 4.4 Image OCR adapter using local Tesseract with bounding-box pointers
- [x] 4.5 Audio and video adapters using local Whisper and `ffmpeg` with timecode pointers
- [ ] 4.6 Code-repo adapter using AST ranges with file, line, and blob-hash pointers
- [ ] 4.7 Golden-set quality thresholds and a recorded paid-fallback hook for later
- [ ] 4.8 Run typecheck, lint, tests; append the P4 journal entry; commit

## 5. Index and cheap-first ladder (P5)

- [ ] 5.1 Add a local hybrid index with lexical first, vector second, structural third
- [ ] 5.2 Shard by content hash with idempotent `(sourceHash, unitRange)` workers
- [ ] 5.3 Enforce required branded `TenantId` scope before retrieval
- [ ] 5.4 Wire escalation from gate failure and stop at a validated branded `CostCeiling`
- [x] 5.5 Record tokens and paid calls per answered query
- [ ] 5.6 Run typecheck, lint, tests; append the P5 journal entry; commit

## 6. Claim audit (P6)

- [x] 6.1 Decompose a draft into atomic claims with stable IDs
- [x] 6.2 Run per-claim evidence selection over a declared scope
- [x] 6.3 Produce supported, unsupported, and uncertain rows with trace hashes
- [x] 6.4 Add offline tests for draft traps and single-claim replay
- [ ] 6.5 Run typecheck, lint, tests; append the P6 journal entry; commit

## 7. API and MCP (P7)

- [x] 7.1 Add `/api/ingest`, `/api/audit`, `/api/replay`, and `/api/evidence/[id]` to Hono
- [x] 7.2 Add additive Drizzle tables for sources, units, decisions, gate results, and traces
- [x] 7.3 Add the MCP server with five tools and evidence resources backed by the same core
- [ ] 7.4 Add credential-boundary tests that scan client bundles and MCP payloads
- [ ] 7.5 Add `GEMINI_API_KEY` to `.env.example` to match `.env.local`
- [ ] 7.6 Wire the P1 UI from fixtures to the real routes without changing its visual contract
- [ ] 7.7 Run typecheck, lint, tests; append the P7 journal entry; commit

## 8. Close the change (P8)

- [ ] 8.1 Update `README.md` with the engine layers and commands
- [ ] 8.2 Verify every spec scenario has a named test, gate, or owner check
- [ ] 8.3 Run `openspec validate build-evidence-engine`
- [ ] 8.4 Run `pnpm verify` end to end and record output in `docs/journal.md`
- [ ] 8.5 Tick every completed task and commit; archiving stays a separate owner gate
