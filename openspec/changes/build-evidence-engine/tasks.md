## 0. Plan (P0)

- [ ] 0.1 Read `docs/product-thesis.md` and the existing `@repo/core` pipeline
- [ ] 0.2 Create proposal, eight delta specs, design, and this task ledger
- [ ] 0.3 Validate the change with `openspec validate build-evidence-engine`
- [ ] 0.4 Append the P0 journal entry and commit

## 1. Evidence unit model (P1)

- [ ] 1.1 Define `EvidenceUnit`, `Pointer`, `SourceVersion`, and `DecisionEvent` in `packages/core/src/contracts.ts` with zod schemas
- [ ] 1.2 Implement content-hash unit IDs and idempotent re-ingest in `packages/core/src/evidence/unit.ts`
- [ ] 1.3 Implement the immutable event fold and trace hash in `packages/core/src/evidence/trace.ts`
- [ ] 1.4 Add round-trip, idempotency, and version-rejection contract tests
- [ ] 1.5 Run typecheck, lint, tests; append the P1 journal entry; commit

## 2. Gates and replay (P2)

- [ ] 2.1 Add membership, uniqueness, grounding, and offset gates alongside existing gates
- [ ] 2.2 Add the context-negation gate using neighbor pointers
- [ ] 2.3 Add the coverage gate and `CoverageReceipt` output
- [ ] 2.4 Add the determinism manifest and `replay(answer_id)`
- [ ] 2.5 Build golden set v1 with negation, context collapse, superseded version, empty scope, and malformed output traps
- [ ] 2.6 Run typecheck, lint, tests; append the P2 journal entry; commit

## 3. Local modality adapters (P3)

- [ ] 3.1 Create `packages/adapters` with one interface and a format registry
- [ ] 3.2 PDF and text adapters with page and character pointers
- [ ] 3.3 Markdown and HTML adapters with DOM path pointers
- [ ] 3.4 Image OCR adapter using local Tesseract with bounding-box pointers
- [ ] 3.5 Audio and video adapters using local Whisper and `ffmpeg` with timecode pointers
- [ ] 3.6 Code-repo adapter using AST ranges with file, line, and blob-hash pointers
- [ ] 3.7 Golden-set quality thresholds and a recorded paid-fallback hook for later
- [ ] 3.8 Run typecheck, lint, tests; append the P3 journal entry; commit

## 4. Index and cheap-first ladder (P4)

- [ ] 4.1 Add a local hybrid index with lexical first, vector second, structural third
- [ ] 4.2 Shard by content hash with idempotent `(sourceHash, unitRange)` workers
- [ ] 4.3 Enforce tenant scope isolation before retrieval
- [ ] 4.4 Wire escalation from gate failure and stop at the cost ceiling
- [ ] 4.5 Record tokens and paid calls per answered query
- [ ] 4.6 Run typecheck, lint, tests; append the P4 journal entry; commit

## 5. Claim audit (P5)

- [ ] 5.1 Decompose a draft into atomic claims with stable IDs
- [ ] 5.2 Run per-claim evidence selection over a declared scope
- [ ] 5.3 Produce supported, unsupported, and uncertain rows with trace hashes
- [ ] 5.4 Add offline tests for draft traps and single-claim replay
- [ ] 5.5 Run typecheck, lint, tests; append the P5 journal entry; commit

## 6. API and MCP (P6)

- [ ] 6.1 Add `/api/ingest`, `/api/audit`, `/api/replay`, and `/api/evidence/[id]` to Hono
- [ ] 6.2 Add additive Drizzle tables for sources, units, decisions, gate results, and traces
- [ ] 6.3 Add the MCP server with five tools and evidence resources backed by the same core
- [ ] 6.4 Add credential-boundary tests that scan client bundles and MCP payloads
- [ ] 6.5 Add `GEMINI_API_KEY` to `.env.example` to match `.env.local`
- [ ] 6.6 Run typecheck, lint, tests; append the P6 journal entry; commit

## 7. Evidence workbench UI (P7)

- [ ] 7.1 Add `EvidenceCard`, `CitationChip`, `StatusLine`, `CoverageReceipt`, and `ClaimRow` to `@repo/ui`
- [ ] 7.2 Add `/files` route with upload and scope picker
- [ ] 7.3 Add `/search` route with web scope toggle
- [ ] 7.4 Add `/audit` route with draft paste and claim rows
- [ ] 7.5 Wire all five feedback states from `FEEDBACK_STATES` and the 48px target floor
- [ ] 7.6 Enforce the ad trust boundary slot outside the evidence panel
- [ ] 7.7 Capture a real-browser screenshot and append design deltas to the journal
- [ ] 7.8 Run typecheck, lint, tests, `next build`; append the P7 journal entry; commit

## 8. Close the change (P8)

- [ ] 8.1 Update `README.md` and `docs/architecture.md` with the engine layers and commands
- [ ] 8.2 Verify every spec scenario has a named test, gate, or owner check
- [ ] 8.3 Run `openspec validate build-evidence-engine`
- [ ] 8.4 Run `pnpm verify` end to end and record output in `docs/journal.md`
- [ ] 8.5 Tick every completed task and commit; archiving stays a separate owner gate
