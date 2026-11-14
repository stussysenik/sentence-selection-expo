## Why

The answer surface today renders retrieved sentences as undifferentiated text — it cannot express math, units, figures, or the no-evidence case truthfully, and it pushes Britannica/Wikipedia markup junk into the viewer. The approved 2026-11-14 mocks (`docs/mocks/2026-11-14-answer-structure/`, `docs/mocks/2026-11-14-math-figures-sources/`) define the target behavior; this change turns those picks into the production contract.

## What Changes

1. **Sections answer skeleton (owner pick: B · sections, adaptive)** — query → one column of sub-question sections, each carrying its own evidence-bound sentences (verbatim contract 4.3, `consolidateSelections` only) and its own sources; complex derivations get numbered steps (01A); simple math stays inline/quiet. Density scales with query complexity, never empty ceremony.
2. **Numbered steps + rule-separated ∴ line (03B)** — final answer on a rule-separated line with an explicit VoiceOver reading ("therefore …"), steps numbered.
3. **Science/units exhibit (02A)** — units rendered and labeled per the τ = RC example; engine-side checking lives in `math-engine`, rendering lives here.
4. **Figures with provenance (04C · 05A · 06C)** — inline figure placement; mono caption (figure number, license, source host); derived images carry a press-revealed provenance tag; the source page mirrors the same figure (depends on 12B).
5. **Honest states extended** — 07A closest-sources answered *without* auto-selecting ("nothing in your sources answers this; closest —" voice); 08A two-sides for subjective queries (both sides cited; no verdict pill); rendering seam for the math-engine labels (`COMPUTED — DERIVED, NOT FROM YOUR SOURCES`, `UNVERIFIED`).
6. **Source page (09A · 10B · 11A · 12B)** — full header anatomy (title, host, date, license, document type); in-place anchored scroll across split blocks (10B; 10A pinned excerpt is the fallback); cited navigator (prev/next over the 1-of-3 chips); sanitized reader render (12B — the one deviation from the verbatim rule: the renderer rewrites markup to sanitized readable text; storage stays raw, and the spec carries the exception explicitly).
7. **Cross-change seams** — consumes the verification/derivation payload from `math-engine` (statuses, COMPUTED class) without re-implementing engines. Says so in its specs.
8. **Composer math keyboard — NOT in this change.** Decision 3 pending (mock not built). Lands as an amendment with its own mock → pick gate.

## Capabilities

### New Capabilities

- `adaptive-answer-surface`: sections skeleton, density grading by query/math complexity, numbered steps, ∴ line with VoiceOver label, units exhibit rendering, COMPUTED/UNVERIFIED label seam.
- `figure-provenance`: inline figure placement, mono caption, press-to-reveal provenance tag, source-page figure mirror, figure provenance taxonomy (source-bound vs derived).
- `source-page`: header anatomy, anchored in-place scroll with block splitting, cited navigator, sanitized reader render (12B).
- `evidence-states`: 07A closest-sources-unselected + explicit not-found voice; 08A two-sides subjective layout.

### Modified Capabilities

- None. `selection-pipeline` is unchanged (Option 1, the indexSources markup-dominated filter, is an open owner decision — it does not land before its yes/no).

## Impact

- `apps/app/components/retrieval-document.tsx` — sections-based refactor of the answer block.
- `apps/app/components/figure-provenance.tsx` (new), `apps/app/lib/provenance.ts` — taxonomy + caption assembly.
- `apps/app/app/sources.tsx` — 09A/10B/11A; new sanitizer tests (e.g. `apps/app/lib/sanitize.ts`).
- KaTeX-class math renderer: choice deferred to design-time docs-check (RN port vs WebView vs CDN scope) — proposal does not pin it.
- `apps/api` — no contract change; evidence-states read existing response fields.
- `docs/mocks/2026-11-14-answer-structure/`, `docs/mocks/2026-11-14-math-figures-sources/` — visual reference; production never imports them.
- New spec entries also ride: verbatim-contract exception (12B), VoiceOver label (03B).
- **Pending owner**: Option 1 (indexSources markup filter) · keyboard (decision 3) · mhchem (`\ce{}` assumed out) · devices 8.2/8.3/8.5 (disk full).

## Out of Scope

- Math engines, sandbox, COMPUTED-class generation — owned by `math-engine`.
- Offline layers — owned by `math-engine` (`offline-threads`).
- Composer math keyboard (decision 3), mhchem, KaTeX-on-RN renderer choice, Option 1 — all pending; none ships without a recorded yes.

## Amendment — 2026-11-14: additive blocks endpoint (GET /api/sources/:id/blocks)

Adds one read-only endpoint; every existing `/api/select`, `/api/threads`, and `/sources` response is byte-untouched. The effective path carries the repository's `/api` prefix convention (all consumer routes mount under `/api`); the design note's bare `/sources/:id/blocks` is read with that prefix.

Response: `{ source: { id, title, url, fetchedAt? }, blocks: [...] }` where each block is `{ id: 'b<N>', kind: 'paragraph' | 'list' | 'table' | 'figure' | 'heading', level?, html, text, start, end }`. `html` is sanitized server-side (sanitize-html strict allowlist: http/https-only `a[href]`/`img[src]`, no class/style/event attributes, script/style/iframe discarded with contents); `text` is plain text; `start`/`end` are absolute offsets into the RAW source text so selection anchors map onto blocks without translation (design D4). ETag = `sha256(id:raw)`; `Cache-Control: private, max-age=3600`; `If-None-Match` → 304. Source lookup scans recent persisted runs (newest first, limit 200, corrupt rows skipped) because the pipeline keeps no separate source store; a miss returns `404 { error: 'source_not_found' }`. Raw markup never round-trips; storage contract 4.3 unchanged.

Blocks are derived at request time (no cache table); 10B anchored scroll consumes `[start, end)` to locate the tapped citation's block. 12B's one deviation from "renderer only typesets" is carried here: block derivation rewrites markup to sanitized HTML; storage keeps raw; verdict text never re-enters. Recorded as the single exception in the specs.
