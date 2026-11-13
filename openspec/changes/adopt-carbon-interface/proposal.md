## Why

The approved mock at `docs/mocks/2026-11-13-carbon-system/` makes the answer the page. The current native response still reports the pipeline: a `RESULTS` header, a `CONSOLIDATED` wash box, the same selected sentences as three quote cards, then 26 sources in a carousel. The reader has to get past the machinery, and the cited sources start below the fold.

The surface also has no complete contract for rendering and loading. It shows one pipeline-shaped status strip; it has no cancel, no terminal budget, no specified error, empty, or cancelled state, and no accessibility contract for citations. Two live failures make the gap concrete: runs sometimes never reach a terminal state, and past threads sometimes open with no result.

This change adopts the approved Carbon interface and makes every state truthful. It is not a skin: type, grid, color, interaction, failure behavior, and accessibility ship together.

## What Changes

### 1. Carbon token layer

- Replace the ad-hoc palette, type scale, space scale, and radii with Carbon v11 White theme roles.
- Add IBM Plex Sans (400/600) and IBM Plex Mono (400); load locally; no runtime CDN.
- Add one token source for semantic colors, type roles, spacing, borders, motion, and layout constants.
- Normalize the mock's 500 weights to Carbon 400/600.

### 2. Answer-first conversation surface

- Show query, then one answer block made of the selected sentences. Remove the results header, the consolidated wash box, and the repeated quote cards.
- Put numbered citation chips at sentence ends; map each to its exact source offset.
- Fold sources into one 48pt disclosure row; show cited sources first; expand in place to all 26; 64pt rows; 3pt blue selected rule.
- Keep the answer text deterministic: `consolidateSelections(response)` only.

### 3. Truthful run states

- Define idle, searching, retrying, success, error, and cancelled states.
- Put status in the assistant slot, not a global strip; no layout jump; no fake progress.
- Add Cancel and Retry; every run ends in success, error, or cancelled within a stated budget.
- Anchor the viewport at the start of the answer when it arrives.
- Announce completion and failure to assistive technology.

### 4. Consistent shell and history

- Carbon masthead, composer, empty state, history rows, and source detail.
- 8pt grid; 16pt gutter; 48pt controls; 64pt rows; 0 radius; 1pt rules.
- History: skeleton, empty, error, current, pressed, and busy states; opening a thread always resolves or shows an actionable error.
- Restyle the history and source screens so the answer surface does not sit inside a different app.

### 5. Accessibility

- WCAG 2.2 AA contrast; Green 50 only as an icon; placeholder raised to Gray 60.
- 48pt targets; inline chips get a rail equivalent; labels, roles, and states for VoiceOver and TalkBack.
- Dynamic Type up to 200%; reduced motion; visible focus; no color-only meaning.

### 6. Runtime reliability

- Establish the root cause of the non-terminating run and the opening failure before changing behavior.
- Add a terminal budget, cancellation, error surfacing, and thread-open feedback.
- Do not mask failures as empty states.

### 7. Guardrails

- Token tests and state tests; no raw values in components.
- Screenshot comparison against the approved mock; VoiceOver and 200% text passes.
- A review gate before merge.

## Capabilities

### New Capabilities

- `design-system`: Token source, Carbon type roles, 8pt grid, semantic color, shape, motion, and font delivery.
- `conversation-surface`: Answer-first response, inline citations, folded source rail, source detail, and all run states.
- `run-lifecycle`: A run reaches a terminal state within budget, can be cancelled, and reports failure without duplicate results.
- `thread-history`: History rows, current/pressed/busy states, loading/empty/error handling, and opening a thread.
- `app-shell`: Masthead, composer, empty state, safe areas, keyboard behavior, and responsive gutters.
- `accessibility`: Contrast, targets, screen-reader semantics, Dynamic Type, reduced motion, focus, and status announcements.

## Impact

- `apps/app/lib/tokens.ts` — Carbon tokens, type roles, motion, layout.
- `apps/app/components/retrieval-document.tsx` — new answer surface; remove card and carousel composition.
- `apps/app/components/sources-carousel.tsx` — no longer used on native; keep for web or delete in a separate change.
- `apps/app/app/index.tsx` — status placement, scroll anchor, message states.
- `apps/app/app/threads.tsx` — Carbon rows and states; await open; busy and error feedback.
- `apps/app/app/sources.tsx` — Carbon source detail; exact-offset highlight; loading and error.
- `apps/app/components/masthead.tsx`, `home-hero.tsx`, `bottom-composer-dock.tsx` — Carbon shell.
- `apps/app/components/root-layout.tsx` — font loading gate.
- `package.json` — `expo-font`, Plex font packages, `react-native-svg`.
- `apps/app/lib/http.ts`, `api.ts`, `adapter.ts`, `history-adapter.ts`, `thread-list-adapter.ts` — terminal budget, cancel, error surfacing, open semantics.
- New tests under `apps/app/lib/` and `packages/core` if pure logic moves.
- `docs/mocks/2026-11-13-carbon-system/` — visual reference; production does not import it.
- No API contract, database schema, retrieval strategy, or model change. Web is unchanged.

## Out of Scope

- A dark theme or a theme switch.
- A web redesign; web keeps its current CSS.
- Backend performance, provider selection, and model changes.
- New retrieval features or changes to `consolidateSelections`.
- Native tablet split view; only responsive gutters and maximum content width.

## Amendment — 2026-11-13 — the reading layer

Adds the Wikipedia reading layer on top of the answer surface: a folded `Contents` disclosure for query/sections/references, a verbatim copy button on the query, references numbered to match the footnotes (one `sourceId → citation` map; positional `index + 1` badges removed), toast notifications for copy/archive/delete/failure, and subtle haptics for send/completion/error. The carousel's positional numbering and its `/sources` navigation without a run identity are root-caused in the amendment note in `design.md`. Phase 10 in `tasks.md` tracks the work; `specs/reading-layer/spec.md` carries the contract. Zero production code ships before the owner reviews the updated mock at `docs/mocks/2026-11-13-answer-reading-layer/`.
