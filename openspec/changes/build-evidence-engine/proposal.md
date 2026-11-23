## Why

The product thesis is settled in `docs/product-thesis.md` and the web/native shells exist, but the engine underneath still handles only text sentences from mock and web sources. The product needs a format-agnostic evidence unit, deterministic selection with a replayable trace, an inverted claim-audit path, and one MCP surface. `.env.local` now supplies search, LLM, and storage credentials; the adapter and engine layers that consume them do not exist yet.

## What Changes

- Add a universal evidence unit to `@repo/core`: pointer, source version, timestamp, content hash, and immutable decision events.
- Add `packages/adapters`, a local-first library for PDF, text, Markdown, HTML, image OCR, audio, video, and code-repo ingestion. Paid services are fallbacks, never the default.
- Extend `@repo/core` with the cheap-first ladder, context and coverage gates, a determinism manifest, and `replay(answer_id)`.
- Add an inverted claim-audit path: draft → claims → evidence → unsupported-claim report with a coverage receipt.
- Add an MCP server in `apps/api` exposing `ingest_source`, `select_sentences`, `verify_answer`, `replay_decision`, `search_web`, and evidence-unit resources.
- Add the evidence workbench UI in `apps/web` for FILES, SEARCH, and claim audit, built from `@repo/ui` primitives.
- Add `engine-verification`: a golden set with known hallucination traps, a published measured hallucination rate, and a cost-per-answered-query gate.
- Keep every credential server-side in `apps/api`; no key enters `apps/web`, `apps/app`, or the MCP resource payloads.

## Capabilities

### New Capabilities

- `evidence-unit-model`: universal unit shape, lossless pointers, source versioning, and content addressing.
- `modality-adapters`: local-first ingestion per format with a paid fallback policy.
- `evidence-index`: hybrid lexical, vector, and structural retrieval with content-hash sharding.
- `deterministic-selection`: cheap-first ladder, constrained ID decoding, gates, manifest, and replay.
- `claim-audit`: inverted draft-to-evidence path with unsupported-claim reporting.
- `mcp-server`: MCP tools and evidence-unit resources over the same core.
- `evidence-workbench`: frontend surfaces for FILES, SEARCH, and claim audit with honest states.
- `engine-verification`: golden set, measured hallucination rate, cost gate, and credential boundary.

### Modified Capabilities

None. `selection-pipeline`, `client-runtime`, and `link-in-query` keep their current behavior.

## Impact

- New: `packages/adapters/**`, `packages/core/src/evidence/**`, `apps/api/src/mcp/**`, `apps/web/app/files/**`, `apps/web/app/audit/**`, `docs/golden-set/**`.
- Edited: `packages/core/src/{contracts,types,gates,pipeline,index}.ts`, `apps/api/src/app.ts`, `apps/web` navigation and components, `@repo/ui` evidence primitives, `docs/journal.md`.
- Keys present in `.env.local` (names only): `EXA_API_KEY`, `TAVILY_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `NVIDIA_NIM_API_KEY`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`. No OCR or ASR vendor key present, so those formats ship local-first or behind a later key.
- `GEMINI_API_KEY` is present in `.env.local` but missing from `.env.example` — drift to fix in this change.
- No new lockfile manager. pnpm owns installs; Bun remains the API runtime.
