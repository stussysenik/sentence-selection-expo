# DOCS.md — developer board

Role: append-only board. New dated sections are appended; earlier sections are
never edited. `ARCHITECTURE.md` holds the architecture record, `docs/journal.md`
holds execution evidence, and `docs/product-thesis.md` holds the product thesis.
A tick is a claim: it is only written after the gate printed green.

## 2026-11-23 — decisions and queue

### Decisions recorded

- Web app and GUI first, then cross-platform mobile, then engine depth — owner direction in this turn.
- Root `ARCHITECTURE.md` is the single append-only architecture record — role declared above.
- Root `DOCS.md` is an append-only board — owner direction in this turn.
- `docs/architecture.md` stays as the file-structure reference and becomes append-only from this date.
- OpenSpec change `build-evidence-engine` carries the full engine plan; `openspec validate` → valid, 4/4 artifacts at `a923b60`.
- Local-first adapters; no paid OCR or ASR until a golden-set case fails local quality.
- Secrets stay in `apps/api`; `.env.local` is gitignored; key values never enter docs or chat.

### Open decision queue — one at a time, in order

1. Mock direction for the magic upload surface: web-first drop zone with file cards and honest states (pick) vs native-first camera and document picker.
2. Pinned model revision for the first manifest: Gemini, Groq, or NVIDIA NIM — all three keys are present.
3. Golden-set domain: general writing traps vs legal-specific traps.
4. Free tier in this change or after the B2B wedge.
5. Expo native upload screen in this change or deferred to mobile web only.

### Phase status

- P0 Plan — complete at `a923b60`.
- P1 Magic upload UI — next, not started.
- P2 Evidence unit model — not started.
- P3 Gates and replay — not started.
- P4 Local adapters — not started.
- P5 Index and ladder — not started.
- P6 Claim audit — not started.
- P7 API and MCP — not started.
- P8 Close — not started.

No push authorization in this turn. Unpushed commits are `5c3f492` through
`a923b60`. Owner-kept `IDEA.md`, `RESEARCH.md`, `IDEA2.md`, and `IDEA3.md` are
left untouched.

## 2026-11-23 — magic upload mock built

- Three structurally different variants in one throwaway file at `docs/mocks/2026-11-23-magic-upload/mock.html`, switchable with `?variant=A|B|C` and the arrow keys.
- Screenshots: `shot-a.png` drop zone hero, `shot-b.png` queue and reading column, `shot-c.png` command line thread.
- Carbon White tokens, 48px targets, five honest states, pointer with source version and capture time, and a sponsored slot outside the evidence panel.
- Tasks 1.1 and 1.2 ticked. Task 1.3 is an owner gate: pick a variant before production code moves.

## 2026-11-23 — web surface live

- Variant A chosen as the unified design; `*.web.tsx` renderer added under `@repo/ui/upload-web` with shared model and fixtures.
- `/files` route live on Next with real-browser proof at `docs/mocks/2026-11-23-magic-upload/real-files.png`.
- Uno CSS content glob expanded to `../../packages/ui/src/**/*.{ts,tsx}`; Tamagui primitives stay on the native path.
- Remaining in P1: Expo native upload screen, then engine phases P2 onward.
