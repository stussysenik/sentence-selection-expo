## 1. Reproduce and Lock the Runtime

- [x] 1.1 Record the review device, simulator/OS, Expo mode, resolved `API_URL`, and server logs; reproduce the non-terminating run and the non-opening thread without changing code
- [x] 1.2 Add temporary diagnostics for request start/end, attempt, abort reason, thread switch settlement, and history load failure; keep them behind a dev flag
- [x] 1.3 Write failing tests for a 120s terminal budget, user cancel, transport error surfacing, history-load failure versus empty, and thread-open failure
- [x] 1.4 Confirm the root cause before fixing; append the confirmed cause to `design.md` and discard hypotheses that do not reproduce
- [x] 1.5 Fix the root cause in `http.ts`, `api.ts`, `adapter.ts`, `history-adapter.ts`, or `thread-list-adapter.ts`; do not add retries to mask a dead request
- [x] 1.6 Verify the failing tests pass, the manual reproduction is terminal, and no duplicate assistant answer appears after retry

## 2. Tokens, Fonts, and Icons

- [x] 2.1 Add `expo-font`, IBM Plex Sans 400/600, IBM Plex Mono 400, and `react-native-svg` with `npx expo install`
- [x] 2.2 Replace `apps/app/lib/tokens.ts` with Carbon White theme colors, type roles, spacing, layout, borders, radii, and motion
- [x] 2.3 Export exact `typeStyles` for every role and remove the old 10/11/15/18/24/29 scale and the 20pt spacing
- [x] 2.4 Load the Plex faces in `apps/app/components/root-layout.tsx`; hold the first frame on White and fall back to system faces on load failure
- [x] 2.5 Add `apps/app/components/ui/icon.tsx` with menu, back, chevron, arrow-right, check, error, and send-up on the 16/20 grids
- [x] 2.6 Add a token test asserting the exact Carbon hex, sizes, leading, weights, spacing, and motion values
- [x] 2.7 Grep native components for raw hex, `fontSize`, `lineHeight`, and spacing literals; replace every one with a token or a named exception

## 3. Shell

- [x] 3.1 Rebuild `masthead.tsx`: 48 high, 16 gutter, 1pt Gray 20 rule, 48 target, 20 icon, no resurrected brand
- [x] 3.2 Rebuild `bottom-composer-dock.tsx`: Gray 10 field, 1pt Gray 50 baseline, 64–120 height, 48 square send, Blue 60 enabled, Gray 20/Gray 50 disabled, Blue 70 pressed
- [x] 3.3 Add the composer focus state: 2pt Blue 60 bottom rule with no height change
- [x] 3.4 Restyle `home-hero.tsx` with the 48pt S/S mark, `code-02`, `heading-03`, and 24pt gap; keep the hero copy hidden
- [ ] 3.5 Verify safe areas, keyboard avoidance, and composer height on iOS and Android (owner device pass; harness has no device here)
- [x] 3.6 Add 24pt gutters and a 640 maximum content width above 600pt; keep 16pt below

## 4. Answer Surface

- [x] 4.1 Split `retrieval-document.tsx` into `components/answer/answer-block.tsx`, `citation-chip.tsx`, `source-rail.tsx`, `run-status.tsx`, and `answer-error.tsx`
- [x] 4.2 Render the answer header: `Answer`, green check, `3 selected`; `label-01`; 16pt row
- [x] 4.3 Render the exact `consolidateSelections(response)` text at `body-02` 16/24 with no rewriting or re-splitting
- [x] 4.4 Meta line removed — owner pick 2026-11-14: no meta line under the answer (descoped)
- [x] 4.5 Build the 20×20 citation chip: 1pt Blue 60, code-01, baseline alignment, active fill, accessible label
- [x] 4.6 Wire chip press to expand the rail, scroll the matching row into view, and set the active citation without navigating
- [x] 4.7 Build the folded rail: 48pt toggle, `Sources`, `3 cited`, 16pt chevron, no layout shift when opening
- [x] 4.8 Build the expanded rail: cited sources first, 64pt rows, 24pt index, two-line title, host, arrow, 3pt active rule, Gray 10 active background
- [x] 4.9 Build `View 23 more sources` and `Show cited only`; keep all 26 sources reachable
- [x] 4.10 Keep row press on the source detail route with the exact `start` and `end` offsets
- [x] 4.11 Anchor the viewport at the answer header after success; do not jump to the bottom of a long answer

## 5. Run States

- [x] 5.1 Move status out of the global strip and into the assistant slot with a 64pt minimum block
- [x] 5.2 Build searching: 16pt Blue 60 spinner plus `Searching sources`; after 8s add `Still searching` and 48pt `Cancel`
- [x] 5.3 Build retrying: `Retrying in 3s · attempt 2 of 3` plus `Cancel`
- [x] 5.4 Build cancelled: `Search cancelled` plus 48pt `Try again`; preserve the query
- [x] 5.5 Build the inline error: 3pt Red 60 rule, `Search didn't finish`, message, code, 48pt `Retry`; never print the API URL in the UI
- [x] 5.6 Wire the existing `runMachine` states to the surface; remove the old `RunStatusBar`
- [x] 5.7 Wire `Cancel` to the runtime abort and verify no partial answer is appended
- [x] 5.8 Add polite live regions for searching/retrying/cancelled and an assertive announcement for errors
- [x] 5.9 Add a completion announcement: `Answer ready. 3 sentences from 26 sources.`
- [x] 5.10 Add state fixtures or tests for idle, searching, still searching, retrying, success, error, and cancelled

## 6. History

- [x] 6.1 Rebuild `threads.tsx` rows: 64pt minimum, two-line `body-compact-01` title, `code-01` meta, 16pt Blue 60 arrow
- [x] 6.2 Add current state: 3pt Blue 60 inset, Gray 10 background, `Current` meta
- [x] 6.3 Add pressed state and a 16pt Blue 60 spinner that replaces the arrow while opening
- [x] 6.4 Await the thread switch and history load before `router.back()`; keep the list on failure
- [x] 6.5 Show an inline error with `Retry` when opening fails; never show a blank thread as success
- [x] 6.6 Add three skeleton rows for a cold load; do not show `No threads yet` while loading
- [x] 6.7 Add the empty state only when the API confirms zero threads
- [x] 6.8 Add the error state when the list fails with no cache; show cached rows with an inline error when cache exists
- [x] 6.9 Replace the scrolling `NEW THREAD` footer with a fixed 48pt Blue 60 `New thread` action above the safe area
- [x] 6.10 Change the title to `Past threads` in `heading-03`; keep the `SAVED THREADS` line hidden

## 7. Source Detail

- [x] 7.1 Rebuild `sources.tsx` with the 48pt back target, `Source` label, `heading-03` title, underlined Blue 60 URL, and `Offset 168–437` meta
- [x] 7.2 Render source text at `body-02` 16/24 with the exact range highlighted Blue 20
- [x] 7.3 Add the loading state: 16pt spinner plus `Loading source`
- [x] 7.4 Add the error state: 3pt Red 60 rule, `Couldn't load source`, 48pt `Retry`
- [ ] 7.5 Verify long titles, long URLs, and long source text wrap without clipping

## 8. Accessibility

- [x] 8.1 AA audit run live from tokens.ts hexes (docs/mocks/2026-11-14-open-decisions §04); placeholder bumped to Gray 70 (`textPlaceholder`), deviation closed
- [ ] 8.2 Verify every control has a 48pt target; confirm the chip/rail equivalent and WCAG 2.5.8 spacing exception
- [ ] 8.3 Add screen-reader labels, roles, and states for chips, rail toggle, source rows, current thread, busy rows, send, cancel, and retry
- [ ] 8.4 Run a VoiceOver pass on iOS and a TalkBack pass on Android; fix reading order and duplicate announcements
- [ ] 8.5 Test 200% Dynamic Type on every screen; remove fixed heights that clip text
- [ ] 8.6 Implement the Reduce Motion hook; disable fades, chevron rotation, and skeleton pulse
- [ ] 8.7 Verify the 2pt Blue 60 focus ring on iPad pointer/keyboard and the logical focus order
- [ ] 8.8 Verify no meaning is carried by color alone: check label, error title/icon, active index fill plus rule

## 9. Visual Consistency and Verification

- [ ] 9.1 Capture screenshots of folded, tapped, loading, error, history loading/empty/error, and source detail at the same 430pt width as the mock
- [ ] 9.2 Compare screenshots with `docs/mocks/2026-11-13-carbon-system/shot.png`; record intentional deviations
- [ ] 9.3 Audit every screen against the 16pt gutter, 24pt section gap, 48/64pt rows, 1pt rules, and 0 radius
- [ ] 9.4 Verify Plex descenders and line heights on iOS and Android at default and 200% text
- [x] 9.5 Run `bun run lint`, `bun run typecheck`, and the test suite; resolve all failures
- [x] 9.6 Verify the web build still uses its own CSS and does not inherit the native Carbon tokens
- [ ] 9.7 Run the code-review gate: spec compliance, code quality, then domain integrity (`consolidateSelections` text and offsets unchanged)
- [ ] 9.8 Append the implementation record to `docs/journal.md`; commit the change in reviewable steps

## 10. Reading Layer (amendment 2026-11-13)

- [x] 10.1 Add a failing test: citation chips, rail indices, and reference labels disagree on a selection-order≠id-order run; the test goes green only when all three read one `sourceId → citation` map
- [x] 10.2 Replace `SourcesCarousel` with the cited-first References list; rows carry the run identity (`runId`); no positional `index + 1` badges
- [x] 10.3 Add the `Contents` disclosure: folded 48pt row with chevron and entry count; entries for Query, each answer section, and References; jump scrolls and announces the target
- [x] 10.4 Add the query copy button: 16pt icon, 48pt target, verbatim clipboard write, polite `Copied` announcement and toast
- [x] 10.5 Measure capped at 450pt (owner 2026-11-14, sweet spot 424–450 = 65–75ch at measured 6.42px/char); gutters unchanged below 600pt
- [x] 10.6 Toast primitive reconciled to A1 (Carbon inline-notification anatomy, top under masthead, queue, 4s polite, persistent assertive with action, URL-scrubbed bodies, iOS announce/Android live-region); Reduce Motion respected (no animation exists)
- [x] 10.7 Add haptics via `expo-haptics`: light on send, soft notification on completion, warning on error, light on copy; no haptics for ambient events
- [ ] 10.8 Extend the 9.1 screenshot matrix: Contents folded/expanded, reference numbering matching footnotes, copy toast visible, References list replacing the carousel; same 430pt width as the mock
- [ ] 10.9 UI test decision recorded in the review: screenshot matrix is the gate for this change; Maestro smoke test for send→answer→references lands only if the owner approves it at review
