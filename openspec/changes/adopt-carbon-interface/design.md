## Context

The approved mock is `docs/mocks/2026-11-13-carbon-system/mock.html`, with `shot.png` beside it. It uses a live run: Groq + Exa + Tavily, 3/3 selected, 26 sources, 15.0s. The mock shows the folded and tapped answer states plus a system panel for type, spacing, color, radius, and interaction rationale.

The current native surface is `apps/app/components/retrieval-document.tsx`. It renders a results header, a consolidated wash box, three quote cards, and a source carousel. `apps/app/lib/tokens.ts` holds a monochrome palette, system fonts, and a 4/8/12/16/20/24/32 space scale. `apps/app/lib/adapter.ts` yields one `retrieval` data part only after the full run. `apps/app/lib/run-machine.ts` already models attempts, retries, success, failure, and cancellation; the UI does not give that state a complete visual contract.

Constraints:

- Native first. Web keeps its current CSS and is not part of this change.
- `consolidateSelections(response)` remains the only source of answer text and citation offsets. No model-written prose is added.
- The working tree hides the masthead brand, the `SAVED THREADS` subtitle, and the hero copy. Those decisions stay; this change does not resurrect them.
- The app is locked to the White theme (`userInterfaceStyle: light`); dark mode is out of scope.
- The answer must remain usable when the API is slow, unreachable, or cancelled. A skin that hides a dead loop is a failure.

## Goals / Non-Goals

**Goals:**

- Make the selected sentences the answer, with no repeated cards and no pipeline chrome above the fold.
- Give every text style an exact Carbon role: family, size, leading, weight, tracking, color, and use.
- Put every layout gap and control height on the 8pt grid, with named exceptions.
- Carry semantic color: blue for action, green for verification, red for error, amber reserved, everything else neutral.
- Specify loading, retrying, success, error, cancelled, empty, and busy states, including what the reader sees and hears.
- Make the history and source screens feel like the same product as the answer.
- Reach WCAG 2.2 AA, Apple's 44pt guidance, Dynamic Type, and reduced motion without losing the Carbon rhythm.
- Make the two observed runtime failures reproducible, testable, and terminal.

**Non-Goals:**

- A dark theme, a theme picker, or a token pipeline for web.
- A web redesign; web uses `apps/app/app/global.css` and its own components.
- Backend retrieval quality, provider choice, model choice, or API contract changes.
- New answer features such as sentence editing, regeneration, or model prose.
- Pixel-perfect parity with Carbon web components. This is Carbon's visual system translated to native, not a component-library port.

## Decisions

### D1. Vendor Carbon v11 values into one native token module

`@carbon/colors`, `@carbon/type`, and `@carbon/layout` are web packages: rem units, CSS custom properties, and web font stacks. React Native needs logical pixels, static font faces, and `StyleSheet` values. Vendoring the exact v11 values into `apps/app/lib/tokens.ts` keeps the build small, makes the values testable, and avoids a web runtime in the native bundle.

Alternative considered: depend on the Carbon packages and convert at runtime. Rejected: extra bundle weight, rem conversion, and no native style objects.

Every value carries its Carbon name in the token file. A token test asserts the exact hex, size, leading, and spacing values so a casual edit cannot drift the system.

### D2. Carbon type roles, not ad-hoc sizes

The app uses these roles only:

| Role | Family | Size / leading | Weight | Tracking | Use |
| --- | --- | --- | --- | --- | --- |
| `heading-03` | Plex Sans | 20 / 28 | 400 | 0 | Query, screen titles |
| `heading-01` | Plex Sans | 14 / 20 | 600 | 0.16 | Sources disclosure, error title |
| `body-02` | Plex Sans | 16 / 24 | 400 | 0 | Answer, source text |
| `body-compact-02` | Plex Sans | 16 / 22 | 400 | 0 | Composer input |
| `body-compact-01` | Plex Sans | 14 / 18 | 400 | 0.16 | Source titles, thread titles, compact body |
| `body-01` | Plex Sans | 14 / 20 | 400 | 0.16 | Standalone body copy |
| `label-01` | Plex Sans | 12 / 16 | 400 | 0.32 | Labels, helper text, counts |
| `code-01` | Plex Mono | 12 / 16 | 400 | 0.32 | Citation numbers, hosts, offsets, meta |
| `code-02` | Plex Mono | 14 / 20 | 400 | 0.32 | S/S mark |

Why `body-02` 16/24 for the answer instead of the mock's 16/22: the answer is the reading surface, and Carbon's long-form body role gives the paragraph 1.5 leading instead of 1.375. It adds roughly 2pt per line, which the screen can absorb because the cards are gone. The composer keeps 16/22 because it is a compact input, not prose.

Why no 500: Carbon's productive type uses 400 and 600. The mock loaded Plex 500 for source titles and the disclosure; production normalizes those to 400 (row titles) and 600 (disclosure and error title). This removes a weight that is not in the system and makes hierarchy intentional.

Font faces are registered per weight: `IBMPlexSans_400Regular`, `IBMPlexSans_600SemiBold`, `IBMPlexMono_400Regular`. Components set `fontFamily` to the face and do not add a synthetic `fontWeight`. This avoids double-bold on iOS and inconsistent weight on Android.

### D3. The 8pt grid governs layout, not letterforms

Layout spacing uses Carbon's scale: 2, 4, 8, 12, 16, 24, 32, 40, 48, 64.

- Page gutter: 16; 24 at 600pt width and above.
- Section gap: 24.
- Inner gap: 8.
- Control height: 48.
- Tall row: 64.
- Content maximum width: 640.
- No 20pt spacing; the current `space.xl = 20` is removed.

Type leading is Carbon's own: 16, 18, 20, 22, 24, 28. Leading is not forced onto the 8pt scale; doing so would either clip Plex or open the answer too far.

Named exceptions to the 8pt grid:

- 1pt structural rule (Carbon's border width).
- 2pt focus ring.
- 3pt active/progress rule.
- 16pt and 20pt icons (Carbon's icon grids).
- 20pt inline citation chip.
- 24pt source index.

Structural rules use `borderWidth: 1`, not `StyleSheet.hairlineWidth`. The mock uses a 1px rule; a hairline varies by density and reads as a different system on a 3x screen. This is a deliberate change from the current app.

### D4. Semantic color: 90% neutral, 10% signal

Carbon White theme values:

| Token | Hex | Role | Contrast on White |
| --- | --- | --- | --- |
| `background` | `#ffffff` | Page | — |
| `layer` | `#f4f4f4` | Composer field, active row, skeleton bed | — |
| `border-subtle` | `#e0e0e0` | Section rules, row dividers | 1.32:1 (non-text) |
| `border-strong` | `#8d8d8d` | Composer baseline | 3.32:1 (non-text) |
| `text-primary` | `#161616` | Primary text | 18.1:1 |
| `text-secondary` | `#525252` | Secondary text | 7.81:1 |
| `text-helper` | `#6f6f6f` | Labels, meta, placeholder | 5.02:1 |
| `action` | `#0f62fe` | Links, primary buttons, citations, focus | 5.0:1 |
| `action-pressed` | `#0043ce` | Pressed action | 7.79:1 |
| `verified` | `#24a148` | Check icon only | 3.35:1 (icon) |
| `error` | `#da1e28` | Error rule and icon | 5.0:1 |
| `warning` | `#f1c21b` | Reserved; not used as text | 1.68:1 (not text) |
| `highlight` | `#d0e2ff` | Exact-offset source highlight | 13.79:1 with Gray 100 |
| `text-disabled` | `rgba(22,22,22,0.25)` | Disabled label | Exempt for disabled UI |

Rules:

- Blue 60 is the only action accent. It marks citation chips, links, primary buttons, focus, and the active source rule. It is never a heading or decoration.
- Green 50 is only the verification check icon. It never carries text; its 3.35:1 contrast does not meet 4.5:1.
- Red 60 is only the error rule and icon; the error title stays Gray 100.
- Yellow 30 is reserved for progress or caution and is not used as text on white.
- The page stays neutral; color is wayfinding, not atmosphere.
- Placeholder text uses Gray 60, not Carbon's 40% black. This is the single intentional contrast deviation: 40% black is about 2.7:1 and fails AA for a 16pt input hint.

### D5. Square surfaces, no elevation

The app uses radius 0 for the composer field, send button, citation chip, source index, rows, and buttons. The round device chrome in the mock is presentation, not app UI.

There are no shadows, elevation, or blur. Structure comes from 1pt Gray 20 rules and Gray 10 layers. The active source row uses a 3pt Blue 60 inset rule and Gray 10 background, not a shadow.

Focus is a 2pt Blue 60 ring with a 1pt White inset where the platform supports keyboard or pointer focus. The ring must not change layout; draw it inside the control's bounds.

### D6. Surface composition: answer, citation map, folded rail

The assistant response is one column on the page:

1. Query block: label, query, 1pt rule.
2. Answer header: `Answer` label and a green check with `3 selected`.
3. Answer: the exact consolidated sentences, with numbered chips at segment ends.
4. Meta: `3 sentences · 3 cited · 26 retrieved · 0 rejected` in mono.
5. Rail: one 48pt `Sources` row, folded by default.
6. Composer: fixed at the bottom.

There is no `RESULTS` header, no `CONSOLIDATED` box, and no quote cards. The answer is not placed on a colored card; the page itself is the surface. The rail is the only disclosure.

Citation mapping:

- The chip number is `segment.citation`.
- Tapping a chip expands the rail if folded, scrolls the matching row into view, and marks it active. It does not navigate away.
- Tapping a rail row opens the source detail at the exact `start` and `end` offsets.
- The rail lists cited sources first, in citation order, then the remaining retrieved sources in their original order.
- The folded row says `Sources` and `3 cited`. It does not repeat the total; the expanded state and the meta line carry the total.

The answer text is never rewritten, summarized, or split into new sentences. The chips sit after the segment text with a thin space so the sentence still reads naturally.

### D7. Truthful states, in the assistant slot

The current `RunStatusBar` sits between masthead and thread and appears/disappears, moving the page. The new status lives where the answer will be, inside the assistant message slot. It reserves a 64pt block and is replaced in place.

| State | What appears | What is announced |
| --- | --- | --- |
| Idle | Empty state; no assistant block | — |
| Searching | 16pt blue spinner, `Searching sources` label | `Searching sources` (polite) |
| Still searching | After 8s: `Still searching` plus 48pt `Cancel` | `Still searching` (polite) |
| Retrying | `Retrying in 3s · attempt 2 of 3` plus `Cancel` | The retry line (polite) |
| Success | Answer block, meta, folded rail; status removed | `Answer ready. 3 sentences from 26 sources.` |
| Error | Inline red rule, error title, message, code, `Retry` | Error title and message (assertive) |
| Cancelled | `Search cancelled` plus `Try again` | `Search cancelled` (polite) |

Rules:

- No fake percentage and no fake skeleton prose. The app cannot know how many sources are selected until the run returns.
- No full-screen spinner and no blocking modal.
- The status block is 64pt minimum, so replacing it with the answer does not jump the composer.
- After success, the viewport anchors at the answer header, not the bottom of a long answer. The reader sees the first line; they scroll for the rest.
- On send, the thread scrolls to the new query. The keyboard stays open until the user dismisses it.
- A run that exceeds 120s ends in the error state. The runtime change owns the budget; the surface owns the terminal presentation.
- The error message is human: `Search didn't finish` plus a short cause. The technical code appears in `code-01`. The API URL is not printed in the UI; it belongs in diagnostics.
- Cancel aborts the request and preserves the query. Retry reuses the query and never appends a second answer for the same send.

### D8. History is part of the same system

History rows use the same 16pt gutter, 64pt minimum height, 1pt rule, and type roles as source rows.

- Title: query, `body-compact-01`, two lines maximum.
- Meta: `Current · 3 selected · 26 sources` or `3 selected · 26 sources`, `code-01`, Gray 60.
- Trailing: a 16pt arrow, Blue 60. The current thread gets a 3pt Blue 60 inset and Gray 10 background; its meta starts with `Current`.
- Pressed: Gray 10 for 70ms. Busy: a 16pt blue spinner replaces the arrow; the row reports `busy`.
- Opening awaits the thread switch and history load before navigating back. If the switch fails, the list stays, the row stops busy, and an inline error with `Retry` appears. A failed load must not look like an empty thread.
- The list has three skeletons while loading with no cache; a cached list with an inline error when the API is down; an empty state only when the API confirms zero threads.
- `New thread` is a fixed 48pt blue button above the safe area, not a scrolling footer.

The working tree hides the `SAVED THREADS` subtitle. Keep it hidden. The screen title becomes `Past threads` in `heading-03`, not uppercase.

### D9. Fonts and icons are local assets

Fonts:

- `@expo-google-fonts/ibm-plex-sans` for 400 and 600.
- `@expo-google-fonts/ibm-plex-mono` for 400.
- Load in `root-layout.tsx` with `useFonts`; hold the first frame on a blank White view until the faces are ready; fall back to the system stack if loading fails.
- No Google Fonts CDN at runtime. The mock's local woff2 files are web assets and are not used by React Native.

Icons:

- `react-native-svg` with a small local set: menu, back, chevron, arrow-right, check, error, send-up.
- 16pt for inline and list icons; 20pt for masthead and send.
- 1.5pt stroke, square caps, currentColor.
- No icon font and no emoji as iconography.

### D10. Motion is short and state-driven

| Token | Value | Use |
| --- | --- | --- |
| `fast-01` | 70ms | Press feedback |
| `fast-02` | 110ms | Small fades |
| `moderate-01` | 150ms | Rail disclosure, chevron, answer arrival |
| `moderate-02` | 240ms | Larger state changes, if needed |

Easing: Carbon productive standard `cubic-bezier(0.2, 0, 0.38, 0.9)`.

No height animations; they fight text layout and scroll anchoring. The rail uses a fade plus chevron rotation, and the rows appear in place. Reduce Motion disables the fade, the chevron rotation, and the skeleton pulse; state changes become instant.

### D11. Accessibility is a requirement, not a pass

- Contrast: AA for text; 3:1 for icons and focus. Green 50 is icon-only; Yellow 30 is not text.
- Targets: 48pt controls and rows. Inline citation chips are 20pt visual triggers; because inline text cannot carry a 44pt hit area, the 48pt disclosure and 64pt rail rows are the equivalent accessible path. Chips are separated by sentence text, satisfying WCAG 2.5.8's spacing exception.
- Screen reader: answer text reads in order; each chip is a link labelled `Citation 1 of 3, <source title>`; the rail toggle reports expanded; rows report source title, host, and index; current thread reports selected; busy rows report busy.
- Status messages: `accessibilityLiveRegion="polite"` for searching/retrying/cancelled; `assertive` plus a direct announcement for errors; a completion announcement after success.
- Dynamic Type: allow scaling up to 2.0; rows use `minHeight` and grow; source titles clamp at two lines but do not clip the text; chips grow with their label. Test at 200% on iOS and Android.
- Reduced Motion: read `AccessibilityInfo.isReduceMotionEnabled()` and subscribe to changes; instant state changes when enabled.
- Focus: visible 2pt Blue 60 ring on iPad pointer and keyboard; logical order; no focus trap.
- No color-only meaning: the check has a label, the error has an icon and title, the active source has an index fill plus a rule.

### D12. Architecture

Keep the existing runtime and data flow. Split the answer surface into small components so the 100-line rule stays intact:

```
apps/app/
  lib/
    tokens.ts            colors, fonts, type roles, spacing, layout, motion
    type-styles.ts       StyleSheet objects for each role (optional split)
  components/
    answer/
      answer-block.tsx   answer, header, meta
      citation-chip.tsx  inline numbered chip
      source-rail.tsx    folded row, rows, view-more
      run-status.tsx     searching, retrying, cancelled
      answer-error.tsx   inline error
    masthead.tsx
    bottom-composer-dock.tsx
    retrieval-document.tsx  composes the answer surface
  app/
    index.tsx            thread, status slot, scroll anchor
    threads.tsx          history rows and states
    sources.tsx          source detail
```

`retrieval-document.tsx` becomes a composer, not a 188-line style dump. The answer text still comes from `consolidateSelections(response)`; the citation offsets still come from its segments.

The run machine already exposes attempt, maxAttempts, status, and error. The surface consumes that state; it does not invent a second state machine. The terminal budget and request cancellation belong in `http.ts` / `api.ts` / `adapter.ts`, not in the view.

### D13. Runtime hypotheses to confirm before fixing

These are hypotheses, not conclusions. The implementation session must reproduce, instrument, and confirm before changing behavior.

| Symptom | Code fact | Hypothesis | Confirmation |
| --- | --- | --- | --- |
| Run never finishes | `select` uses `timeoutMs: 180_000` and `retries: 2`; the UI has no cancel | A stalled or unreachable API can keep `Searching` visible for up to ~9 minutes | Log resolved `API_URL`, attempt start/end, abort reason, server receipt |
| Run never finishes | API base derives from `Constants.expoConfig.hostUri` or localhost | The simulator may resolve a host the API is not reachable on | Print `API_URL` on failure; curl `/health` from the simulator's network |
| Past thread does not open | `openThread` calls `switchToThread` and then `router.back()` without awaiting | Navigation can dismiss the list before the switch/load resolves, or the switch rejects silently | Log switch/load promise settlement; add a test around the open flow |
| Past thread looks empty | `createApiHistoryAdapter.load()` catches all errors and returns an empty repository | A failed history load is indistinguishable from a thread with no messages | Return a typed failure and test the difference |
| History looks empty | `ApiThreadListAdapter.list()` catches errors and returns the cache or `[]` | An API outage looks like "No threads yet" | Separate `loading`, `empty`, and `error` states |

The fix must add tests that fail before the change. No symptom patches.

## Micro-detail specification

### Conversation screen rhythm

| Region | Geometry | Type | Color |
| --- | --- | --- | --- |
| Masthead | 48 high; padding 0 16; 1pt bottom rule; 48 target | Icon 20 | Gray 100 on White; Gray 20 rule |
| Content | 16 top; 16 bottom; 24 between query and answer | — | White |
| Query block | label 16, gap 4, query 28, 16 bottom, 1pt rule | `label-01` / `heading-03` | Gray 60 / Gray 100 |
| Answer header | 16 high; label left, check + count right; gap 4 | `label-01` | Gray 60 / Gray 70; check Green 50 |
| Answer | gap 8 from header; leading 24 | `body-02` | Gray 100 |
| Meta | gap 8; wraps | `code-01` | Gray 60 |
| Rail | gap 16 from meta; 1pt top rule; toggle 48 | `heading-01` / `code-01` | Gray 100 / Gray 60 |
| Source row | min 64; padding 8 0; gap 12; 1pt bottom rule | `body-compact-01` / `code-01` | Gray 100 / Gray 60 |
| Composer dock | 12 top; 16 gutter; 12 bottom + safe area; 1pt top rule | `body-compact-02` | Gray 10 field; Gray 20 rule |

### Citation chip

| Property | Value |
| --- | --- |
| Box | 20 × 20 minimum; padding 0 4; margin 0 2 |
| Border | 1pt Blue 60 |
| Radius | 0 |
| Label | `code-01` 12/16 |
| Default | Blue 60 text on White |
| Active | White text on Blue 60 |
| Alignment | On the text baseline; does not increase line height |
| Pressed | Blue 70 border and text |
| Accessibility | Link; `Citation n of 3, <title>` |

The chip must not turn the answer into a row of buttons. It is a small marker with a border; the sentence remains the primary reading surface.

### Source rail

| Element | Value |
| --- | --- |
| Folded toggle | 48 high; full width; `Sources` heading-01; `3 cited` code-01; chevron 16 |
| Expanded rows | 64 minimum; padding 8 0; 1pt bottom rule |
| Index | 24 × 24; 1pt Gray 30; `code-01` Gray 70; active Blue 60 fill / White |
| Title | `body-compact-01` 14/18; two lines maximum |
| Host | `code-01` 12/16; Gray 60; one line ellipsis |
| Arrow | 16; Blue 60 |
| Active row | Gray 10 background; 3pt Blue 60 inset; padding-left stays 16 |
| View more | 48 high; Blue 60; `View 23 more sources`; chevron 16 |
| Collapse | After expansion, the same row becomes `Show cited only` |

### Run states

| State | Geometry | Type | Color |
| --- | --- | --- | --- |
| Searching | 64 min; 16 spinner; gap 12 | `label-01` | Blue 60 spinner; Gray 70 label |
| Still searching | Same; 48 Cancel at right | `label-01` | Gray 70; Blue 60 action |
| Retrying | Same; attempt line; Cancel | `label-01` | Gray 70; Blue 60 action |
| Error | 3pt left rule; padding 16; gap 8; 48 Retry | `heading-01` / `body-compact-01` / `code-01` | Red 60 rule and icon; Gray 100 title; Gray 70 body; Gray 60 code |
| Cancelled | 64 min; `Search cancelled`; 48 Try again | `label-01` | Gray 70; Blue 60 action |
| Success | Answer block | — | — |

### History

| Element | Value |
| --- | --- |
| Screen title | `Past threads` heading-03; top 8 |
| Row | 64 min; 12 padding; 1pt bottom rule; full-row target |
| Title | `body-compact-01` 14/18; two lines |
| Meta | `code-01` 12/16; Gray 60 |
| Current | 3pt Blue 60 inset; Gray 10 background; meta starts `Current` |
| Arrow | 16 Blue 60; replaced by 16 Blue 60 spinner when busy |
| Skeleton | 3 rows; 64; Gray 20 bars on White; 1.5s pulse; static under Reduce Motion |
| Empty | `No past threads yet.` + `Ask a question to start one.`; 24 gap |
| Error | 3pt Red 60 left rule; `Couldn't load past threads`; Retry 48; cached rows below |
| New thread | Fixed 48 Blue 60; White `New thread`; 16 gutter; safe-area bottom |

### Source detail

| Element | Value |
| --- | --- |
| Masthead | 48; back target 48; `Back` label-01 |
| Eyebrow | `Source` label-01 Gray 60 |
| Title | `heading-03` Gray 100; wraps |
| URL | `code-01` Blue 60; underlined; 2 lines |
| Offset | `code-01` Gray 60; `Offset 168–437` |
| Rule | 1pt Gray 20; 16 margin |
| Body | `body-02` 16/24; Gray 100 |
| Exact span | Blue 20 background; Gray 100 text; no padding |
| Loading | 16 spinner + `Loading source` |
| Error | 3pt Red 60; `Couldn't load source`; Retry 48 |

### Composer

| Element | Value |
| --- | --- |
| Dock | 1pt top rule; 12 top; 16 gutter; 12 bottom + safe area |
| Field | Gray 10; 1pt Gray 50 bottom rule; min 64; max 120; padding 12 12 8 16 |
| Input | `body-compact-02` 16/22; Gray 100; placeholder Gray 60 |
| Focus | 2pt Blue 60 bottom rule; no height change |
| Send | 48 × 48; Blue 60; White icon 20; disabled Gray 20 / Gray 50; pressed Blue 70 |
| Gap | 12 between input and send |

## Interaction foundations

| Decision | Foundation |
| --- | --- |
| Answer first, counts last | Serial position effect (Laws of UX); value before machinery (Growth.design) |
| One primary action; sources folded | Hick's law (Laws of UX); progressive disclosure (IxDF, patterns.dev) |
| 48pt controls and 64pt rows | Fitts's law (Laws of UX); 44pt minimum (Apple HIG); WCAG 2.5.8 |
| Blue action, green check, red error | Von Restorff (IxDF); semantic color, not decoration |
| Status in the answer slot within 400ms | Doherty threshold (Laws of UX); visibility of system status (IxDF) |
| Cancel every long run | User control and freedom (IxDF heuristics) |
| Retry with the query preserved | Error prevention and recovery (IxDF); Checklist Design error state |
| Numbered citation map | Recognition rather than recall (IxDF); inline citation pattern (Checklist Design) |
| Same rows and tokens across screens | Consistency and standards (IxDF); Jakob's law (Laws of UX) |
| No pipeline chrome after the answer | Aesthetic and minimalist design (IxDF); Tesler's law (Laws of UX) |
| Calm, complete ending | Peak-end rule (Laws of UX) |
| Folded rail, expanded on demand | Accordion pattern (Checklist Design); progressive disclosure (patterns.dev) |
| Skeleton for history, spinner for answer | Skeleton screens (patterns.dev); no fake answer content |
| Accessible name, role, state, live region | WCAG 2.2 AA: 1.4.3, 1.4.11, 2.4.7, 2.5.8, 4.1.3; Apple HIG |

Checklist Design pass: citation, accordion, empty state, loading state, error state, success state, disabled button, overflow, touch target, focus, and reduced motion are all specified above.

## Risks / Trade-offs

- **Plex at tight leading can clip descenders on Android.** → Use Carbon leading, leave Android font padding on, and verify at 200% text.
- **16/24 answer adds height.** → Cards are gone; the answer still fits one screen for the live run. Verify with the 3-sentence run and a 5-sentence run.
- **1pt rules read heavier than the current hairline.** → Carbon uses 1px; screenshot at 2x and 3x and compare. If it reads too heavy, the fallback is a 0.5pt rule only on 3x, but that needs a new decision.
- **Inline chips are 20pt, below Apple's 44pt.** → The 48pt disclosure and 64pt rows are the full-size path; chips are a shortcut and pass WCAG's spacing exception. Do not make the whole answer a tap target.
- **Dynamic Type fights fixed rows.** → Rows use `minHeight`; source titles clamp at two lines; test at 200%.
- **Font loading can flash the system face.** → Hold the first frame; fall back silently if loading fails.
- **The two runtime failures may share a cause.** → Confirm before fixing; do not add retries to hide a dead request.
- **Web will diverge visually.** → Accepted for this change; schedule a web pass separately.
- **Component test harness may not exist.** → Use pure logic tests for HTTP/history and manual visual/a11y passes for UI; add RNTL only if the session can justify the setup.

## Migration Plan

1. Reproduce and fix the runtime failures; add the failing tests first. This unblocks meaningful visual verification.
2. Land tokens, fonts, and icons in one commit. No screen behavior changes yet.
3. Land the shell (masthead, composer, empty state) and verify the app still runs.
4. Land the answer block, chips, rail, and states.
5. Land history and source detail.
6. Run the accessibility and visual QA passes; capture screenshots beside the approved mock.
7. Review the diff in three passes: spec compliance, code quality, domain integrity.

Rollback: each step is a separate commit. Tokens are shared but there is no data migration; reverting the token commit restores the current palette. Web is untouched. The API and database are untouched.

## Open Questions

- Which simulator and OS is the review device? What is `API_URL` inside it? Can we capture both failures with logs?
- Do we add a React Native component test harness now, or keep UI verification manual and test only the pure HTTP/history logic?
- Should the meta line keep all four counts, or collapse to `3 sentences · 26 sources`?

Resolved during spec writing: the run budget is 120s (`run-lifecycle`); fonts come from `@expo-google-fonts` (D9); the hidden brand, subtitle, and hero copy stay hidden (`app-shell`, `thread-history`).

## Root Cause (2026-11-13 — runtime reliability phase)

Review device: Radon IDE's embedded simulator — iPhone 15 Pro, iOS 18.6, UDID 4E79D497-E0F7-4140-8812-C063F089905F, device set under `~/Library/Caches/com.swmansion.radon-ide/Devices/iOS`. `EXPO_PUBLIC_API_URL=http://localhost:8787` (repo-root `.env.local`, symlinked into `apps/app/`). Radon's own Metro process (PID 51163, port 53563) exited before the session began; Expo Go 58.0.7 runs the app on a plain Metro restarted for verification (port 8082, no reproduction flags in the final bundle). Radon's `simctl` binary must be called directly (`/Library/Developer/PrivateFrameworks/CoreSimulator.framework/Versions/A/Resources/bin/simctl` with `--set`), because `xcrun` points at CommandLineTools and FlowDeck cannot enumerate the custom device set.

Past threads did not open because the stored export is a broken chain. Turso holds exactly one message for `__LOCALID_phavoe7cbjq` — the assistant answer (`SaWdZ8w`, `parent_id lKYPvmz`, created 2026-11-07) — and the user message was never persisted; the adapter's history append writes best-effort with failures swallowed, and a cold Turso write window passes silently. On load, assistant-ui's `withoutOrphanedMessages` drops every message whose parent is absent from the import, so the thread resolved with zero messages and the past-thread row landed on an empty hero. The open was not broken; the data import was.

Queries never finished because the budgets disagreed. The app's `/health` probe timed out at 5s while a cold Turso `select 1` took 6.4–7.6s (direct bun probes), so a healthy but slow API reported `offline`. And `select()` allowed three attempts of 180s plus backoff (~9.5 minutes) with no overall cap and no cancel path wired at send time, so any stalled upstream pinned the interface to Searching indefinitely. Transport failures surfaced as `REQUEST_FAILED` with the raw error message, which contained the resolved API URL — forbidden by the run-lifecycle failure scenario.

Fix (2026-11-13): `requestJson` gained an overall `budgetMs` shared by attempts and retry waits; `select()` uses a 120s budget and 120s per-attempt cap; `health()`, `listThreads()`, and `getThread()` timeouts rose from 5/8s to 15s to clear cold Turso latency; the adapter maps `HttpError` codes to truthful codes (`NETWORK`, `TIMEOUT`) and strips any resolved URL from error messages; history `load()` re-roots orphans (a parent absent from the export) instead of letting the runtime drop them, merges the in-memory optimistic history over a lagging remote export (local wins on conflict), returns local content when the remote fails and local data exists, and otherwise throws `HistoryLoadError('HISTORY_UNAVAILABLE')` rather than a silently empty repository.

Verified: `bun run test` — 46 tests pass (8 were red before the fix, exactly one per failing behavior: budget cap, URL leak in timeout message, URL leak in transport message, 120s `select()` cap, history failure vs empty, orphan stitch, local+remote merge, truthful error code). Manual reproduction on the review device — the previously inert `__LOCALID_phavoe7cbjq` now opens and renders its stored answer; a mock-good `/api/select` completed once per send with no duplicate answer on reopen. History-load failure versus empty is now distinguishable at the adapter boundary; the Carbon UI can bind it to an inline error with retry in tasks 5.x and 6.4–6.5.

Discarded hypotheses: the simulator cannot reach the API (it can — list, health, threads, and messages all returned 200 from the app); the history database is empty (it is not — the assistant row exists; the chain is broken); the tap is swallowed (it is not — `mainThreadId` switched to the target before and after the fix; only the imported messages were absent).

Note: `api.groq.com` returns HTTP 403 `Access denied. Please check your network settings.` from this network (direct minimal probe with the dev key). Every real `/api/select` currently fails `llm_unavailable`. Success-path verification ran against a temporary `mock:good` API on port 8788; `.env.local` was used only to redirect `EXPO_PUBLIC_API_URL` to that instance during verification and restored byte-for-byte afterwards. The component test-harness question is resolved: pure logic tests in vitest for `apps/app/lib`; UI states remain on the manual pass (Carbon tasks 5.10/9.x). The meta-line shape question stays open for the answer-surface pass (task 4.4).

## Amendment 2026-11-13 — reading layer

Numbering mismatch, reproduced 2026-11-13 with a deterministic synthetic run (two prompts; script kept out of the repo): `pipeline.ts` assigns `citation` in selection order; the `sources` array is id-sorted via `compareText`; `SourcesCarousel` labels rows `index + 1` over that array. Footnotes `[1]` → zeta-sky, `[2]` → zeta-volcano while the screen badges 1..4 name alpha-sky, alpha-volcano, zeta-sky, zeta-volcano — the reader matches the wrong source to every footnote.

Adjacent, read (not device-reproduced): the carousel pushes `/sources` without `runId`, so `sources.tsx` resolves no response and no range — the `Not loaded` terminal state is by construction, not a network failure. Rows must carry the run identity; absence of a range renders the full text, never `Not loaded`.

Fix direction: one `sourceId → citation` map shared by chips, rail, and references; the flat positional list is replaced by the cited-first references list already specified in the conversation-surface capability; scroll anchors, a 65–75ch measure above 600pt, a copyable query, toasts, and haptics land as Phase 10 tasks.
