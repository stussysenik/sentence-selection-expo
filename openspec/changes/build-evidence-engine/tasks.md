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
- [ ] 3.4 Add the determinism manifest with all ten required fields and `replay(answer_id)`
- [ ] 3.5 Build golden set v1 with negation, context collapse, superseded version, empty scope, and malformed output traps
- [ ] 3.6 Run typecheck, lint, tests; append the P3 journal entry; commit

## 4. Local modality adapters (P4)

- [ ] 4.1 Create `packages/adapters` with one interface and a format-code registry
- [ ] 4.2 PDF and text adapters with page and character pointers
- [ ] 4.3 Markdown and HTML adapters with DOM path pointers
- [ ] 4.4 Image OCR adapter using local Tesseract with bounding-box pointers
- [ ] 4.5 Audio and video adapters using local Whisper and `ffmpeg` with timecode pointers
- [ ] 4.6 Code-repo adapter using AST ranges with file, line, and blob-hash pointers
- [ ] 4.7 Golden-set quality thresholds and a recorded paid-fallback hook for later
- [ ] 4.8 Run typecheck, lint, tests; append the P4 journal entry; commit

## 5. Index and cheap-first ladder (P5)

- [ ] 5.1 Add a local hybrid index with lexical first, vector second, structural third
- [ ] 5.2 Shard by content hash with idempotent `(sourceHash, unitRange)` workers
- [ ] 5.3 Enforce required branded `TenantId` scope before retrieval
- [ ] 5.4 Wire escalation from gate failure and stop at a validated branded `CostCeiling`
- [ ] 5.5 Record tokens and paid calls per answered query
- [ ] 5.6 Run typecheck, lint, tests; append the P5 journal entry; commit

## 6. Claim audit (P6)

- [ ] 6.1 Decompose a draft into atomic claims with stable IDs
- [ ] 6.2 Run per-claim evidence selection over a declared scope
- [ ] 6.3 Produce supported, unsupported, and uncertain rows with trace hashes
- [ ] 6.4 Add offline tests for draft traps and single-claim replay
- [ ] 6.5 Run typecheck, lint, tests; append the P6 journal entry; commit

## 7. API and MCP (P7)

- [ ] 7.1 Add `/api/ingest`, `/api/audit`, `/api/replay`, and `/api/evidence/[id]` to Hono
- [ ] 7.2 Add additive Drizzle tables for sources, units, decisions, gate results, and traces
- [ ] 7.3 Add the MCP server with five tools and evidence resources backed by the same core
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
