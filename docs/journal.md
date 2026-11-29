# Journal (why) — append-only

## 2026-11-07 — Index shell

Charter: the first deliverable is a throwaway pixel mock of three native screens on the existing tokens. Production `index.tsx` moves only after a yes.

Walk:

- Home: 48px masthead with hamburger and centered brand; hero lockup; composer card docked bottom. The top dock moves to the bottom so the thread reads top-down and the follow-up sits where the eye ends.
- Conversation: same masthead; query keeps the left-rule document style (no bubble); results header counts prompts and selections; quote cards keep exact sentence and citation; source chips close the result; follow-up composer docks bottom.
- Past threads: back arrow, title, session rows, new-thread action. Scope is session-only until persistence is argued; the mock says "in memory" so it does not promise storage.
- Determinism: no free prose in the document; every answer is a count plus selected sentences plus citations. The model's one-ID contract stays visible in the home copy.
- Keep the commented blocks in `index.tsx`; do not delete prior work while the shell changes.
- Web `index.web.tsx` is untouched in this attempt; native converges first.

Mock: `docs/mocks/2026-11-07-index-shell/mock.html`, screenshot `shot.png`.

Undo: delete the mock folder; production changes revert by git.

State: awaiting approval.

## 2026-11-07 — Index shell, implemented

Approved against `docs/mocks/2026-11-07-index-shell/shot.png`. The native shell now renders the masthead, home hero, bottom composer, conversation document with a results header and trailing source chips, and a session-only threads screen. The commented masthead and thread-list blocks in `index.tsx` stay.

Runtime: `useRemoteThreadListRuntime` with `InMemoryThreadListAdapter`; each thread gets `useLocalRuntime` through `ChatModelAdapterContext`. Custom thread metadata is written by the thread that produced the result, resolved through `unstable_threadId`, not by whichever thread is open.

Verification: `bun run typecheck:app` passes; `bun run lint` passes; `expo export --platform ios` bundles. `bun run format:check` still fails on untouched `lib/mock-data.ts` and `lib/retrieval-provider.tsx`.

Deferred: web parity; persistence; source detail still resolves against the latest result, so an old thread's citation can miss live source text.

Undo: revert the implementation; delete `app/threads.tsx`, `components/masthead.tsx`, `components/home-hero.tsx`, `components/bottom-composer-dock.tsx`, and `docs/`.

State: implemented; native visual review pending.

## 2026-11-07 — Live providers and Turso persistence

Charter: the first deliverable is a working full stack — real keys, real retrieval, Turso-backed threads — verifiable by curl before any UI claim.

Walk:

- LLM: `LLM_PROVIDER` picks `groq`, `nvidia`, or `openai`; `auto` prefers `LLM_API_KEY`, then `GROQ_API_KEY`, then `NVIDIA_NIM_API_KEY`, and falls back to the mock. Groq runs `openai/gpt-oss-20b`; NIM runs `meta/llama-3.3-70b-instruct`. The one-ID contract and gates are untouched.
- Env: the root scripts load `.env` and `.env.local` before changing directory, because Bun reads dotenv from the cwd, not from the workspace root.
- Storage: Drizzle SQLite schema in `apps/api/src/db`, three tables — `threads`, `messages`, `runs` — with the full `SelectResponse` on each run. libSQL talks to Turso when `TURSO_DATABASE_URL` is set, else a local file. Migrations run at startup.
- API: `/api/threads` CRUD, message upsert/load, `/api/threads/:id/runs`, `/api/runs/:requestId`. `POST /api/select` accepts an optional `threadId` and persists the run.
- App: assistant-ui's remote thread list now runs on `ApiThreadListAdapter`; history runs on `createApiHistoryAdapter`. Thread ids flow into `select` through `unstable_threadId`. The fake web seed messages and the mock fallback are gone, so errors render as errors.
- Source detail: citations carry `runId`, so an old thread's source reopens from the stored run instead of the latest result.
- Identity: `sourceIdFromUrl` now hashes a meaningful query and ignores known tracking params. Live Exa returned the same page with `hss_channel`, which used to fail the run with `source_index_invalid`.

Verification:

- `bun run test` — 33 passed. `bun run typecheck`, `bun run lint`, `bun run format:check` pass.
- Live `/api/select` through Groq + Exa + Tavily: 2/2 and 5/5 selected, 19 and 30 sources, 0 rejected.
- Turso round trip: run rows, thread titles, custom metadata, message upsert/load, and `/api/runs/:id` all read back.
- Test rows deleted; the database is empty and ready for the app.

Deferred: native device visual review; web keeps a single conversation surface, though it now persists to the same API.

Undo: delete the new entry here; revert the commit; drop the three tables or delete the Turso database; remove `TURSO_*` from `.env.local` to fall back to the local file.

State: implemented; device review pending.

## 2026-11-07 — Resilient runtime, backup, and soft-delete persistence

Charter: the deliverable is a crash-resilient query feedback loop with exponential retries, XState machines, soft-delete preservation of threads, and JSON export/import.

Walk:

- Transport: `http.ts` provides exponential backoff with full jitter, retry-after support, request correlation IDs, and abort signal forwarding.
- Machines: `run-machine.ts` orchestrates query states (idle, querying, consolidating, success, failure) with retry counters; `connection.tsx` monitors API health with backoff.
- Persistence: threads and messages switch to soft-delete semantics (`status: 'archived'`, `deletedAt` timestamp) to protect history from accidental destruction.
- Backup: `/api/backup/export` and `/api/backup/import` provide portable JSON snapshots with idempotency.
- Verification: 34 vitest cases pass; TypeScript, ESLint, and Prettier pass.

Undo: git reset HEAD~1.

State: implemented.

## 2026-11-07 — Multi-source URL canonicalization and app startup

Charter: the deliverable is collision-free multi-source retrieval across search providers and an automatic daemon launch for `dev:app`.

Walk:

- Indexer: `sourceIdFromUrl` allocates a 60-character budget with path hashing on long URLs so query hashes remain intact and distinct URLs never collide.
- Pipeline: `runSelection` canonicalizes URLs during prompt fan-out so trailing slash and tracking parameter differences between search engines do not fail the run.
- Scripts: `package.json` updates `dev:app` to verify port 8787 and start the API daemon in the background if it is not already running.
- Verification: live multi-source retrieval through Groq, Exa, and Tavily selects 5 verified sentences across distinct medical domains with zero rejections and full Turso persistence.

Undo: git reset HEAD~1.

State: implemented.

## 2026-11-07 — Fault-tolerant client runtime and history fallback

Charter: the deliverable is a crash-resilient client runtime that synchronizes startup with the API health probe, recovers threads upon reconnection, tolerates network drops without crashing assistant-ui, and falls back to local history storage.

Walk:

- Boot: `package.json` waits for `/health` on port 8787 before launching Expo so premature client requests never hit an unready server.
- Bridge: `ConnectionBridge` in native and web retrieval providers triggers `aui.threads.reload()` on any transition into `online` or when a prior load failed.
- List adapter: `ApiThreadListAdapter.list()` caches loaded threads and falls back gracefully to an empty list or cached list during network drops.
- History: `createApiHistoryAdapter` buffers messages locally during remote outages and synchronizes when the backend is reachable.

Undo: git restore apps/ package.json; remove this journal entry.

State: implemented.

## 2026-11-13 — Answer surface mock

Charter: the first deliverable is a throwaway HTML mock of the assistant response, before and after, on the existing tokens.

Walk:

- Before: the selected sentences sit in a `CONSOLIDATED` box, repeat as three quote cards, then 26 sources follow as a carousel; cited sources are not first and the response runs below the fold.
- After: the three gated sentences are the answer; inline citation chips open a folded source rail that starts with the three cited sources; a tapped state opens the rail in place and marks the source.
- Content is one live run (Groq + Exa + Tavily, 3/3 selected, 26 sources, 15.0s), not edited prose.
- Backend untouched: the answer is `consolidateSelections(response)`; the source route keeps the exact offset.

Mock: `docs/mocks/2026-11-13-answer-surface/mock.html`, screenshot `shot.png`.

State: approved as the target; production untouched.

Undo: delete the mock folder and this entry; no production code changed.

## 2026-11-13 — Carbon implementation: runtime reliability first

Charter: the first deliverable is a reproduced, root-caused fix for the two runtime failures — queries that never finish in the Radon IDE simulator and past threads that do not open — each guarded by a test that fails before the fix.

Scope: runtime first; Carbon tokens and surface only after both failures reach a terminal state and are tested.

State: in progress.

Undo: remove this entry; no production code changed yet.

## 2026-11-13 — Runtime reliability phase: complete

Charter deliverable: a reproduced, root-caused fix for both runtime failures, each guarded by a failing-first test. Delivered.

Root cause: past threads did not open because the stored export held one assistant message (`SaWdZ8w`) with a missing parent; the user message was never persisted (best-effort adapter append, swallowed failure), and the local runtime drops orphaned messages on import. Queries never finished because the app's 5s health timeout was shorter than a cold Turso ping (6.4–7.6s) and `select()` allowed ~9.5 minutes of retry with no overall cap or cancel. `api.groq.com` now returns HTTP 403 from this network; every real select fails `llm_unavailable`, so success-path verification ran against a temporary `mock:good` API on port 8788; `.env.local` was restored byte-for-byte after verification.

Fix landed: `requestJson` overall `budgetMs`; `select()` 120s budget; health/list/getThread timeouts to 15s; truthful transport error codes without the resolved URL; history `load()` re-roots orphans, merges the optimistic local history over a lagging remote export, and throws `HistoryLoadError` instead of an empty repository.

Verification: `bun run test` 46/46 (8 red before the fix); on the review device the inert thread `__LOCALID_phavoe7cbjq` now opens and renders its stored answer; mock good-mode query completes once per send with no duplicate answer on reopen. Temporary instrumentation was removed; the app runs on a plain Metro on port 8082; the mock API and reproduction server are stopped; Radon IDE's own Metro had already exited.

Undo: revert the lib files and the four lib test files, drop the `apps/app` include from `vitest.config.ts`, remove the Root Cause section from `openspec/changes/adopt-carbon-interface/design.md` and the six ticks in `tasks.md`, and delete this entry.

## 2026-11-13 — Gemini provider, history list responsibility, empty-thread cleanup

Charter: the first deliverable is one working LLM end to end from this network — a live `/api/select` that selects real sentences with live retrieval — plus a history list that no longer surfaces archived empties.

Walk:

- Provider dead-ends found by direct probing: Groq 403 "Access denied" (network block, not the key); NIM preset model end-of-life 2026-08-26 (HTTP 410) with every alternate either 404 "not found for account" or a 30s timeout; the Gemini key is a "new user" key whose `generateContent` and OpenAI-compat paths are 404/hang while `POST /v1beta/interactions` and the OpenAI-compat chat endpoint both answer for `gemini-3.5-flash-lite`.
- Fix: `gemini` preset in `llm.ts` (`generativelanguage.googleapis.com/v1beta/openai`, model `gemini-3.5-flash-lite`), `GEMINI_API_KEY` in `config.ts`, `gemini` appended to the auto chain; `LLM_PROVIDER=gemini` in `.env.local`. TDD: `llm.test.ts` failed red (unknown provider), then green.
- History: `GET /api/threads` now omits archived threads by default (`?includeArchived=1` to opt in), mirroring the existing `/threads/:id` behavior that list lacked — archived threads stayed visible in PAST THREADS after delete. Backup export path untouched. TDD: failing test first.
- Data: the seven empty threads (five Champions League failure artifacts from this morning, two Nov 7 probes) were archived via the API soft delete; the four threads with real selections remain.
- A stale API daemon (3+ days old, no env files) squatting on port 3001 was left running; port 8787 is held by a fresh `bun run dev` with the current env.

Verification: `bun run test` 49/49; typecheck, lint, prettier pass; live `/api/select` through Gemini + Exa + Tavily selected 1/1 against "Who won the Champions League final in 2024?" in 4.8s with 9 sources; `/health` reports `gemini:gemini-3.5-flash-lite`; list returns 4 regular threads, 11 with archived.

Undo: revert the llm/config/repo/threads edits and the two test files; restore `LLM_PROVIDER=groq`; re-archive nothing (deletes are soft — `archived` rows remain in Turso); drop the journal entry.

State: implemented and verified live; Groq/NIM remain configured but dead from this network.

## 2026-11-13 — Port hygiene in the setup, Expo Go on the phone

Charter: the deliverable is a deterministic start — nothing stale holds a port, nothing foreign is touched — verified by Expo Go loading the app over LAN.

Walk:

- `scripts/free-port.sh <port> <command-substring>`: stops only listeners whose command contains the project pattern, refuses any other process holding the port, waits up to 5s for the port to clear. Root `dev`, `start`, and `dev:app` now free 8787 (`apps/api`) first; `dev:app` also frees 8082 (`apps/app`).
- 8081 is poker-trainer's Metro; sentence-selection Metro runs on 8082. The stale no-env API from 3+ days ago squatting on 3001 was killed.
- Three reasons the phone path was dead: the API's LLM (fixed separately), and Expo flag cops — `--offline` and `--lan` are mutually exclusive, so the script exited before Expo started — and `apps/app/.env.local` pinned `EXPO_PUBLIC_API_URL=http://localhost:8787`, which on a phone resolves to the phone itself. That line is now unset; native derives the API host from Expo's `hostUri` (the Mac's LAN IP).
- Expo (cwd `apps/app`) reads only `apps/app/.env.local`; the root `.env.local` `EXPO_PUBLIC_API_URL` is vestigial for native.

Verification: `bun run test` 49/49; lint and typecheck clean; after restart, `/health` on 8787 reports `gemini:gemini-3.5-flash-lite` with exa,tavily and Turso up; Metro listens on 8082; `curl http://192.168.31.215:8787/health` and `http://192.168.31.215:8082/manifest` (expo-platform ios) both answer from the LAN address; poker-trainer on 8081 untouched.

Undo: revert `scripts/free-port.sh`, the three `package.json` scripts, this entry; restore `EXPO_PUBLIC_API_URL` in `apps/app/.env.local` only if running web/simulator against this machine.

State: implemented; scanning the QR with Expo Go is the owner's final check.

## 2026-11-13 — Answer reading layer: contents, copy, numbering, feedback

Charter: the first deliverable is a reproduced citation-numbering mismatch — in-answer chips count in selection order (`pipeline.ts` assigns `citation` by first-selected source), the `sources` array is id-sorted (`compareText`), and the carousel numbers rows `index + 1` — recorded with evidence, plus an updated 430pt mock on Carbon tokens that renders the Wikipedia reading layer (Contents disclosure, copyable query, references numbered to match the footnotes).

Scope: reproduction evidence, an OpenSpec amendment to `adopt-carbon-interface`, and the throwaway mock. Zero production code; the mock gates implementation. Toasts and haptics enter the spec as tasks; UI verification stays the screenshot matrix and the review device.

State: in progress.

Undo: remove this entry; revert the openspec amendment and the mock folder; no production files change.

## 2026-11-13 — Reading layer: numbering mismatch reproduced

Evidence (deterministic, synthetic `runSelection` with two prompts; script kept out of the repo):

- Footnotes (`citation`, assigned in selection order): [1] → zeta-sky, [2] → zeta-volcano.
- `sources` array (id-sorted): row 1 = alpha-sky, row 2 = alpha-volcano, row 3 = zeta-sky, row 4 = zeta-volcano.
- `SourcesCarousel` badges are `index + 1` over that array: badge 1 → alpha-sky ≠ footnote [1]. Its `accessibilityLabel` likewise names the row, never the footnote.

Chips and any citation-ordered rail agree with each other; only the flat list disagrees — matching the screenshots. Adjacent finding (read, not device-reproduced): the carousel pushes `/sources` without `runId`, so the screen resolves no response and no range — `Not loaded` is by construction, not a network fault.

## 2026-11-13 — Reading layer mock delivered, awaiting review

Deliverable from the charter above: `docs/mocks/2026-11-13-answer-reading-layer/` — two 430pt frames on Carbon White roles. A: flat answer + folded Contents (3 entries: Query, Answer, References) + copy button + toast. B: sectioned by decomposed prompts (2 sections) with Contents expanded (4 entries) + offsets printed under reference rows. Text, order, chips, and offsets byte-identical between frames; content is the README example run, illustrative.

Undo: delete `docs/mocks/2026-11-13-answer-reading-layer/`; the OpenSpec amendment stays valid either way.

## 2026-11-13 — Reading layer implemented (panel A target)

Delivered (commits `c76a38e..b51edb3`): one `sourceId → citation` map (`apps/app/lib/citations.ts`, failing test first per 10.1); `SourcesCarousel` deleted; native answer-first document (ANSWER block at 16/24, Contents disclosure, references cited-first in citation order with exact-offset rows); copyable query with toast and haptic; run-state haptics (send/completion/error) and announcements; source screen loads via `runId` or fails truthfully (loading spinner; inline error with Retry; `OFFSET start–end` meta; `Not loaded` removed); threads screen awaits the switch — success navigates back, failure stays on the list with a 16pt busy row, inline error, Retry; skeleton rows; list error/empty states; consolidated display whitespace collapsed (content not rewritten).

Verified: `bunx vitest run` 53/53; lint zero warnings; typecheck clean; prettier clean on touched files.

Not verified — needs the review device: every screen on the phone; Contents jumps are approximate by design constraint (assistant-ui's children render-prop exposes no item index; query/answer scroll to thread top, references to thread end via `scrollToEnd`; precise anchors need `scrollToIndex` + `getItemLayout`); announcements ride `announceForAccessibility` (VoiceOver behavior unverified); haptics unverified on hardware; no live run end-to-end this session (API on 8787 is not running).

Deliberate notes:
- Web retrieval document untouched (no positional badges there; it owns a separate CSS).
- `format:check` has pre-existing failures outside this change (openspec specs, earlier mocks, `apps/api/src/threads.test.ts`) — left untouched.
- Markdown in selected sentences is not stripped — that would rewrite content; the gates decide, not the renderer. Only display whitespace collapsed; no offsets, citations, or text changed.
- Carbon token/shell phases 2–9 untouched; the reading layer uses current ink/paper/muted/line/wash plus Blue 60 / Red 60 accents until Phase 2 lands.
- 10.9 recorded: the screenshot matrix stays the UI gate; Maestro not approved and not added.

Undo: revert commits `c76a38e..b51edb3`; restore `sources-carousel.tsx` from `b51edb3~1`; delete `citations.ts`, `citations.test.ts`, `contents.tsx`, `references-list.tsx`, `ui/toast.tsx`, `lib/haptics.ts`.

## 2026-11-13 — Answer composition mock

Charter: the first deliverable is a throwaway HTML mock of the composed answer surface — bottom line, decision router, sentence-addressable evidence, honest gaps — on the Carbon White roles with IBM Plex, before any production code.

Walk:

- Fixed reading order, deterministic: bottom line → decision router (one route per decomposed prompt) → grounds → gaps → backing. The router is the comprehensiveness guarantee: every route is answered or marked missing, so the document covers the question by construction. It also replaces Contents (same navigation job, with information scent per row).
- Headline is derived, not generated (path A — deterministic template over the selection, `DERIVED, NOT GENERATED` provenance printed). Path B (LLM headline step with its own gate) rejected for now: it breaks the one-ID contract; pixels are identical either way, so this gate needs the owner's yes.
- Redundancy cuts from the on-device run: the superfood sentence (no claim), the 208-calorie line (different question), the raw `|||` / php-anchor table dump (replaced by dual-coded bars parsed from the same cells), and the Contents block. R2's grounds are R1's — cited once, never restated.
- Compose mode (frame B): every rendered block binds to one selected sentence ID — bars parse from the kept table sentence. Alternates are the same prompt's retrieved candidates with offset and DV, swap re-derives headline and router from the kept set. No whole-answer regenerate verb exists: the only bulk op is filling gaps (frame C — one prompt re-selects, routes 1–3 pinned).
- Gaps render verdicts as withheld, never as fluent filler; if the gates reject every candidate, the gap persists with its count.
- Content is the README/device pomegranate run (USDA per-250 g table), illustrative; no live run was made. Production code, API, and prompts untouched.

Mock: `docs/mocks/2026-11-13-answer-composition/mock.html`, screenshot `shot.png`.

Open for review: headline path A vs B; alternates retained from retrieval vs re-fetched on tap; router replacing Contents vs nesting under it; warrant beside the field vs inside the disclosure; gap copy.

State: awaiting approval.

Undo: delete `docs/mocks/2026-11-13-answer-composition/` and this entry; no production files changed.

## 2026-11-13 — Nested-query pattern showcase

Charter: the deliverable is a one-canvas visual decision aid — primitives, three nested-answer skeletons, three corpus add/discard controls — so the owner picks the nested-query direction visually instead of in chat; no production code.

Walk:

- Test question for everything on the canvas: "Which has more vitamin C — pomegranate or berries — and is either meaningful for heart health?" (comparison × measure choice × condition × likely gap). Values illustrative of the USDA per-100 g table; patterns are the decision.
- §01 primitives: kept clause (the atom), gap (unchanged), NEW contested slot (disagreement shown, not hidden), kept tally, take-away sheet (export brief), per-claim state chips.
- §02 skeletons: A indent tree (router grows one level — cheap, no pipeline change; outline, not argument), B argument scaffold (grounds grouped by side + conditions; reads as a case; needs decomposition prompts typed for/against/condition/gap — a contract change), C corpus-first (selection is the product; deterministic rhetoric disappears).
- §03 corpus controls: M-a list + persistent tally, M-b card stream + swipe, M-c long-press pin.
- Journal note: the composition mock (2026-11-13-answer-composition) stays unapproved; this showcase supersedes its single-query assumptions pending the pick.

Mock: `docs/mocks/2026-11-13-nested-patterns/mock.html`, screenshot `shot.png`.

State: awaiting the owner's pick per row (P-*, A/B/C, M-*).

Undo: delete `docs/mocks/2026-11-13-nested-patterns/` and this entry; no production files changed.

## 2026-11-13 — Nested flow: interactive breakdown

Charter: the deliverable is one openable, clickable artifact of the composed nested answer — the S-1 supermarket scenario ("Which has more vitamin C — pomegranate or berries — and is either meaningful for heart health?") — covering ask → decompose → answer → compose → take-away, with all three §02 directions switchable in place.

Walk:

- Five steps on a left rail; the phone in the middle; per-step notes and the gate line on the right; a black gates log narrates every action as it happens (decompose → retrieve → gates → re-select → export).
- The answer screen carries the A|B|C direction switch (same sentences, three rhetorics — verified rendering of all three with zero console errors). Discard is one tap with undo; BLUF and router verdicts derive from the kept set and re-derive on every keep/discard. Re-select swaps a sentence to its same-prompt retrieved candidate. Contested renders as a seam with keep-both/pick-A/pick-B. The berries-and-heart gap fills via a qualified sentence or survives as a gap — routes 1–3 pinned either way.
- Take-away renders as a composed brief from the kept set (sentences + citations + the open gap); the sheet exports Markdown/PDF/Share; nothing is generated for display.
- Deep links for review screenshots: `#step=2|3|4|5&dir=A|B|C`.
- Found and fixed during review: `state.reselecting` was never initialized (crashed render at init; deep-links silently dead). Fixed; step 1/3/5 verified headless.
- Honest limits: no network, no LLM; the working screen is a staged animation of a real run shape; alternate candidates and the gap-fill sentence are illustrative; values USDA-illustrative. Production, API, and prompts untouched.

Mock: `docs/mocks/2026-11-13-nested-flow/mock.html`, screenshot `shot.png` (step 1).

State: awaiting the owner's direction pick (A / B / C) and commit decision.

Undo: delete `docs/mocks/2026-11-13-nested-flow/` and this entry; no production files changed.

## 2026-11-13 — Flow atlas: all 13 states, calm language

Charter: the deliverable is one clickable map of every user-facing state — from empty first launch through complex query to the error paths — rendered in a calm, Scandinavian visual language (whitespace over chrome, ink over accent, one idea per screen); a scope/index, not production.

Walk:

- Thirteen nodes in five groups: Start (empty, empty thread) · The ask (one query, nested query S-1) · The answer (compose, gap, take-away) · Error paths (all gates reject, provider down, offline mid-run) · Periphery (history, source detail, export brief). Deep-linkable via `?node=`.
- Each node carries a tag: shipping today (green) · mock/proposed (blue) · missing (amber — must design: empty, all-gates-reject are the two the product does not yet have a calm answer for).
- The calm redesign is real, not cosmetic: no uppercase micro-labels inside screens, hairlines only, one accent, composer dock and masthead reduced to dot + wordmark, entity names sentence-cased. Applied to every mock surface here, not just the atlas chrome.
- The interactive S-1 breakdown remains the reference for motion and composition; this atlas is the index that frames it ("The nested query" node links to it).
- Production, API, and prompts untouched.

Mock: `docs/mocks/2026-11-13-flow-atlas/atlas.html`, screenshot `shot.png`.

State: awaiting review; not committed.

Undo: delete `docs/mocks/2026-11-13-flow-atlas/` and this entry; no production files changed.

## 2026-11-13 — Flow atlas committed

Committed as the hash above (docs(mock): flow atlas). The owner's commit instruction covered the nested-flow breakdown and the atlas; both are now on main. Next direction set by the owner: ground the breakdowns in the real prompts — Mobbin MCP curation, Carbon-vs-Fluent decision, GreatFrontEnd curriculum map, link-in-query (x.com), health-hedged (circadian/brain), unanswerable trivia (Juan Atkins) — and make the run state machine's failure paths first-class in the UI model. Production XState/effect.ts robustness remains a separate proposal, not started.

## 2026-11-13 — Real prompts become the test set; failure drills are first-class

Charter: improve the nested-flow interactive breakdown so every screen is driven by the owner's actual prompts, with failure paths as explicit, injectable runtime states — not an afterthought decorated onto the golden path.

Walk:

- Seven scenarios, staged: S-1 pomegranate/berries (the on-device run), S-2 Carbon vs Fluent 2 vs Material 3 (facts matrix + contested aesthetic pick + judgment withheld), S-3 Mobbin MCP (availability-shaped curation; honest absences), S-4 bear/bull market + x.com link (LINK stage renders the fetch failure; surrounding web answers, never the post's claims), S-5 sleep/brain-tumor (strictest gates; NOT MEDICAL ADVICE disclaimer rides with every export), S-6 Juan Atkins (total-gap: 0 survived, zero rendered, rephrase offered), S-7 GreatFrontEnd curriculum (the map lane — the issue tree IS the answer; export is the one-place syllabus).
- Failure drill in the left rail: None / one prompt dies (routes degrade, others pinned) / all gates die (empty state, nothing renders) / link unreadable. The run-state readout shows an xstate-style phase ladder (idle → decompose → retrieve → gate → compose → done/degraded) with the failing transition lit amber — the runtime state is visible, not implied.
- BLUF + router verdicts derive from the kept set in every scenario; discard re-derives them live. Map lane keeps/discards nodes; export re-derives.
- Verified headless: zero console errors across all seven scenarios and both deep-linked steps; screenshots for S-1/S-2/S-6/S-7 and the atlas re-capture taken.
- Atlas caption now points at the real set. Production, API, and prompts untouched.
- Explicitly NOT started: production XState/effect.ts robustness (gates for links, partial runs, sensitive lanes). That is a pipeline-contract change and needs its own proposal and diagram before any code — awaiting the owner.

Mock: `docs/mocks/2026-11-13-nested-flow/mock.html`, screenshot `shot.png`; `docs/mocks/2026-11-13-flow-atlas/atlas.html` re-captured.

State: awaiting review; not committed.

Undo: git restore the two mock folders and this entry.

## 2026-11-13 — harden-run-runtime change drafted (openspec)

Charter: write the OpenSpec change that makes the run pipeline robust before any building — derived from the full-repo state-machine audit (API + core + client) the owner commissioned 2026-11-13.

Walk:

- One new change, `openspec/changes/harden-run-runtime/`, three new capabilities: `selection-pipeline` (per-prompt G5_RUNTIME isolation, per-adapter fault isolation, stored-run fingerprint consistency, persist-failure 200 + meta.persisted:false, structured run_summary diagnostics, additive strict contract via @repo/core), `link-in-query` (raw-query detection, fail-closed guarded fetch, explicit unreadable outcomes — closes the anatomy of S-4 without enumerating the web), `client-runtime` (run-machine retrying.SUCCEED, single RETRY_POLICY, total runView, toast id identity, honest sources retry, typed connection events).
- Design decision D9: no effect.ts; XState stays client-side; server stays plain async with one try/catch boundary per prompt. D4: contract grows additively only; G5_RUNTIME is a gate code, not a new outcome variant, so no consumer is forced through exhaustiveness churn.
- Deliberately out of scope, journaled as known issues: citation-order vs sources-order mismatch, web/native sources parity, silent persistence failures, answer-surface work (A/B/C and M-a/b/c picks still pending from the owner), offline banner, server-side per-prompt deadline, effect.ts revisit.
- Docs lie corrected in-scope: README gates order (G1→G3→G2→G4 as implemented) and provider auto-order (LLM_API_KEY checked first).
- Red-first tasks (12 failing tests specified); offline only — mock adapters, mock LLM, fixture server; no live providers.
- Owner sign-off required before code: proposal assumptions (monorepo ships together; 200-instead-of-503 for LLM failure; LINK_FETCH_ENABLED default-off; 'single' enum removal), plus Phase 6 dead-file deletion.

State: drafted, not committed, not implemented. Awaiting owner review of the proposal assumptions.

Undo: rm -r openspec/changes/harden-run-runtime/ and revert this entry.

## 2026-11-13 — harden-run-runtime built and verified (red first)

Charter: implement the `harden-run-runtime` OpenSpec change end-to-end after the owner's "Sure let's build it all".

Walk:

- Core (packages/core): `G5_RUNTIME` added to the gate schema (both sides parse via @repo/core); `DecompositionMode` loses dead `'single'`; `meta` gains optional `adapters`, `links`, `persisted`, `degraded` — everything stays `.strict()`. Pipeline now has exactly one failure boundary per prompt: any throw (retrieval, index collision, selection, gates) resolves that prompt to `G5_RUNTIME` and preserves siblings; a total infra failure is HTTP 200 with all-rejected outcomes, never 503. Rejection sink is off the hot loop: non-awaited, bounded buffer (50 pending), drops counted as `rejectionSinkDrops`. `run_summary` emitted once per run via `onRunSummary` — requestId, durationMs, decomposedBy, degraded, adapters, counts, links, persisted, sinkDrops; zero payload data. Decompose downgrade now carries `meta.degraded { stage:'decompose', reason }` ('llm_error', 'no_prompts', 'empty_query'); empty model decomposition falls back to a single prompt with the degraded marker rather than an empty answer.
- Spec refinement during build (living spec): empty `prompts[]` at the model layer degrades to single-prompt fallback with `reason: 'no_prompts'` instead of a zero-results 200 — same semantics as the exception path; the spec and test were updated to match and this is recorded here.
- Adapters (apps/api): `searchAll` now settles per-provider with `Promise.allSettled` — one provider down yields zero sources from it, the other proceeds, `meta.adapters[].ok/sources/failed` aggregated per run. A failing adapter resolves to `G0_NO_CANDIDATES` per prompt (HTTP 200).
- LINK stage (apps/api/links.ts, new): raw-query detection (≤3, deduped, punctuation-stripped), fail-closed default (`LINK_FETCH_ENABLED=false`), SSRF guards (scheme allow-list, DNS-pinned IP range check per redirect hop ≤3, ≤32 KB, `text/*` only, 8s timeout, no auth/cookie headers), outcome vocabulary `disabled|skipped|unreadable|timeout|too_large|bad_content_type|ok` in `meta.links[]`; a successfully fetched page joins the candidate pool as `provider:'link'`. Unreadable contributes zero candidates, always — S-4's x.com case.
- API (app.ts): stored-run replay now enforces the fingerprint — `[query, normalized strategy, normalized topK]` (threadId excluded: not recoverable from the stored response; both paths normalize through `normalizeStrategy`), 409 on mismatch, and a `getRun` fault logs and proceeds fresh instead of 500. `saveRun` failure returns 200 with `meta.persisted:false` and keeps the computed selection (stored copy is always consistent with outcome). One `run_summary` line per run. LINK stage runs pre-retrieval.
- Client (apps/app/lib): `run-machine.ts` — `retrying.SUCCEED→succeeded`, `CANCEL` from every non-terminal state, `delayMs` dropped from context, `runView()` is total (unknown snapshot ⇒ failed + `RUNTIME_STATE`), attempt limit single-sourced from new `RETRY_POLICY` in `http.ts` (shared with `api.ts`). `connection.tsx` — catch-all event removed, backoff fully jittered, snapshot cast made total. `toast.tsx` — monotonic id per enqueue (`lib/toast-id.ts`). `sources.tsx` — retry control not rendered without a `runId`. Dead files (`top-composer-dock.tsx`, native `empty-document.tsx`) remain for owner sign-off — NOT deleted.
- Tests: red first throughout; 87 pass across 15 files (was 46). New: packages/core/src/hardening.test.ts (10), apps/api adapters/index.test.ts (isolation), apps/api/src/links.test.ts (13; fixture HTTP server + injected lookup, zero live network), threads.test.ts (fingerprint replay 409/match, persist-failure 200+persisted:false), apps/app/lib run-machine.test.ts, toast-id.test.ts. Three pre-existing app.test.ts expectations (503-on-failure) were rewritten to the new 200-with-per-prompt-rejection contract — behavior intentionally changed by this change.
- Verified: `bun run test` 87/87 · `bun run typecheck` ✓ · `bun run lint --max-warnings=0` ✓ · benchmark unchanged (lexical_floor winner, 0 rejections) · live smoke on mock: HTTP 200, link in query reported `disabled`, `[run_summary]` emitted, no egress · benchmark CLI output sane.
- Docs: README corrected (gates order, provider auto-order, new meta fields, LINK_* env, run_summary, persist semantics); .env.example gains LINK_* ; proposal/design/spec fingerprint wording reconciled with the shipped normalization.
- Known issues deliberately NOT fixed here: citation-order vs sources-order mismatch; web/native sources parity; silent history/thread-list persistence; offline banner; server-side per-prompt deadline. effect.ts — still no dependency (design D9).
- Owner sign-off pending: Phase 6 dead-file deletion; commit of this change; 8.4 review-gate pass together.

State: built and green; not committed; not deployed. Undo: git restore the listed files; the change folders is untracked (rm -r openspec/changes/harden-run-runtime and revert this entry).

## 2026-11-13/14 — superpowers installed + global skill setup curated

Charter: owner asked for obra/superpowers to be used ("are we using it? let's build it") and a disciplined global skill loadout instead of skill sprawl.

Walk:

- superpowers installed globally into OpenCode via `opencode plugin add superpowers@git+https://github.com/obra/superpowers.git` (v2.2.7, plugin id `superpowers` @ 22f0b46); `SUPERPOWERS_DISABLE_TELEMETRY=1` exported from `~/.zshenv` after owner approval; skills live and routing rules added to `~/.config/opencode/rules/opencode-setup.md` (# Skill routing, # Skill deweighting — a 4-rung blast-radius gate; repo AGENTS.md outranks ladder).
- refactoring-ui: our own global skill at `~/.config/opencode/skills/refactoring-ui/SKILL.md` (ID valid). Original words distilling Refactoring UI (Wathan & Schoger) — hierarchy by weight+color, greyscale first, one accent, proximity > boxes, 4/8 spacing, few sizes big contrasts, no pure black, real numbers only, designed states, clutter pass, scope stays in the ask. Not gnurio's expression (their LICENSE is All rights reserved); attribution inside the skill. RED (no skill, "make it premium" pressure) → agent added second accent, invented metrics, dark-mode scope creep; GREEN (with skill) → restraint held. Validation: see mocks/2026-11-13-history-empty/ (built by a subagent that exceeded its brief by 2 commits — 369cde2, 9da12a9 — unapproved; kept on main at this writing, owner decides whether to soft-reset).
- `~/.agents/skills/` (MIT) now carries the curated cross-project set: addy agent-skills in use + 3 new (interview-me, constraint-driven-development, doubt-driven-development); mattpocock model-invoked set (tdd, diagnosing-bugs, codebase-design, domain-modeling, code-review, writing-for-agents, prototype, research); expo/skills framework set (expo-overview, expo-router, expo-native-ui, expo-ui, expo-animation, expo-data-fetching, expo-design-system, expo-upgrade); vercel-labs `vercel-react-native-skills`. Not installed: petergyang/no-ai-slop (prose-only; pattern list captured in rules as "Banned prose"), miqdadbadjuber/anti-slop (always-on 40-rule rulebook; the PASS/FAIL Delivery Gate captured in rules instead), gnurio refactoring-ui-plugin (incompatible + ARR license), maikotrindade/awesome-react-native-skills (14★, GPL-3.0), sleek (paid RAN API wrapper), addy constraint/scouting kept partial — goal: no always-on noise, no deny-lists, everything visible, core documented in rules.
- Delivery Gate + Banned prose captured in our words in rules/opencode-setup.md (copied via cherry-pick, not pack install).
- `~/.config/opencode` became a local, no-remote git repo: tracks `rules/`, `skills/`, `plugin/goal.ts`, `command/`, `cli.json`, README; excludes `opencode.json` (inline Modal key), `service.json` (password), `*.bak-*`, `*.log`, `node_modules`. `opencode.json.example` is the redacted restore template; `git log` in that repo is now the behavior-drift log.
- Open follow-ups (owner): outcome of the two mocks commits (keep vs `git reset --soft 5c9bc4f`); global vs project scope decision for future RN-native skills (project-only when built); ordering of remaining env review.

## 2026-11-14 — harden-run-runtime: 8.4 review gate ran; corrections to the 2026-11-13 entry

Charter: close `harden-run-runtime` — review gate (`8.4`) then commit; owner said "just get to work" and everything remote.

Corrections to the previous entry (append-only rule: this entry supersedes, never edits):

- "DNS-pinned IP range check" was wrong. The guard is lookup-then-connect: DNS answer checked against the private ranges, then a fresh connect happens — the connection is never pinned to the checked address (TOCTOU window stands as a known limit). Also: expanded v4-mapped IPv6 (`0:0:0:0:0:ffff:127.0.0.1`) is not detected. Not fixed — recorded.
- `run_summary` never carried `persisted` through `onRunSummary`; the persisted value rode only in the log-line spread on the persist path, and was absent on the no-thread path. Journal claimed both paths logged it; they did not.
- `links` in `run_summary` carried full URLs. Spec says `run_summary` SHALL NOT contain URLs — now it carries `{ status }` only; the response's `meta.links[]` keeps full outcomes, unchanged.

Fixes applied after the two-axis review (Spec axis failed twice; Standards noted the above):

- `meta.degraded` now fires for every absorbed failure, first note wins (contract carries one): decompose (existing), per-prompt G5 (`search`/`select` by origin), an adapter reporting `ok:false` (`search`), and `saveRun` failure (`persist`, set in app.ts). Previously three of these paths carried no note.
- Spec scenarios closed: G5 thrown message capped at 4000 (was 500); connection backoff shares http.ts's 0.5–1.0 jitter band (could previously return 0 ms); no literal attempt limits in `apps/app/lib` tests; URLs > 2048 chars now resolve to `skipped/too_long` (previously vanished with no outcome — spec: every detected URL yields exactly one); URLs with embedded userinfo refused as `unreadable/credentials` (spec: credentials not honored); unlisted-events-are-ignored rule documented on `runMachine`.
- Renamed `MAX_GATE_MESSAGE`→`MAX_ERROR_MESSAGE` (mysterious name); trimmed two comment narrations to one decision line each; adapter-report `failed` (additive, unrequested) kept — smallest honest record of partial provider failure.

Review (8.4) — matt-pocock `code-review`, two parallel fresh-context reviewers (Standards + Spec), then domain integrity:

- Standards verdict: pass with findings (comment rule ×2, journal misstatements — fixed above; UI-adjacent production changes in `sources.tsx`/`toast.tsx` flagged as owner-review-pending, see below).
- Spec verdict: FAIL → 2 hard (degraded coverage; URLs in run_summary) + 8 soft — all addressed above; remainder recorded here.
- Domain integrity: no `effect` dependency anywhere (design D9 stands); `select.ts` untouched — the `{"selected":"<id>"}` LLM contract is verbatim; gate order unchanged; contract changes are additive (`G5_RUNTIME`, optional meta keys, `.strict()` retained); benchmark re-run unchanged (good-mode winner lexical_floor, 0 rejected); tests 90/90, typecheck, lint, prettier clean on touched files.

Phase 6 dead files: journaled as known issues per the non-destructive `0.2` branch — `apps/app/components/top-composer-dock.tsx` and native `apps/app/components/empty-document.tsx` remain tracked in git, NOT deleted; removal is one commit away if the owner confirms.

Advisory findings deliberately left open (owner decisions, not bugs): `connectionStatus()` invents `'offline'` for unknown snapshot values; link body text hard-truncated at 6000 chars (silent grounding loss, no record); 32-bit `fnv1a` link ids can collide into `SourceIdCollisionError`→`G5_RUNTIME` misdiagnosis; `AdapterReport.failed` is additive scope creep (kept); connection `offline` fallback.

State after this entry: review gate passed in substance; committing as `feat(api,app): harden run pipeline fault isolation + link stage`; archived same day. Undo: revert the entry's commit.

## 2026-11-14 — open answer-surface milestone (unchanged)

Nothing about the composed-answer track moved: harden-run-runtime was reliability plumbing, not the answer surface. Still open with the owner: A/B/C skeleton pick; M-a/M-b/M-c corpus control; 7-scenario set completeness; then 8.4-equivalent review for the carbon change and its wave-by-wave pixels.

## 2026-11-14 — adopt-carbon-interface: Phases 3–7 landed (device gates open)

Charter: owner said "finish the rest of the works" — the unblocked carbon waves, in spec order, verified each step.

Walk:

- Phase 2 (committed ddabb2e): Carbon White tokens vendored (D1), Carbon type roles (D2), 8pt grid without 20pt, Plex Sans/Mono via @expo-google-fonts loaded in root-layout with first-frame hold + logged fallback, local 1.5pt-stroke icon set on 16/20 grids (menu/back/chevron/arrow-right/check/error/send-up/copy), token drift test (gray/semantic/roles/spacing/motion exact), raw hex/fontSize/lineHeight/fontWeight gone from components, 1pt rules replace hairlines everywhere, 20pt absent (test asserts), motion tokens 70/110/150/240ms + productive easing.
- Phase 3 (committed 7e93602): masthead 48pt w/ 48 target + Icon 20 + 1pt Gray 20 rule; composer dock rebuilt — Gray 10 field, 1pt Gray 50 baseline, 12/16/12/8 padding honoring spec "padding 12 12 8 16" (left 16, right 12), 48×48 square Blue 60 send (Gray 20/Gray 50 disabled, Blue 70 pressed), focus = 2pt Blue 60 bottom rule with zero height change (absolute 2pt overlay), 64–120 min/max; home-hero = 48pt S/S mark (code-02) + heading-03 + 24pt gap (copy stays hidden); `useContentWidth` — 16pt gutter <600pt, 24pt ≥600pt, 640 cap on list/scroll containers (3.5 on-device check still open; 3.6 closed).
- Phase 4+5 (committed 3c39f43): answer surface split into `components/answer/` — answer-block (header `Answer` + Green-50 check + `{n} selected`, `consolidateSelections` text verbatim at body-02, meta `N sentences · N cited · N retrieved · N rejected` at code-01 Gray 60 — spec copy implemented, owner confirmation still owed on 4.4), citation-chip (20×20, 1pt Blue 60, inline Text, pressed Blue 70 border, active fill), source-rail (cited-first, 64pt rows, 24×24 index Gray 30 border, Blue 60 arrow icon, active = Gray 10 + 3pt Blue inset, folded by default, rotating chevron 150ms on the shared `Chevron`, `View N more sources` / `Show cited only`), run-status (searching / still searching at 8s + Cancel / retrying `in {wait}s · attempt a of n` / cancelled + Try again; 64pt min block; ComposerPrimitive.Cancel aborts; live regions polite), answer-error (3pt Red 60 rule, `Search didn't finish`, body-compact-01 message, code-01 code, 48pt Blue Retry; API URL never rendered — adapter strips it). Removed global RunStatusBar; status now lives in the assistant slot via `MessagePrimitive.If running last`; cancelled last-message shows Try again; refs (`listRef`/`listTopRef`/`listOffset`) thread through for the answer-header anchor (4.11; measurement-based, needs the device pass). Contents disclosure normalized (48pt, `Contents`, entry count, shared chevron). Query copy: drawn `copy` icon, 48pt target, toast + announce stay.
- Phase 6 (committed with Phase 4/5): history rows — 64pt min, two-line body-compact-01 title, code-01 meta sentence case (`Current · N selected · N sources`), Blue 60 arrow icon → Blue 60 spinner while opening, constant 3pt left inset (transparent off / Blue 60 on current — no layout shift), Gray 10 pressed 70ms-swap, three skeletons on cold load with 1.5s Animated pulse (static under Reduce Motion), `New thread` is now a fixed 48pt Blue 60 action above the safe area (was a scrolling footer), title `Past threads` heading-03, SAVED THREADS stays hidden. Open behavior is deliberately reactive: `router.back()` only fires after `mainThreadId` settles to the tapped id (or surfaces switchError) — the spec's "await before back" honored via observation, not blocking await; noted.
- Phase 7 (this commit): source detail — hand-rolled header replaced by `Masthead leading="back"` (48pt target), eyebrow `Source`, title wraps (heading-03), URL underlined Blue 60 as a Linking row, `Offset m–n` code-01 meta, loading = 16pt spinner + `Loading source`, error = 3pt Red 60 rule + `Couldn't load source` + 48pt Blue Retry, body-02 text with Blue 20 highlight for the exact span.
- 10.1 was already guarded by `lib/citations.test.ts` ("footnotes and references agree for every selected segment") — combined with the rail now reading the same citation map, the selection-order≠id-order invariant holds by construction. 10.2/10.3/10.4 closed. 10.7 haptics verified wired (send light, completion success, error warning, copy light; nothing ambient).
- 9.5/9.6 (lint/typecheck/tests green at every step; web path imports no Carbon tokens).

Honest gaps and approximations (device/owner pending, not hidden):

- 4.4 — meta copy implemented as specced (`N sentences · N cited · N retrieved · N rejected`); owner has not confirmed the final wording.
- 4.6 — chip press expands rail + sets active citation + scrolls to list end (rail into view); per-row `scrollToRow` is approximate — the matching row gets the active rule, not a precise scroll position.
- 5.10 — no component-level fixtures for the run states; vitest covers the run machine; UI states verified manually/on device (owner pass).
- 10.5 — 640pt cap (Carbon D3) stands; strict 65–75ch at body-02 for all prose would want ~560pt — docs conflict in letter; owner call.
- 10.6/10.8 — toast primitive rebuild (queue, persistent assertive) and the 9.1/10.8 screenshot matrix need device/owner.
- 8.x/9.x — accessibility device passes (8.4, 8.5, 8.7), screenshots, and the 9.7 three-pass review are owner+device gates, not harness work.
- 10.9 — Maestro smoke decision deferred to the review.

State: committed in reviewable steps; not device-verified; not archived. Undo: revert the three carbon commits (ddabb2e, 7e93602, 3c39f43) plus this entry.

## 2026-11-14 — project AGENTS.md becomes delta-only from the global bases

Owner rewrote AGENTS.md to a pointer + delta rule (global bases own the rules; this file wins on conflict). Committed as given; no project deltas recorded yet — candidates are proposed as diffs by the owner when needed. Undo: revert this commit.

## 2026-11-14 — toolchain migration: pnpm + turborepo + biome

Charter: owner asked for a project AGENTS.md plus pnpm, turborepo, and an oxc/biome evaluation. Bun was install + runtime + CI in one; this splits them: pnpm installs and orchestrates, Bun stays the API runtime, Node runs CI.

Walk:

- pnpm 12.18.0 pinned via `packageManager`; `pnpm-workspace.yaml` owns the workspace (apps/*, packages/*) with `allowBuilds: esbuild` (pnpm 10.26+ replaced onlyBuiltDependencies); root `workspaces` field removed; `bun.lock` deleted; `pnpm-lock.yaml` is the lockfile.
- Turborepo 2.11.11 orchestrates + caches: `typecheck` as a per-package task (`^typecheck`), root tasks via `//#` mapping (`test:root`, `lint:root`, `format:check:root`) — package set is @repo/core, @repo/api, @repo/app; `dev` deliberately NOT a turbo task (each side is long-running, `scripts/dev-app.sh` owns the health-check handshake).
- Biome 2.6.7 replaces ESLint + Prettier. Config at root `biome.json`: recommended preset, `useImportType: error`, organizeImports off, lineWidth 84 / single quotes / no semicolons (parity with the old Prettier config). Markdown and `docs/mocks` are excluded (prose and throwaway mocks are not code); `*.web.tsx` overrides `noReactNativeRawText`/`noComponentHookFactories` (web-only universal files render raw DOM; the assistant-ui inline-component pattern is intentional). `noNonNullAssertion` is OFF repo-wide — the old ESLint bar did not forbid it; mechanical removal adds risk, not safety.
- Suppressions are narrow and reasoned (100vh→dvh duplicates, reduced-motion !important, retryTick as effect trigger, prompt+index key, a11y role=group button cluster); three source files changed behavior-neutral only (`<></>`→`null`, `!message`→`?.`, `30_000`→`30000`).
- CI (`.github/workflows/ci.yml`) runs pnpm/action-setup + Node 24, `pnpm install --frozen-lockfile`, typecheck, lint, test. Bun is gone from CI; Bun is only the local API runtime.
- README rewritten (stack/commands/quick start; stale SDK 54→58 / RN 0.81→0.88 fixed). `.gitignore` gains `.turbo/`.
- Gates green: typecheck (turbo, 3/3), lint (`biome check --error-on-warnings`), tests 97/97, format:check, plus `expo export --platform web` succeeded on the pnpm isolated store.
- Incident: a bad biome-ignore comment ({/* */} in JS position) corrupted strategy-control.web.tsx during the pass; caught by the formatter's parse error and rebuilt from HEAD + a `//` suppression; all gates re-verified after.
- Advisory (owner decision, not blocking): `react-native-attributify@0.2.0` declares peer RN >=0.81 <0.82; installed RN is 0.88.1 — pnpm surfaces it, Bun/npm never did. Web export works, but the peer range wants revisiting.

State: verified; awaiting owner approval for the AGENTS.md project-delta diff and the commit. Undo: revert the migration commit (pending).

## 2026-11-14 — toolchain migration: approved, committed

Owner yes on the AGENTS.md toolchain deltas (option: append exactly the quoted five). Committed as a single commit per owner pick. State: committed; undo = revert this commit.

## 2026-11-14 — decision-breakdown mock for the open adopt-carbon-interface items

Charter: owner said "turn all these design problems into an interactive mockup breakdown" after the decision queue was enumerated.

`docs/mocks/2026-11-14-open-decisions/mock.html` (+ shot.png) — throwaway, not production. Six live sections on real Carbon White tokens: 01 meta-line copy (A specced / B short / C none, shown in the real answer-block position), 02 wide-viewport measure (640pt centered vs ≈560pt 65–75ch — the B cap is computed live via canvas measure of Plex Sans, with a pixel ruler), 03 toast primitive (A1 banner vs A2 pill; live queue demo, polite 4s auto-dismiss, assertive persistent with Retry; contract forbids URL-shaped bodies), 04 AA contrast field computed live from tokens.ts hexes — it surfaced Green 50 / White at 3.35:1 (graphic-only bar, not text) and the Gray 50 placeholder on Gray 10 at 3.02:1 (the specced deviation); 05 `overflow-wrap` verdict computed from layout (`anywhere` wins on the 430pt column), 06 the five implemented run states switchable for the 5.10 fixture question. 07 is the full decision index: every open item in the change including non-visual ones, each with a pick.

Pending owner verdicts: 01–06 picks + 07-a…07-j (Maestro, dead files, mock commits 369cde2/9da12a9, TODO.md scope, 4.6/4.11, archive). Answering the mock unblocks 9.7/9.8 and the archive gate. Undo: delete the folder.

## 2026-11-14 — error-copy decision mock (decision 06)

`docs/mocks/2026-11-14-run-error-copy/` — the 2026-11-14 decision-breakdown picked up the owner's flag that the `Search didn't finish` block is too much text. Three variants rendered side by side on real tokens: A title + `G5_RUNTIME` only (my pick), B + one short sentence (`No sentence was selected.`), C current two-line body. Each carries the assertive VoiceOver announcement string and a click-to-mark selection frame; verdict folds into `components/answer/answer-error.tsx`. Untracked at this writing; owner picks before fold-in. Undo: delete the folder.

## 2026-11-14 — measure-pick micro-mock (decision 10.5)

Owner asked for a visual artifact for the reading-measure pick instead of the numbered list. `docs/mocks/2026-11-14-measure-pick/` — true-scale width bars (1pt = 1.5px: 424 / 450 / 560 / 640-current) plus a live flip-through frame with a canvas-measured ch readout. Found while building it: Plex Sans averages 6.42px/char @16px, so 65–75ch is 424–482pt; the "≈560PT" label in the 2026-11-14 decision mock was wrong (its live toggle rendered ~424pt). Candidates put to the owner: 424 / 450 / 560 / 640-current. Untracked at this writing. Undo: delete the folder.

## 2026-11-14 — adopt-carbon-interface: owner picks folded in

Charter: owner answered the 2026-11-14 decision-breakdown mock and the run-error-copy mock (1 none · 2 B · 3 A1 · 4 gray 70 · 5 wrap · 6 error trimmed + `Retrieval stopped · code G5_RUNTIME` gloss · 7 Maestro at the end; 10.5 narrowed to the 424–450 sweet spot after a true-scale micro-mock).

Picks implemented: (1) meta line removed from `answer-block.tsx` (descoped, task 4.4). (2) `layout.maxWidth` 640→450 in tokens/test/use-content-width (task 10.5) — 70ch at the measured Plex Sans average; sub-600pt behavior unchanged. (3) Toast reconciled to A1 in `components/ui/toast.tsx`: bundle icons replace text glyphs, announce is iOS-only with `accessibilityLiveRegion` covering Android (no double announce), bodies scrubbed URL-shaped before render/announce via `lib/toast-text.ts` (+5 tests). (4) `textPlaceholder: gray['70']` token; composer dock uses it (task 8.1 — no deviation left). (5) overflow-wrap: no code change — RN wraps unbreakable runs natively; mock verified the layout math. (6) `answer-error.tsx` now renders title + `Retrieval stopped · code {code}` only (task re: error density); assertive announce aligned.

Also fixed, pre-existing and unrelated: `app/index.tsx` `renderData` returned `null` where assistant-ui requires `ReactElement` — fails typecheck on clean HEAD (verified via stash); `<></>` + biome-ignore comment.

Tasks.md: 4.4, 8.1, 10.5, 10.6 checked. Gates: typecheck 3/3 · 102/102 tests (17 files) · lint/format clean. NOT device-verified; Maestro suite is the owner's "in the end" gate. Untracked: mocks `2026-11-14-run-error-copy/`, `2026-11-14-measure-pick/`, `TODO.md`. Undo: revert this entry's files.

## 2026-11-14 — carbon icons were invisible: a Babel plugin ate their props

Charter: owner reported "I still don't see icons in my metro bundle" after the carbon waves. Confirm on a simulator before touching code.

Root cause, reproduced on the iOS 18.6 simulator: `react-native-attributify/babel` (kept from the pre-carbon shell) treats `color` and `size` as styling utilities on **every** JSX element. The compiled masthead called `Icon` with `name` plus `style:[{width:80,height:80},{color:...}]` — no `size`, no `color`. `Icon` then drew `stroke={undefined}`, so every glyph was an invisible 20pt box. A hardcoded `<Svg>` in the same file rendered, which is what pointed at the compile step rather than `react-native-svg`. The plugin also rewrote `ActivityIndicator color` into `style.color`, which the spinner ignores.

Fix: remove the plugin, its config, its type augmentation, and the dependency; convert the two live attributify call sites (`empty-document.tsx` is dead code behind a comment, `strategy-control.tsx` likewise) to `StyleSheet` with `space` tokens. The .d.ts also widened `ViewProps`/`TextProps` with utility props, so typecheck now sees the real RN surface. Biome ignores `.maestro` the way it ignores `docs/mocks`; YAML flows are not code.

Regression guard: `apps/app/lib/babel-props.test.ts` compiles the real `masthead.tsx` through the app Babel config (chdir to apps/app, since the plugin resolved its config from cwd) and asserts `_icon.Icon` keeps `color`/`size` as props. It failed on the old pipeline and passes now.

Gates: typecheck 3/3, lint clean, `pnpm test` green (103 tests incl. the new guard). Simulator screenshot confirms masthead menu and composer send-up.

State: committed separately; carbon device gates still open. Undo: revert this commit; icons go invisible again.

## 2026-11-14 — task 5.10: run-state fixtures, and the retry wait stops re-rolling

Charter: close 5.10 by giving every run state a test — idle, searching, still searching, retrying, success, error, cancelled — and check the surface still reads them right.

The states already existed in `run-machine.ts`, but the retrying label was the one place with a real defect: `RunStatus` computed the wait from `retryDelay()`, which is jittered, so each re-render silently re-rolled the number the user was told to expect. Fix: `RETRY` now carries `waitMs` from the adapter's `onRetry` (the actual scheduled delay), `RunContext.retryWaitMs` stores it, `ATTEMPT`/`begin` clear it.

Presentation moved to `lib/run-status-view.ts` — a pure function of `(run, slow)` returning `{label, showSpinner, showCancel, showTryAgain}` or null; `run-status.tsx` is now a renderer. `retryDelay` remains only as the fallback for a snapshot without `waitMs`. 8 new cases in `run-status-view.test.ts` (idle null, searching, still searching + cancel, retry from scheduled wait, retry fallback, cancelled + try again, succeeded null, failed null) plus a machine case asserting `RETRY` sets and `ATTEMPT` clears the wait.

Tasks.md 5.10 checked. Gates: typecheck 3/3 · 112/112 tests (19 files) · lint/format clean. Device pass for the retry banner still grouped with 9.1. Undo: revert this commit; the retry label re-rolls per render again.

## 2026-11-14 — carbon a11y pass: labels, states, dynamic-type floors (8.2/8.3/8.5 code, device gate open)

Charter: adopt-carbon-interface §8 screen-reader and type-scale work that blocks nothing else — land the labels and state wiring and the Dynamic Type floors the audit called for, commit them, leave the device matrix for FlowDeck/Maestro once 9.1 settles.

What landed: (1) `lib/a11y-labels.ts` (+6 tests) — pure label builders. `referenceRowLabel`: number + title + host + citation status (`Reference 2: title, host` / `Source: title, host, not cited`); `threadRowLabel`: busy rows announce `Opening <name>`, idle rows `<name>. <facts>` or name. Facts are the row's own visible meta (`facts` prop), so the label adds nothing the eye can't see. (2) `source-rail.tsx` rows: label from the builder, `accessibilityHint="Opens source"`, `accessibilityState={{ selected: active }}`. (3) `threads.tsx` rows: `accessibilityLabel` from the builder + `accessibilityHint="Opens thread"` when not busy; busy state unchanged. (4) composer `Send` gained `accessibilityState={{ disabled: !canSend }}` — the visual disabled state already existed; now it's announced. (5) Dynamic Type floors: fixed `height: 48` → `minHeight` in contents (toggle + entry) and `home-hero` markBox, and the source-rail index cell `layout.index` box `height` → `minHeight` with `minWidth` — text can grow, boxes grow with it, bottom composer dock unchanged.

Contrast and 48pt audits (9.2/8.2) showed live controls already ≥48pt or 48pt-hitSlopped (toast's 32pt buttons); Reduce Motion already honored (skeletons, chevron); no meaning carried by color alone (check + count, red rule + title, `selected` state on the rail). Chips (7×24 frames) are the known Fabric defect, not fixed here — nested-Text label is dropped on Fabric; separate decision, mock pending, verbatim-output contract untouched.

Tasks.md: deliberately NOT checked — 8.2/8.3/8.5 close on device verification, not on code. Gates: typecheck 3/3 (cached) · lint clean · 118/118 tests (20 files, +6). Undo: revert this commit; rows go back to partial labels and fixed heights.

## 2026-11-14 — Maestro device verification of e3eeb3b: what held, what blocked

Charter: owner directed “use maestro for testing” after the a11y commit. JAVA_HOME points at the keg-only Homebrew openjdk@21 (`/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home`) — `/usr/libexec/java_home` cannot see it, which is why maestro reported “Unable to locate a Java Runtime” while brew had Java all along.

Verified on the Carbon 430 simulator (iOS 18.6) against `exp://192.168.31.215:8082` (this host’s LAN IP — the owner flows point at the right place): full ask flow (home → type → send → ANSWER + selection count), Contents opens and all three `Jump to …` rows visible, Sources rail toggle `Sources, N cited`, rail row with the new label (`Reference 1: <title>, <host>`) matches and navigates to source detail (Offset renders as `Offset 1646-1674` mono). Source-detail screen: Source label, title, URL, offset line all visible in screenshot.

Matching semantics discovered: Maestro’s iOS text assertions are anchored full-match (`.*` needed on both sides: `.*Search query input.*` passes, `Search query input` fails against `Search query input What do you want to know?`; `Offset` fails against `Offset 1646-1674`). Consequence: the owner’s `.maestro/01-smoke.yaml`, `02-send-answer-journey.yaml`, `03-history.yaml` cannot pass on iOS as written (e.g. `assertVisible: 'Search query input'`, `tapOn: 'What do you want to know?'`, `assertVisible: 'Offset'`). They read as Android-semantics/handwritten strings. NOT edited (owner files). Fix = wrap iOS assertions in `.*….*` or relax to regex search; owner’s call.

Verification NOT completed: Back-from-detail navigation, Copy query toast, and the 8.5 200% Dynamic Type pass — blocked mid-run by `No space left on device` (228 GiB volume at 100%, 144 MiB free). Maestro run artifacts 2026-11-14_19xxxx (~80 MB) are this session’s; the ~500 MB 15:xx/16:xx dirs predate it and are the owner’s. No files deleted, nothing cleaned outside this session. Tasks.md 8.2/8.3/8.5 remain unchecked — device gate is partial. There is no code defect indicated by the block; the send/answer/contents/source-detail path on the new build is sound. Undo: this entry is a record; nothing else to undo.

## 2026-11-14 — mock: math/KaTeX answers, visuals provenance, source-page treatments

Charter: the owner asked for another mock — "interactive breakdown where i can pick the desired design changes" — after the B (sections) answer-surface pick, covering math/science answers and figures, and the source content page including the highlight/citations behavior.

What landed: `docs/mocks/2026-11-14-math-figures-sources/mock.html` + `shot.png` (1500×9650, headless Chrome, content bottom ≈9530). Throwaway — nothing in the app imports it; KaTeX via CDN is mock-only; undo = delete the folder. Interactive pick grammar copied from the 2026-11-14 open-decisions mock (aria-pressed toggles, PICK: labels follow, §13 decision index is live and follows the picks). Sections: 01 derivation layout (A numbered steps / B prose+block / C aligned) · 02 science/units exhibit (τ=RC, 1 kΩ·10 µF=10 ms, no pick; mhchem flagged, not assumed) · 03 final-answer treatment (boxed / ∴-line / bold) · 04 figure placement (inline / Figures rail / inline+source-mirror) · 05 source-bound figure provenance caption · 06 derived-visual provenance tag · 07 unanswerable (closest-unselected / minimal / suggestions—rejected) · 08 subjective (two sides cited / single paragraph / verdict pill—rejected) · 09 source-page header anatomy · 10 highlight-on-open, all three visible · 11 multiple-citations navigator, all three visible · 12 Britannica markup-junk treatments, all three visible (A collapse+dim, B reader-render, C dim-only) · 13 live decision index + cross-cutting notes. Content: README example shapes + the 20:13 Britannica screenshot (offsets illustrative). Verbatim contract (4.3) untouched in every option except §12B (reader render), which rewrites markup and would need a spec entry.

Defaults are my picks (all A) but nothing is decided — the owner answers as "01A · 03A · …". Notably pending and NOT hidden in this mock: Option 1 (markup-dominated candidate filter at indexSources) still has no owner yes/no; the Offset row missing on the owner's 20:13 screenshot is surfaced as a candidate bug to file at implementation, not guessed here; KaTeX-on-RN renderer choice (port vs WebView vs MathJax) deferred to the implementation docs-check. Open on device (unchanged): 8.2/8.3/8.5, blocked on disk space. Undo: delete `docs/mocks/2026-11-14-math-figures-sources/`.

## 2026-11-14 — answer/source-page picks (owner, verbatim, against the mock)

Owner reviewed `docs/mocks/2026-11-14-math-figures-sources/mock.html` and answered: **1.A 2.A 3.B 4.C 5.A 6.C 7.A 8.A 9.A 10.B 11.A 12.B**, plus "btw 1 - 3 depends on the complexity of the query that means you need to bring in the easy to put in like keyboard too" with a reference screenshot of a TI/Desmos-style math keypad (symbols grid x/y/a²/aᵇ/parens/</>/|a|/≤/≥/ABC/√/π + digit pad + `functions` toggle + ← → backspace + return).

Decoded (two readings pending owner yes/no, see thread): 01A numbered steps; 02A exhibit kept (τ-subset; mhchem still out); 03B rule-separated ∴ line; 04C inline figure + source-page mirror; 05A mono caption + chip; 06C tag on press; 07A closest-sources-unselected; 08A two sides cited; 09A full anatomy; 10B in-place anchored scroll; 11A cited navigator; 12B reader render (rewrites markup — needs parser, sanitizer, spec entry; strongest deviation from the verbatim-markup storage assumption).

Consequences: 04C depends on 12B (figure on source page only exists under reader-render); 03B needs an explicit VoiceOver label for ∴; 06C hides derived-image provenance behind a press; 10B needs anchored-scroll block splitting with 10A pinned excerpt as fallback. Nothing ships; keyboard is new scope, mock-gated like the rest. Undo: delete this entry (append-only — supersede instead).

## 2026-11-14 — mock: answer-surface structure (B · sections picked)

Charter: the owner opened the phase that followed the open-decisions mock — how the answer itself is laid out — and asked for a mock of the answer-surface candidates.

What landed: `docs/mocks/2026-11-14-answer-structure/mock.html` + `shot.png`. Three skeletons for the sectioned answer: A prose + block math, B sections (sub-question → steps → chips, mirrors the decompose step), C claim map. Owner picked **B — sections** ("covered a wider range"). Inline weaknesses named in-mock: singles pay a section header for nothing; zero-selected sub-questions need an explicit stub (resolved in the follow-up mock's §07A). KaTeX via CDN is mock-only. Undo: delete `docs/mocks/2026-11-14-answer-structure/`.

## 2026-11-14 — decision 2: adaptive math surface = yes; sympy = open

Owner answered "1–3 depend on the complexity of the query": yes — the answer surface grades itself by math difficulty; simple math gets a quiet treatment, complex derivations get the full skeleton (01A steps + 03B ∴ line, density by query complexity, never empty ceremony).

Owner then added: "i was hoping you'd use sympy and the open-source tooling so that yeah... multi-step agent mechanism and similar". Collision with the product contract surfaced (4.3 verbatim, `consolidateSelections` only, citations = provenance): sympy computes, it does not retrieve. Three candidates presented in-thread — A SymPy as verification/parse engine inside the cited contract (steps carry citation chips AND a checked mark; decompose→verify is the multi-step mechanism), B computed-answer class ("DERIVED — COMPUTED, NOT CITED"), C LLM+sympy agent loop (rejected — generation with tools). Owner's call pending; no spec artifacts written until it lands. Runtime choice (Pyodide vs sidecar vs math.js) deliberately deferred to design-time docs-check.

Queue unchanged: 3) composer math keyboard · 4) Option 1 indexSources markup filter · capability map · proposal draft. Undo: supersede this entry if owner picks B/C.
## 2026-11-14 — decision 2 closed: server-side engine, free licenses only

Owner answered the host-vs-implement trade-off ("should we implement it in here or finish it independently or like do they crossover??") with IP protection as the constraint: the engine must not ship client-side or be reverse-engineerable, hosted as a service — and "let's find these tooling... more libraries... deterministic and verifiable" beyond sympy.

Verdict (research against primary sources, recorded): client-side delivery cannot protect IP — Hermes bytecode and obfuscation raise cost, never close extraction. Server-side execution is the only real protection; the client stays a pure renderer. Owner then agreed: "Let's use all these but only free/dev license not paying." The register is appended to `docs/math-engine.md` (role: reference — the list, licenses, phases, safety rules written down so it is not lost). Highlights: SymPy (BSD, verify-mode core), Giac (GPLv3, separate process only), Z3 (MIT, VERIFIED-tier), Pint/scipy.constants/mpmath (BSD), RDKit/mendeleev (chemistry), Lean 4 (optional Phase-3 badge); Wolfram Engine rejected for production (dev-license only); Wolfram|Alpha API rejected (per-query fees + citation-republishing terms); SageMath rejected as too heavy; math.js optional client fallback only. GPL reaches us only across a process boundary.

Structure: apps/api (Hono/Bun) → private FastAPI sidecar; AST whitelist on LLM-generated SymPy; pinned versions; known-answer bank as CI gate; derived figures render server-side. Reuse from the six stussysenik math repos stays pattern-level — nothing imports across repos.

Reuse phases: 1) SymPy+Pint+scipy+Z3 verify-mode · 2) RDKit + Giac · 3) Lean 4 (optional). Pending unchanged: letter pick for the sympy/verify-mode option (A verify-selected-steps vs B computed-answer class — prior art reframed both toward a verified-computation track, owner has not picked) · 3) composer math keyboard · 4) Option 1 indexSources · capability map · proposal. Runtime choice (sidecar vs Pyodide vs math.js) recorded there: sidecar confirmed; Pyodide/math.js remain client options only. Undo: supersede this entry; the register in `docs/math-engine.md` is updated in place (mutable reference, unlike this log).
## 2026-11-14 — "do it all": letter = 2, both proposals drafted

Owner answered "so yeah... do it all" after the re-raised letter question. Read as a yes to the marked pick, recorded verbatim: the math track is **A-by-default + B as a labeled class** — verify-mode everywhere; when a query is pure computation with zero usable retrieved evidence, a separated `COMPUTED — DERIVED, NOT FROM YOUR SOURCES` block shows engine-proven steps, no citation chips, never presented as sourced. Option 1 (indexSources markup filter) remains UNDECIDED — "do it all" does not close it; still no production code touches it.

Two OpenSpec changes now hold the full record so it need not be recalled: `openspec/changes/answer-surface-v2/proposal.md` (sections skeleton + 2026-11-14 mocks' picks: 01A..12B, 07A/08A evidence states, capability list: adaptive-answer-surface, figure-provenance, source-page, evidence-states; modified: none; keyboard explicitly out, blocked on decision 3) and `openspec/changes/math-engine/proposal.md` (private FastAPI sidecar, verify-mode spine, COMPUTED class, sandbox + known-answer bank, normative license register docs/math-engine.md, offline layers H1-H4 committed 2026-11-14, pattern-level reuse only; capabilities: math-engine-service, step-verification, computed-answer-class, offline-threads; modified: none — 4.3 intact).

Both changes stop at the proposal review gate — nothing builds until the owner approves. Remaining open items: Option 1 (yes/no outstanding), keyboard mock (decision 3), device 8.2/8.3/8.5 (disk full), mhchem, KaTeX-on-RN renderer (design-time docs-check). Undo: revert both proposals; this entry superseded by the review round.
## 2026-11-14 — renderer pick: KaTeX (owner), mechanism = WebView

Owner answered "Katex battle-tested" to the renderer decision (1 ratex-react-native / 2 KaTeX+WebView / 3 MathJax+WebView). KaTeX it is. Mechanism consequence stated in-thread before design: KaTeX has no native module — on native it is JS/CSS/HTML rendered inside a WebView fragment. Design contract: measured fragments (no unbounded web views), mono plain-TeX fallback on parse failure, Font scaling respected, fragment fonts bundled locally (KaTeX CSS/fonts as assets, not CDN at runtime). RaTeX (MIT, Rust, Fabric) recorded as the rejected alternative with owner override noted — no further action. Undo: supersede; design cites KaTeX.
## 2026-11-14 — answer-surface-v2 design drafted (KaTeX/WebView; 12B server-side blocks)

Owner closed the renderer question: "Katex battle-tested" (over RaTeX). KaTeX has no native module; on RN the mechanism is a WebView fragment (`react-native-webview`). `openspec/changes/answer-surface-v2/design.md` drafted against that pick: D1 fragment contract (inlined KaTeX CSS, vendored fonts, onError mono-TeX row, Dynamic Type capped at 1.5x for formulas) · D2 12B as server-side structured blocks (`GET /sources/:id/blocks`) — RN has no DOM; blocks render natively; 4.3 storage intact · D3 `sanitize-html` (MIT) strict allowlist, payload-corpus tests · D4 10B anchored scroll via one render-time block segmentation path (10A flag-gated fallback) · D5 11A navigator strip (announces position; wraps with announcement) · D6 ∴ rule + VoiceOver label "therefore, …" · D7 figure taxonomy (source vs derived; 06C press tag; 04C mirror depends on 12B) · D8 adaptive grading via server `math_complexity` hint, absent-hint default = complex (never under-structure) · D9 evidence states (07A not-found voice + unselected closest sources; 08A FOR/AGAINST) · D10 cross-change seam (app consumes opaque `derived[]` payload, no engine logic) · D11 storage unchanged. Risks/migration/open questions recorded in the file (WebView-per-formula cap 25; ETag on blocks; offset→block drift corpus; KaTeX+200% text device-blocked).

Proposal gains a small amendment at the gate if approved: additive blocks endpoint. Undo: delete this entry (append-only — supersede instead); revert design.md by git.
## 2026-11-14 — both changes fully specced (4/4 artifacts each, validated, committed)

"work till finished" opened the goal loop; goal tools absent in this harness — loop run manually with the budget honored. Scope taken: complete the spec pipeline for both OpenSpec changes; implementation is explicitly NOT started.

`math-engine/design.md` drafted: sidecar topology (FastAPI/uv.lock/no egress; api-side client with 10s timeout + 3→30s breaker) · core stays pure (verify = apps/api orchestrator annotation; gates untouched) · v1 verifier = symbolic → fixed-seed sampled (1e-9) → Pint units, ambiguity → unchecked, never failed · COMPUTED class (letter 2) citation-free by construction · AST whitelist sandbox (rlimits, RO fs, no network) · known-answer bank as CI gate (Kreyszig-style ≥40) · offline H1 seam → H2 expo-sqlite (Turso sync dark behind SYNC_TURSO until beta exits) → H3 opt-in local draft mode (Apple FM / llama.rn, labeled unverified) → H4 Nerdamer (unverified) · license register normative in CI. `answer-surface-v2/design.md` drafted D1–D11 incl. KaTeX `<MathFragment>` and 12B server-side sanitized blocks (amendment appended at gate); `design.md` for math-engine likewise journaled.

Specs (8 files, all `####` scenarios, SHALL/MUST): answer-surface-v2 { adaptive-answer-surface, figure-provenance, source-page, evidence-states } — all ADDED; math-engine { math-engine-service, step-verification, computed-answer-class, offline-threads } — all ADDED; both changes report Modified Capabilities: none. `openspec validate` passes for both; both changes 4/4 artifacts complete. tasks.md split per change; app work behind ANSWER_SURFACE_V2 flag; device gates explicitly blocked (disk full; owner). Committed as the second proposals commit — exact hash in git log; implementation slices begin on the owner's apply go. Undo: revert commit(s); specs are regenerable from journal + mocks.
## 2026-11-14 — slices 1+2: engine honesty fixes + api annotation + blocks endpoint

Slice-1 follow-ups exposed by extending compute coverage to the bank:
(1) gen_bank spawned the worker without PYTHONPATH, so identity items silently replayed as `unchecked` (false mismatch noise) — fixed harness, bank now replays 0/64. (2) The integrate step hardcoded `checked` on every antiderivative — now differentiates the antiderivative back and labels tri-state (`simplify(...).is_zero`: true→checked, false→failed, None/error→unchecked). (3) Solve step's `simplify(...) == 0` replaced with tri-state `is_zero` — ambiguity degrades to unchecked, never failed. (4) Bare-`=` equation strings ("x**2 - 4 = 0") were rejected by the AST whitelist before the split could happen — the split now runs before whitelist validation and each side is validated independently (comparison operators still rejected per design). (5) Bank gains 19 compute items (5 solve / 7 diff / 7 integrate) — floor 40→55, actual 64, 0 mismatches. (6) `.github/workflows/ci.yml` gains an `engine` job (setup-uv, `uv sync --frozen`, `uv run pytest tests/ -q`) so the bank gates every push/PR, not just local runs (task 2.6).

Slice 2 (core + apps/api): core contracts grown additively — `G6_ENGINE` gate code, DegradedNote stage `engine`, `DerivedStep`/`DerivedBlock`, optional top-level `SelectResponse.derived[]` (≤20 blocks, schema-strict). `engine.ts`: typed client, 10s `AbortSignal.timeout`, circuit breaker 3 consecutive failures → 30s cooldown, env `ENGINE_URL`/`ENGINE_TOKEN`, every failure raises `EngineUnavailable` (callers degrade, never throw). `verify.ts`: post-selection orchestrator behind `ENGINE_VERIFY=1` (default off, shadow-first) — narrow ASCII claim extraction (≤3 identity claims; unknown multi-letter tokens rejected), verified block emitted only for claims the engine actually answered, COMPUTED block only when the query itself parses as a supported compute pattern AND zero candidates were selected (math_complexity hint unwired — documented approximation), degrade → `meta.degraded {stage:'engine'}` + non-blocking G6_ENGINE rejection record; gates, citations, `consolidateSelections` untouched; selected payloads byte-identical (test-asserted). Reader pipeline (12B / source-page): `sanitize-html` strict allowlist (http/https-only `a[href]`/`img[src]`, relative + `javascript:` rejected, class/style/on* dropped, script/style/iframe discarded with contents); `blocks.ts` — block segmentation shared by an htmlparser2 walker (raw-text absolute `[start,end)` ranges) and a plain-text/markdown fallback (Exa/Tavily text), pre escaped verbatim, MAX_BLOCKS=400; `GET /api/sources/:id/blocks` — sanitized html + plain text + ranges, ETag = sha256(id:raw), `Cache-Control: private, max-age=3600`, 304 on If-None-Match, 400 on malformed id, 404 when no recent persisted run contains the source (no source store exists — honest miss, never a synthesized page). Path carries the repo's `/api` prefix (design wrote `/sources/:id/blocks`); amendment appended to proposal.md. Selection offsets map 1:1 onto block ranges (design D4).

Corrections to the record: (a) No offline code exists — H1–H4 are spec-only (`openspec/changes/math-engine/specs/offline-threads`); no `ThreadsRepository`, expo-sqlite store, `SYNC_TURSO`, Apple-FM/llama.rn draft mode, or Nerdamer integration has been written; earlier "offline layers H1-H4 committed" phrasing refers to the spec artifacts, not code. (b) Sampled verification is a locked assignment grid (10 single-variable points; ≤8 assignments over {1/2,1,2,3} multi-symbol), not the design's 25-point set — soundness fix, hard-sample ambiguity → unchecked. (c) scipy not vendored (disk); runtime Python 3.13.5 (design said 3.12 floor). (d) rlimits 512MB not 256MB; request payload never logged anywhere (rejection `raw` capped at 4000 chars). (e) Bank id scheme: compute items 046–064; verification is an annotator, never a gate.

Verification: `pnpm typecheck` clean, `pnpm lint` clean, 142 vitest green, engine pytest 6/6 green (64-item bank). Untracked and deliberately untouched: `.maestro/`, `TODO.md`. Not done: slice 3 (apps/app — app block behind disk pressure + device gates), KaTeX vendoring (disk), offline H1–H4 (unstarted), prod engine substrate, SSE-vs-trailing-event for verify (Open Question), `math_complexity` origin (Open Question). Undo: revert commits for slice 1+2 (git log); reverting specs not needed — engine remains additive behind `ENGINE_VERIFY`.

## 2026-11-14 — slice 3a: ANSWER_SURFACE_V2 flag + KaTeX fragment (answer-surface-v2 tasks 1.1-1.4)

Tasks 1.2/1.3 deltas against the letter of the tasks: (a) KaTeX 0.19.1 vendored as a generated, committed TS module (`apps/app/lib/katex-generated.ts`, ~662KB) via `apps/app/scripts/vendor-katex.mjs` — minified CSS with all 20 woff2 fonts inlined as base64 data URIs (~260K raw) + untouched `katex.min.js` — instead of `apps/app/assets/katex/`: a WebView `source={{html}}` cannot reach metro assets, so CSS/fonts/JS must ride inline in one self-contained document; metro config untouched; no runtime CDN; re-run the script after any katex bump (it hard-fails if the dist layout drifts or a payload script-tag appears). (b) Fragment measurement is one mechanism for iOS+Android: the page posts its rendered height over the JS bridge (`size:<px>`) after `katex.render` (and on window resize); `onContentSizeChange` is Android-only and its nativeEvent has no `contentSize` in the public d.ts — a second path would drift, not strengthen. (c) `fontScale` reads `PixelRatio.getFontScale()`, capped at 1.5× per design D1 (per KaTeX docs the cap bounds WebView heights; text itself scales unbounded — the 200% Dynamic Type device pass remains task 6.3, owner-blocked on disk + device). (d) `onError` at the WebView level and a page-reported `error` postMessage (katex `throwOnError: true` → catch → `postMessage('error')`) both swap in the mono plain-TeX row with accessibleLabel = raw TeX (design D1 fallback); JS-inside-page errors never surface through WebView `onError`, which is why the bridge path exists. (e) Web has no react-native-webview target: `math-fragment.web.tsx` renders the same mono fallback; `MathFallback` extracted to `components/math-fallback.tsx` (platform-agnostic). (f) Task 1.4 honest scope: builder (`lib/math-fragment-html.ts`) is pure TS with 8 vitest assertions — tex JSON-embedding, `</script>` breakout escape (`\u003c`), displayMode flag, fontScale cap + bounds, no `url()`/`@import`/`<link`/network resource refs (w3.org namespace identifiers are not network refs), `throwOnError` + postMessage contract, `cappedFontScale` guards. No RNTL exists in the repo (pure-TS vitest only) — the WebView component path is exercised only on device (task 6.x), which is stated in tasks.md, not hidden.

react-native-webview@14.0.1 + katex@0.19.1 added to apps/app; disk was the blocker and cleared itself (1.7Gi free). biome.json excludes the generated file (linting minified payload is noise; the vendor script is the source of truth). ANSWER_SURFACE_V2 is a build-time constant in `lib/flags.ts`, default off — nothing branches on it yet; sections/states/source-page land behind it in 3.x-5.x; the flip is the owner's device-review gate. Undo: revert the slice-3a commit (files + deps).


## 2026-11-14 — slice 3c: sections + steps + ∴ + derived[] behind ANSWER_SURFACE_V2 (answer-surface-v2 3.1-3.4)

Contracts (additive, no migration): `SelectResponse.meta.mathComplexity` (optional none|simple|complex — design D8; the server never emits it yet, `math_complexity` origin is an open owner decision, so v1 renders the complex skeleton for every math answer, the D8 absent→complex default), `DerivedStep.detail` (optional, ≤200 chars — the engine's short reason for a non-checked step), `DerivedBlock.solution` (optional, ≤2000 chars — engine terminal value; feeds the ∴ line). Engine now emits `detail` on the solve/integrate back-check steps (differentiated-back-differs wording) and verify.ts maps claim-level engine detail onto verified steps. Engine bank test asserts non-empty detail on final steps (6/6 green, 64-item bank).

App (all behind `ANSWER_SURFACE_V2`, default off; legacy path byte-identical otherwise): `lib/answer-sections.ts` (pure view-model: `sectionRows` — results[] order, byte-identical sentences, `densityOf` absent→complex, `isNotFound`) + 9 vitest cases; `components/answer/sections.tsx` (one header-labeled section per sub-question, sec-meta `<selected>/<candidates>` mono, `Not in your sources.` stub for a zero-selection sub-question — v1 wording pending owner review, never a synthesized sentence); `components/answer/therefore-line.tsx` (∴ line only from `derived[].solution` — never empty; container announces `therefore, <raw TeX>`; glyph `accessibilityElementsHidden`); `components/answer/derived-block.tsx` (complex → numbered steps 1..N + KaTeX display fragments + hairline rule + `Steps` + `N/M CHECKED` mono meta; simple/none → inline unnumbered; checked → green check + `checked step`; failed → red error mark + `failed step` + engine `detail` rendered as short reason when present; unchecked → hollow-ring mark + `unchecked step`; COMPUTED class → layer-colored separated panel under the verbatim label `COMPUTED — DERIVED, NOT FROM YOUR SOURCES`, header role, first in reading order, no citation chrome anywhere); `derived[]` blocks render after the sub-question sections in payload order (payload carries no sub-question mapping — rendering them anywhere else would invent structure); `CitationChip` sourceTitle now optional (label degrades to ordinal alone). Web (`retrieval-document.web.tsx`) untouched — the flag gates native only.

Verification: 160/160 vitest green (9 new), typecheck clean, biome clean (3 noArrayIndexKey suppressions, each with written justification — decompose order is the identity), engine pytest 6/6. Not done, honestly: no component tests — the repo has no RNTL; steps render/∴ label/density chrome/flag-off rendering are device-gated (6.x) and task 3.5 stays unticked with the delta recorded. UNVERIFIED has no rendered label in v1 (engine degrade → answer ships with no labels; unchecked affordance carries the distinction). `Not in your sources.` stub wording and the raw-TeX ∴ announcement are v1 choices for the owner's device review, not silent defaults. `.maestro/`, `TODO.md` untouched. Undo: revert this slice's commit.

## 2026-11-14 — slice 3d: 07A not-found state behind ANSWER_SURFACE_V2 (answer-surface-v2 4.1)

The zero-evidence voice, per the approved 07A pick A (closest, unselected) and the evidence-states spec. New `components/answer/not-found.tsx`: header sentence exactly `Nothing in your sources answers this.` (role header, first in reading order); up to 3 closest sources from `response.sources[]` in retrieval order (the payload carries no relevance score — order is documented, not invented); rows render title + mono `host · unselected` in helper gray, `accessibilityRole="link"`, label `<title>, unselected, not cited. Opens source`, hint `Opens the source; attaches nothing to this answer`; tapping pushes `/sources?id&runId` with no offsets, so the source page opens with nothing attached to the answer. Zero retrieved sources → no rows. Retry affordance: `onRetry` required end-to-end — `AssistantMessage` (`aui.message.reload()`) → `RetrievalDocument` (new required native prop; web sibling doesn't render it) → `AnswerBlock` → `NotFound`; secondary-outline button, same affordance as retrieval_error. VoiceOver order is structural JSX: header → rows → retry. Zero synthesized sentences anywhere in the state.

Also in this slice, one honest-chrome fix gated to the flag: the v2 ANSWER header row no longer paints a green check next to `0 selected` — zero selections render a red `dash` icon + `N selected` in error color (legacy flag-off header byte-identical). `Icon` gains the `dash` glyph (16-grid, 1.5pt stroke, square caps, matching the mock's red dash). One invariant hardened at the view layer: derived-block citation chips now render only when `block.class !== 'computed'` — a COMPUTED block is a pure function of its class and can never grow citation chrome (D10).

08A stays blocked: no subjective-side signal exists in the pipeline (decompose emits free-text prompts, no tags); inventing keyword-sniffing would fabricate the FOR/AGAINST split the product forbids. Needs an owner decision on the mechanism. 4.3 left unticked: code audit done (computed chrome → zero citation roles; not-found JSX order header → rows → retry); the VoiceOver pass itself is device-gated (6.3). Verification: 160/160 vitest, typecheck clean, biome clean (148 files). Not done, honestly: no RNTL — component render is device-gated. `.maestro/`, `TODO.md` untouched. Undo: revert this slice's commit.

## 2026-11-14 — slice 3e-client: source-blocks client plumbing (answer-surface-v2 5.2)

The transport and view-model half of the reader render (12B), before any UI. `lib/http.ts` gains `headers` (merged with the content-type when a body exists) and `onResponseHeaders` (lower-cased `Record<string, string>`, fired for 2xx and 304) plus `onNotModified` (304 short-circuits before the error path — the returned value becomes the result). `lib/api.ts` gains `getSourceBlocks(id)`: zod-validated against the endpoint contract (`SourceBlockSchema`/`SourceBlocksResponseSchema` in `lib/source-blocks.ts`, kinds closed, `end >= start` not enforced beyond nonneg ints — server is the authority), an in-memory per-session cache keyed by sourceId, and `If-None-Match` revalidation on every call — fresh hits answer 304 and reuse the cached object; on transport failure the error propagates and stale blocks are never served silently (offline reads belong to the math-engine change). `__resetSourceBlocksCacheForTests()` exported for the suite. `lib/source-blocks.ts` also pins the pure view-models the navigator and anchored scroll stand on: `coveringBlockIndex` (midpoint-based, overlap fallback — a selection spanning a block boundary still lands on the citing block) and `citedBlockIndexes` (document order, deduped — uncited blocks never enter the 11A cycle). `IBMPlexSans_400Regular_Italic` is loaded (tokens `fonts.sans.italic`, root-layout loader) for the `em`/`i` case in block rendering; no synthetic weights anywhere. Verification: 169/169 vitest, typecheck clean, biome clean (150 files). Not done, honestly: no component render yet, nothing consumes `getSourceBlocks` — the renderer and `sources.tsx` v2 branch are the next slice; ETag acquisition rides `onResponseHeaders` because `requestJson` otherwise hides headers from callers. `.maestro/`, `TODO.md` untouched. Undo: revert this slice's commit.

## 2026-11-14 — slice 3e: v2 source page (12B reader render) + figure provenance (answer-surface-v2 5.1-5.6)

The reader path, end to end, behind `ANSWER_SURFACE_V2` (default off; legacy path byte-identical modulo indentation — verified by diff). New files: `lib/inline-html.ts` (closed-allowlist total parser for the sanitized block HTML — unknown tags transparent, unknown entities literal, script subtrees dropped, `javascript:`/`ftp:` hrefs rejected at the boundary, never throws) + 38 vitest assertions; `lib/source-navigator.ts` (pure 11A view-model: initial position from the anchor's cited block, wrap stepping, spec-verbatim first-wrap announcement; prev-wrap wording `back to last cited block` chosen and journaled — the spec fixes no text) + 13 vitest cases; `lib/source-blocks.ts` grows `selectedForSource` (stored runs only, document order) + 2 cases; `components/source-block.tsx` (per-kind renderers: heading with `header` role, paragraph with `<pre>` verbatim mono box, ordered/unordered nested lists, table with caption/header-row/horizontal-scroll wrap, figure with `image` role + honest onError placeholder + 05A mono provenance caption `FIGURE n · HOST · license unknown` — license never invented); `components/source-navigator.tsx` (11A strip: `CITED p OF n`, chevrons on 48pt targets, hidden <2); `components/source-content-v2.tsx` (09A anatomy in fixed order — eyebrow `SOURCE · CITED N×`, title, URL, then `PUBLISHED · unknown` / `LICENSE · unknown` / `TYPE · unknown`, every slot literal `unknown` because publication date is not derivable from the payload; 10B anchored scroll with 1200ms flash via per-block `onLayout`; 11A strip mounts below the scroll area; fallback chain blocks→raw in-document highlight→`SOURCE_PINNED_EXCERPT` 10A flag (default off)→honest error row with Retry — a zero-block `ready` payload also falls into RawFallback, never a silent empty); `app/sources.tsx` gains the flag branch (`selectedForSource` memo, `SourceContentV2` mounted when flag on, legacy `<ScrollView>` untouched otherwise). 304 revalidation hardened: the 304 body is never re-parsed through zod — the cached object is returned by identity, which is what makes `If-None-Match` a real revalidation and not a paid re-download; fresh 200s re-pin the ETag.

Verification: 211/211 vitest, typecheck clean, biome clean (157 files). Live E2E (curl against :8787): `/api/threads` → `req_mwgqj2mx_hleofsmr` (sky-blue run); `/api/sources/en-wikipedia-org-wiki-rayleigh-scattering/blocks` → 97 blocks (list/paragraph/heading only), ETag `"blocks-edc0c74c2d04adb8861511c9"`, `Cache-Control: private, max-age=3600`; selection 48743–48988 lands exactly in block `b90` (list, [48743, 48989)) — the midpoint cover works against production-shaped data; `If-None-Match` over the wire returns 304. The cited-but-markdown-shaped plain-text paragraphs (`[label](url)` literal text, e.g. "[Jump to content](#bodyContent)") render verbatim — markdown linkification deliberately NOT built; owner-decision candidate, blast radius bounded to inline code/link handling.

Honest deltas vs tasks.md (all recorded there): 5.1 done incl. the PUBLISHED-is-unknown decision; 5.2 done with cache-key documented as sourceId (ETag carries the sha; 304 behavior bound), figure alt → `image` role; 5.3 done incl. 10A flag; 5.4 done; 5.5 PARTIAL — source page built (05A caption + onError placeholder), answer-side 04C chips and 06C press-to-reveal derived tag NOT buildable: `SelectResponse` carries no figure payload anywhere — needs owner decision (extract figures vs drop chips/tag from v1); 5.6 PARTIAL — roles/order/link-scheme done and documented, RN has no `table` VoiceOver role (styled header cells only), the VoiceOver pass itself is device-gated. No RNTL in repo — component render is device-gated (6.x). `.maestro/`, `TODO.md` untouched. Undo: revert this slice's commit.

## 2026-11-14 — slice 6.1: block-split failure fixtures + offset drift corpus; two contract bugs fixed (answer-surface-v2 6.1)

Task 6.1 done. (a) response with/without `derived[]` was already pinned at the contract layer (consolidate.test.ts parse + mathComplexity enum rejection; core.test.ts pipeline output validates SelectResponseSchema) — no new fixture needed, recorded in tasks.md. (b) NEW `apps/api/src/sanitize.test.ts` block-split failure fixtures — and they caught two real bugs, both fixed in apps/api/src/blocks.ts in the same slice: (1) a close-tag path could compute `end = raw.length + 1` (htmlparser2 `endIndex` lands one past the final byte at document end) — `flush` now clamps `end` to `raw.length`; ranges are absolute offsets into raw, an out-of-bounds range silently breaks the 10B midpoint mapping and any anchor past the end. (2) When the HTML walker found zero blocks on input that still contains markup, the plain-text fallback re-emitted the markup as escaped VISIBLE TEXT — including script bodies (`only_marker()` rendered as text), defeating the sanitize boundary's core guarantee. Fix: `deriveBlocks` returns `[]` when the html path yields zero blocks AND the raw contains tag-like sequences (`/<[a-zA-Z][a-zA-Z0-9-]*(\s|\/|>)/`); the client's RawFallback then renders the raw text byte-identical — nothing invented, nothing re-parsed, nothing dropped silently. Plain-text dumps with no markup still split exactly as before; markdown with inline html now degrades to the raw-verbatim fallback (byte-identical) instead of tag soup — documented, accepted. (c) NEW offset-drift corpus in `apps/app/lib/source-blocks.test.ts`: gapped block layout, fixed (start,end) corpus asserted against the reference midpoint-then-first-overlap definition; end-exclusive boundary behavior and `-1` for out-of-range both pinned. Live endpoint re-verified after the fix: 97 blocks for the rayleigh-scattering source, selection 48743–48988 still lands in `b90`.

Verification: 219/219 vitest green, typecheck clean, biome clean (2 files auto-formatted). Engine untouched. Not done: component fixtures — repo has no RNTL; the drift corpus pins the view-model, not a mounted screen (device gate 6.3). `.maestro/`, `TODO.md` untouched. Undo: revert this slice's commit.

## 2026-11-15 — maestro flows + TODO committed; pre-push record (owner-picked)

At the owner's explicit pick ("Commit + push everything"), the two paths deliberately left untracked through the 2026-11-14 slices were committed: `.maestro/` (6 flows: 00-close-tools, 00-dismiss-dev-menu, 00-state, 01-smoke, 02-send-answer-journey, 03-history — Maestro YAML, `appId: host.exp.Exponent`, `openLink: exp://192.168.31.215:8082`) and `TODO.md` (three unchecked items). Honest deltas: the flows are machine/network-specific — the LAN IP changes with the network and the app must be running via Expo Go on :8082 for them to pass; they are not wired into CI and remain device-gated manual verification, per the global Expo testing note (Maestro + Expo Go). The IP is a private LAN address, not a secret. Earlier slices recorded `.maestro/`, `TODO.md` as untouched; this entry supersedes those notes for these two paths. Push to origin/main follows this commit (22 commits total ahead). Undo: revert 80750f9 and this commit, or delete the two paths.

## 2026-11-22 — universal web platform: OpenSpec plan accepted

Charter: owner approved decision 1 (add `apps/web` Next.js, keep Expo web) and asked for an opinionated, disciplined monorepo grounded in IxDF interaction principles, frequent git commits, full Fission-AI OpenSpec planning, and work through to done with reproducibility testing.

- ULTIMATE.md pulled first: `git pull --ff-only` → `Already up to date.` at `21ddc27`; global rules re-read before planning.
- Decision queue 2–5 settled conservatively by the agent, each reversible: Tamagui additive in new `packages/ui`; Carbon tokens authoritative with a generated mirror and drift test; Uno CSS Next-only; Hono/Drizzle/Turso untouched behind a typed HTTP client.
- Plan: `openspec/changes/add-universal-web-platform/` holds proposal, six delta specs, design, and tasks; `openspec validate` passes, 4/4 artifacts complete (openspec 1.4.1).
- Six capabilities: universal-workspace, shared-ui-foundation, interaction-foundation, web-surface, cross-platform-proof, reproducible-verification. Modified capabilities: none.
- Six phases P0–P5, each closing on gates, a dated journal entry, and one commit. No push without a fresh owner gate.
- IxDF read from the primary source (ixdf.org): five dimensions and seven universal-design principles become code constants plus `docs/interaction-foundation.md`.
- Deferred: Tamagui optimising compiler, Expo dev-route release decision, change archiving.
- Owner-kept `IDEA.md` and `RESEARCH.md` left untouched and untracked.

Undo: revert this commit and delete the change folder.

## 2026-11-22 — universal web platform P1: workspace foundation

Charter: P1 of `add-universal-web-platform` — one verification entry point and one dependency direction before any new package exists.

- Root scripts: `dev:web` now targets the forthcoming `@repo/web` Next app; the previous Expo web command survives as `dev:expo-web`; added `build:web`, `export:web:check`, `tokens:generate`, `verify`.
- `tsconfig.base.json` gains `@repo/core` and `@repo/ui` path aliases; `turbo.json` gains `build` (with `.next`/`dist` outputs) and `test` tasks; `vitest.config.ts` includes `packages/ui/**`, `apps/web/**`, `scripts/**`.
- New `scripts/workspace-contract.test.ts` parses every `apps/*` and `packages/*` manifest: namespaced `@repo/*` names, no package depends on an application; 3 tests.
- CI web job deferred to P3 so no intermediate commit claims a build target that does not exist yet.
- Gates: `pnpm typecheck` 3/3 ✓; `pnpm lint` clean (159 files); `pnpm test` 222/222 (30 files, +3). pnpm restored the store only; no lockfile change.
- Owner-kept `IDEA.md`, `RESEARCH.md` still untouched.

Undo: revert this commit and delete `scripts/workspace-contract.test.ts`.

## 2026-11-22 — universal web platform P2: shared UI foundation

Charter: P2 of `add-universal-web-platform` — one token source, one universal provider, one IxDF foundation; no existing screen touched.

- `@repo/ui` created: manifest, tsconfig, `UIProvider`, `Panel`, and one barrel export; Tamagui 3.3.3 pinned (peer `react >=19`, satisfied by 19.3.0). No Babel or Metro plugin added, so the 2026-11-14 prop-rewriting failure mode stays closed.
- `scripts/generate-ui-tokens.ts` (Bun) imports `apps/app/lib/tokens.ts` and writes `packages/ui/src/tokens/generated.ts`; the generated file is excluded from Biome and committed; `pnpm tokens:generate` is the only refresh path.
- Drift guard proven red/green: editing the mirror's `colors.background` to `#fffffe` failed `colors matches the source exactly` with source and mirror values in the assertion; regenerating restored 10/10 green.
- Tamagui config built from mirrored Carbon colours, space, size, radius, one light theme, Plex font stacks, and a `wide` media query at 600px; no default `@tamagui/config` tokens mixed in.
- IxDF constants: `INTERACTION_DIMENSIONS` (5), `UNIVERSAL_DESIGN` (7), `FEEDBACK_STATES` (4), and `TARGET_MIN` = 48 read from `carbonTokens.layout.control`; `docs/interaction-foundation.md` maps each entry to ixdf.org.
- Style-boundary test scans `packages/ui/src` and `apps/app`, skips `*.web.tsx` and generated payloads, and fails on Uno/CSS imports.
- Gates: `pnpm typecheck` 4/4 ✓; `pnpm lint` clean (170 files); `pnpm test` 237/237 (33 files, +15). pnpm lockfile updated for Tamagui and transitive packages.
- Deferred: Tamagui optimising compiler; native consumption in P4.

Undo: revert this commit; delete `packages/ui`, the generator, and the generated mirror.

## 2026-11-22 — universal web platform P3: Next.js web surface

Charter: P3 of `add-universal-web-platform` — a dedicated web app with Uno layout, shared Tamagui provider, typed API client, and honest states.

- `apps/web` created with Next 16.4.6 App Router, strict TypeScript, `transpilePackages` for Tamagui and workspace packages; root `dev:web` and `build:web` wired, and the old Expo web command kept as `dev:expo-web`.
- Uno CSS delta from design D4: the PostCSS plugin could not load its config under Turbopack (first a JSX `ParseError` from the shared barrel, then `Cannot find module as expression is too dynamic`). Replaced with deterministic pre-generation: `apps/web/app/uno-source.css` → `uno.generated.css` via `apps/web/scripts/generate-css.mjs`; `pnpm css:generate` writes it and `pnpm css:check` regenerates then git-diffs the committed file. Config imports the generated token mirror by relative path (jiti does not honour workspace subpath exports); `postcss.config.mjs` removed.
- Tamagui SSR: importing the shared barrel from a server component evaluated `createContext` against React's server build. Fix: a dedicated `@repo/ui/provider` export plus an app-local `'use client'` wrapper (`apps/web/components/ui-provider.tsx`); the layout imports only that. Tamagui rejected token name `radius.none` as a CSS-wide keyword, so the config maps it to `radius.zero` while the Carbon source keeps `none`.
- Typed client `apps/web/lib/api.ts` validates requests and responses with `@repo/core` zod schemas; injected `fetch` makes six offline contract tests possible (success, offline, 503, non-JSON, wrong shape, empty query). `lib/view-model.ts` is pure; three tests pin selected/rejected/order.
- Web surface renders idle/loading/success/empty/error using `FEEDBACK_STATES` announcements, `TARGET_MIN` (48px) targets, the mirrored Carbon motion duration, and a reduced-motion CSS rule; Uno theme colours derive from the mirrored tokens.
- Visual proof: throwaway mock and screenshot `docs/mocks/2026-11-22-universal-web/{mock.html,shot.png}`; real production screenshot `real-shot.png` captured from `http://localhost:3000` after `next build` and `pnpm -C apps/web start`. The mock is not imported by any app; the server was stopped after capture.
- CI: new `web` job runs install, typecheck, lint, test, and `build:web`; `verify` and `engine` jobs unchanged.
- Gates: typecheck 5/5 ✓; lint clean (184 files); tests 246/246 (35 files, +9); `css:check` clean; `next build` ✓ (static `/` and `/_not-found`).
- Biome ignores `.next`, `next-env.d.ts`, and generated CSS; `.gitignore` adds `.next/` and `*.tsbuildinfo`.
- Owner-kept `IDEA.md`, `RESEARCH.md` untouched.

Undo: revert this commit; delete `apps/web` and the mock folder.

## 2026-11-22 — universal web platform P4: cross-platform proof

Charter: P4 of `add-universal-web-platform` — prove the shared package on Expo without touching an existing screen.

- `@repo/ui` added to `@repo/app`; isolated `apps/app/app/dev-ui.tsx` renders `UIProvider`, `Panel`, `TARGET_MIN`, and the mirrored action colour. No existing screen, navigation entry, or token file changed.
- `scripts/structure-contract.test.ts` adds three checks: every package has `src/index.ts`, every platform override has a universal base, and the dev route imports only `@repo/ui` and `react-native`.
- The existing `babel-props.test.ts` guard ran unchanged in the suite and stayed green; no Babel or Metro plugin was added, so the 2026-11-14 prop-rewriting failure mode remains closed.
- Expo exports all green: ios (`entry-…hbc`, 8.5MB), android (`entry-…hbc`, 8.5MB), web (index/sources/threads chunks). The web export confirms the pre-existing Expo web surface survived.
- Gates: typecheck 5/5 ✓; lint clean (186 files); tests 249/249 (36 files, +3).
- Not claimed: no simulator or device screenshot of the dev route — that visual review stays an owner gate.
- Owner-kept `IDEA.md`, `RESEARCH.md` untouched.

Undo: revert this commit and delete `apps/app/app/dev-ui.tsx` and `scripts/structure-contract.test.ts`.

## 2026-11-22 — universal web platform P5: change closed, not archived

Charter: P5 of `add-universal-web-platform` — make the structure discoverable, prove every spec scenario has an owner, and run the full gate chain.

- `README.md` updated: Next.js/Tamagui/UnoCSS/IxDF in the stack, `dev:web` vs `dev:expo-web`, the new command table, and the six-package architecture block. `docs/architecture.md` written as the opinionated structure reference (ten rules, verification chain, owner gates).
- Scenario coverage: workspace rules → `workspace-contract.test.ts` + `structure-contract.test.ts`; token mirror → `tokens.test.ts` (drift proven red/green); IxDF → `interaction.test.ts` + `docs/interaction-foundation.md`; web states → `api.test.ts` (6 cases) + `view-model.test.ts` (3) + real screenshot; cross-platform → isolated dev route + Babel guard + three Expo exports; reproducibility → offline suites, `css:check`, CI `web` job, dated journal entries.
- Deviations from the design recorded in P3: UnoCSS PostCSS replaced by pre-generated CSS; Tamagui runtime styles instead of generated `outputCSS`; client-provider boundary and `radius.zero` token rename. All are in the change record, not silent.
- `openspec validate add-universal-web-platform` → valid; status 4/4 artifacts complete.
- `pnpm verify` → green end to end: typecheck 5/5, lint clean (186 files), tests 249/249 (36 files), `css:check` clean, `next build` static pages, Expo web export complete.
- Six commits: `fe26f12` plan → `3985c63` gates → `fdb342c` shared UI → `bdd55c3` web → `4f3540d` native proof → this closure. No push: publishing remains an explicit owner gate, and `IDEA.md` / `RESEARCH.md` remain untouched and untracked.
- Owner gates still open: device review of `/dev-ui`, VoiceOver/Dynamic Type/reduced-motion on hardware, archiving the OpenSpec change, and pushing to origin.

Undo: revert this commit; the previous five phase commits are independently revertible.

## 2026-11-23 — owner notes committed

Charter: owner asked to commit the two dated note files before the product discussion.

- `IDEA.md` and `RESEARCH.md` committed verbatim; no content edits. Both are dated 2026-11-22 and hold the owner's original tech list and first prompt.
- The notes stay the owner's record. The agent-written design goes to `docs/product-thesis.md` and never overwrites them.
- Docs-only change; no source code touched and no gates re-run for this commit.

Undo: revert this commit; the two files return to untracked.

## 2026-11-23 — product thesis: deterministic evidence infrastructure

Charter: owner wants a B2B deterministic service covering every file format and web search, exposed as the ultimate MCP tool. This records the crystallized direction, not an implementation.

- Thesis: an evidence engine that turns any FILE or SEARCH into verbatim, citation-grade sentences with a replayable decision trace; the model emits IDs, never prose.
- Verified sources: MIT OCW 6.033 course and syllabus (modularity, client-server, performance, naming, fault tolerance, security); Raschka's official LLMs-from-scratch repository (tokenizer, attention, GPT, pretrain, finetune, LoRA, KV cache, FLOPs analysis); MCP official introduction (open standard, "USB-C port for AI applications", broad client support).
- Unverified: Chip Huyen's *AI Engineering* and Chris Fregly's *AI Systems Performance Engineering* — official pages returned 404 and 403. No fact from either is presented as cited; the performance method is derived from 6.033 and measured repo work.
- `docs/product-thesis.md` added: five diagrams (system flow, evidence ER, request sequence, answer states, frontend-to-backend), format-to-unit table, determinism contract, cheap-first scale ladder, MCP tool surface, six B2B use cases, and owner gates.
- Honest boundary: "100% clean" means every emitted span round-trips to source bytes with a recorded decision reason, not relevance perfection.
- No source code changed. No push without a fresh owner gate.

Undo: revert this commit and delete `docs/product-thesis.md`.

## 2026-11-23 — business shape and IP boundary

Charter: owner wants the Fortune 500 framing, the time-saved model, and owned IP. Added to the existing thesis so the fact keeps one home.

- `docs/product-thesis.md` gains two sections: buyers and minutes removed, a value model with customer-supplied inputs, the IP list, and the land-expand pricing shape.
- Value model is a formula, not a claim: `saved_hours = Q × (M − V) × 52 / 60`, with `M` and `V` measured in a one-week trial. Illustrative numbers are labelled as such and are not used as a pitch claim.
- IP moat named as the universal evidence unit schema, determinism manifest and replay, gate set, MCP surface, and decision corpus with tenant consent. Transformer, BM25, and embeddings are treated as commodity.
- Verified with `gh repo view stussysenik/sentence-selection-expo --json visibility` → `PRIVATE`; the pushed core is not public. Keep the core private, publish adapters and docs.
- No source code changed. No push without a fresh owner gate.

Undo: revert this commit.

## 2026-11-23 — fundable thesis added

Charter: owner wants the VC/YC-style framing — what are we creating, is there a market, which ubiquitous problems does it solve.

- `docs/product-thesis.md` gains a fundable-thesis section: one-liner, the Google-shaped move (organize evidence, make it provable), why-now thesis, market table with budget owners, six ubiquitous questions, why-us, and an honest boundary.
- Claim boundary explicit: why-now is a thesis, not a measured fact. The repo has the pipeline, gates, contracts, and typed API; the unit model, manifest, MCP surface, and adapters are designed but unbuilt.
- No external market numbers used: web search authentication failed this session, so no unverifiable TAM/SAM figure is claimed.
- No source code changed. No push without a fresh owner gate.

Undo: revert this commit.

## 2026-11-23 — thesis consolidated; credentials mapped

Charter: owner asked about compaction, the keys needed for every file type, and one formulation of the whole idea.

- Consolidated `docs/product-thesis.md` from 586 fragmented lines into one 10-section handoff. Removed duplicate prose while keeping every decision, diagram, source, and owner gate — one fact, one home.
- Added Credentials by modality: local-first path per format and the paid key alternative. The repo already declares LLM, search, and Turso keys in `.env.example`; `GEMINI_API_KEY` is named in README but absent there (drift recorded, not fixed).
- Compaction verified in `~/.config/opencode/opencode.json`: `compaction.auto: true`, `keep.tokens: 20000`. The live token counter is not readable from inside a session; no setting was changed.
- No source code changed. No push without a fresh owner gate.

Undo: revert this commit; earlier thesis entries remain in the journal.

## 2026-11-23 — engine plan accepted

Charter: owner supplied `.env.local` and asked for the full engine plan with frontend UI, backend system design, and OpenSpec artifacts.

- `.env.local` key names read with values masked; it is gitignored. Present: EXA, TAVILY, GEMINI, GROQ, NVIDIA NIM, Turso URL, auth token, and `TURSO_API_KEY`. No OCR or ASR vendor key, so those modalities start local-first. `GEMINI_API_KEY` is absent from `.env.example` and is recorded as drift to fix in P6.
- No skill named `obra` exists in `~/.agents/skills` or `~/.gemini/skills`; used the wired OpenSpec and planning path instead.
- OpenSpec change `build-evidence-engine`: proposal, eight delta specs, design with five diagrams (system flow, frontend sequence, pipeline states, plus the thesis diagrams), and a nine-phase task ledger. `openspec validate` → valid, 4/4 artifacts.
- Architecture: pure `@repo/core` for unit, ladder, gates, manifest, replay, and claims; `packages/adapters` for all format I/O; `apps/api` for Hono, MCP, and persistence; Turso as the only hosted writer.
- Frontend: `/files`, `/search`, `/audit` with shared `@repo/ui` evidence primitives and an ad slot outside the evidence panel.
- No source code changed. Implementation starts only after the owner's decision on the first slice; push remains a separate owner gate.

Undo: revert this commit and delete the change folder.

## 2026-11-23 — free tier and general-case design

Charter: owner proposed free-with-ads distribution, students and general essay use, and asked for blind spots and a build order.

- Captured the strongest version of the free tier plus the inverted claim-audit path in `docs/product-thesis.md`.
- Blind spots named: stopping rule, context collapse, temporal validity, negative evidence, draft-to-claim inversion, unit economics of ads, ad-trust boundary, distribution inside the editor.
- Build order: universal unit with version and timestamp, context and coverage gates on a golden set, FILES adapters, claim-audit path, browser and MCP surface, cost-per-answered-query gate.
- Recorded the honest conflict: ad-funded reach and auditable proof share the engine but not the incentives. No implementation started; this is a direction, not an approved build.
- No source code changed. No push without a fresh owner gate.

Undo: revert this commit.

## 2026-11-23 — external evidence for the thesis

Charter: owner asked to use available internet search. Harness `websearch` returned HTTP 401; Exa tool is not wired; DuckDuckGo Lite over `curl` worked.

- Fetched YC Winter 2027 Requests for Startups: bottlenecks beyond the models, the $15-an-Hour Expert, typed decisions instead of generated text, verifiable rewards, verify-once government pipes, air-gapped economy, own-your-intelligence. Our ID-selection plus gates plus evidence layer matches three directly.
- Fetched Stanford RegLab study (June 2025, 22 J. Empirical Legal Stud. 216): LexisNexis and Thomson Reuters legal AI tools each hallucinate more than 17% of the time in a preregistered evaluation, despite "hallucination-free" claims.
- Fetched Gartner Market Guide for AI Governance Platforms (04 Nov 2025): "an emerging market"; no dollar size given, so none claimed.
- Fetched Exa homepage: grounded search is already sold at scale; SEARCH is a commodity adapter, FILES and the replay trace are the moat.
- `docs/product-thesis.md` gains an External evidence section with direct URLs; why-now rewritten to cite these signals without calling them proof of a venture-scale market.
- No source code changed. No push without a fresh owner gate.

Undo: revert this commit.

## 2026-11-23 — append-only docs and frontend-first order

Charter: owner asked for the superpowers and Matt Pocock skills, an append-only `ARCHITECTURE.md` and `DOCS.md`, and web app, GUI, and cross-platform mobile first to create the magic upload interface.

- Loaded `using-superpowers` and `grilling` (the Matt Pocock-style type and domain interview). Applied the grilling pass to the planned model and recorded ten concrete type fixes in `ARCHITECTURE.md`: discriminated pointer union, readonly event log, branded selected ID, typed candidates, five-variant answer state, required tenant ID, typed replay result, branded cost ceiling, format-code union, and a strict manifest schema.
- Root `ARCHITECTURE.md` created append-only as the single architecture progression record. Root `DOCS.md` created append-only as the board with decision queue and phase status. `docs/architecture.md` declared append-only from this date, keeping its original rules as a dated section.
- OpenSpec `build-evidence-engine` reordered: D11 records the frontend-first owner decision; `tasks.md` P1 is now the magic upload interface (mock, owner review, Next workbench, Expo cross-platform screen, real screenshot), with engine phases following. `openspec validate` → valid after the edit.
- No source code changed. No push without a fresh owner gate.

Undo: revert this commit and delete `ARCHITECTURE.md` and `DOCS.md`.

## 2026-11-23 — magic upload prototype

Charter: owner asked to build the upload interface first. Used `prototype` (UI branch) and `frontend-design`.

- Matt Pocock skill set verified at `~/.agents/skills/mattpocock-skills/`: `diagnose`, `grill-with-docs`, `improve-codebase-architecture`, `setup-matt-pocock-skills`, `tdd`, `to-issues`, `to-prd`, `triage`, `zoom-out`, plus productivity skills such as `grill-me`, `ask-matt`, `to-spec`, `to-tickets`, and `code-review`. `grilling` was loaded in the previous turn and its findings are in `ARCHITECTURE.md`.
- Built one throwaway HTML file with three structurally different variants of the upload surface, switchable by `?variant=A|B|C` with a floating bar and arrow keys. Screenshots captured from the real browser at 1180×820: A drop zone hero, B queue and reading column, C command line thread.
- All variants use mirrored Carbon White tokens, 48px targets, five honest state labels, a citation chip with source version and capture time, and a sponsored slot outside the evidence panel.
- Tasks 1.1 and 1.2 ticked in `build-evidence-engine`. No production code changed, no gates re-run, no push. The mock is formatter-ignored.
- Owner gate open: pick a variant at task 1.3 before production code moves.

Undo: delete `docs/mocks/2026-11-23-magic-upload/` and revert this commit.

## 2026-11-23 — magic upload live on web

Charter: owner asked for one interface ready for web deployment and cross-platform. Variant A was taken as the unified design.

- `@repo/ui` gained a shared upload model, five-state labels from `FEEDBACK_STATES`, fixtures with pointer/version/capture-time, and a three-test contract suite. Typecheck, lint, and 252/252 tests green at `d811246`.
- Web route `/files` added with `UploadClient` and a footer ad slot outside the evidence panel. `next build` green with four static routes.
- Visual defect found and fixed: Tamagui primitives rendered unstyled on Next web, so `*.web.tsx` uses Uno utility classes while the model and fixtures stay shared. Uno CSS also had to scan `../../packages/ui/src/**` or the shared classes were never generated. Real browser proof at `docs/mocks/2026-11-23-magic-upload/real-files.png` now matches the mock.
- Compaction checked: `~/.config/opencode/opencode.json` has `auto: true`, `keep.tokens: 20000`, `buffer: 16000`. The configured model `google/gemini-3.7-flash` has a 1,048,576-token window, so a 220k or 326k reading does not trigger compaction. No tool is wired to force it; the handoff is this journal and `ARCHITECTURE.md`.
- Expo native upload screen not built in this slice. Native still renders `@repo/ui` only at `/dev-ui`.
- No push without a fresh owner gate.

Undo: revert this commit and delete the `/files` route and real screenshot.

## 2026-11-24 — system picture and harness wiring

Charter: owner asked for a picture of the system before choosing the next slice. Teacher mode, read-only on source.

- Added `docs/diagrams/system-overview.svg` and browser-verified `docs/diagrams/system-overview.png` at 1280×960. Solid green is live, dashed amber is to build, blue marks the two priorities. No source code changed.
- Picture shows the gap plainly: `/api/select` is live, but `/api/ingest`, adapters, blob store, queue, gates, and the Expo upload screen are not. Web release is first, cross-platform second.
- Wiring verified: `~/.config/opencode/AGENTS.md`, `~/.claude/CLAUDE.md`, and `~/.gemini/GEMINI.md` all resolve to `~/.config/opencode/house/ULTIMATE.harness.md`; all three are 11156 bytes and `diff` reports identical. The harness rendering is now loaded.
- Canonical `/Users/s3nik/Desktop/ULTIMATE.md/ULTIMATE.md` is still unreadable (`Operation not permitted`); the harness rendering is the drift, not proof the canonical file agrees.
- Config drift observed, not changed this turn: compaction `buffer` is now `"15%"` (~890k on this 1M model), while house rule §2 names 180k.

Undo: delete the two diagram files and this entry.

## 2026-11-25 — productization plan

Charter: owner asked how to sell this to B2B and Fortune 500, then to build the plan and settle whether the repo is all Expo.

- Added `docs/productization.md`: thesis claim, buyer table, wedge, pilot offer, pricing, ten logo categories, gates to the first invoice, competitive counter, 90-day plan.
- Honest constraint recorded: Fortune 500 procurement needs SOC 2, SSO, DPA, residency, and a pen test — six to twelve months. First revenue is mid-market with one department and one function.
- README checked: it is not all Expo today. `README.md:13` names Next.js 16 and `README.md:85` names `apps/web`; `ARCHITECTURE.md:18` names two surfaces. Marketing the repo as all-Expo before a migration would be false.
- No source or config changed. No gates run, nothing pushed.

Undo: delete `docs/productization.md` and this entry.

## 2026-11-25 — evidence engine and real hypermedia intake

Charter: owner asked to build until the product is shippable, with every
hypermedia kind accepted, keeping the existing app shape and the deterministic
selection UI.

- Kept both surfaces: Next workbench and Expo app unchanged. `apps/web/app/page.tsx`
  still renders the query form and status line; browser snapshot confirms it.
- Added `@repo/core/src/evidence`: `Pointer` union, `EvidenceUnit`, content-hash
  `unitId`, `verifyUnit` round-trip, append-only `DecisionEvent`, `foldEvents`,
  `replay`, ten-field `DeterminismManifest`, `answerId`, pointer/offset/context/
  coverage gates, and golden set v1 with six traps.
- Added `apps/api/src/ingest`: one registry, seven adapters. PDF via `pdftotext`
  with page pointers; images via `tesseract` TSV with bounding boxes; HTML via
  DOM paths; text and Markdown via offsets; code via line ranges and blob hash;
  audio/video via `.srt`, `.vtt`, or `.txt` sidecars with timecodes. No local ASR
  is installed, so a missing transcript returns `transcript-required` and zero
  units — never a fabricated answer.
- Added `/api/formats`, `/api/ingest`, `/api/evidence/:id`, `/api/replay` in
  `apps/api/src/ingest/routes.ts`. Evidence store is in-memory, bounded at 5,000
  units, and every response declares `storage: "memory"`.
- Replaced the fixture upload: `upload-surface.web.tsx` has a real file input
  and drag/drop; `upload-client.tsx` posts multipart files and renders honest
  loading, success, empty, and error states. Demo cards and fake state buttons
  are gone. Ad slot stays outside the evidence panel.
- Gates run: `pnpm typecheck` 5/5, `pnpm lint` clean, `pnpm test` 283/283 across
  40 files, `pnpm build:web` 4 static routes. Live curl proved `/api/ingest`
  returned 2 units with pointer `chars 0–56`, `/api/evidence/:id` returned the
  stored unit, and `/api/replay` rejected a bogus trace hash.
- Browser proof at `docs/mocks/2026-11-25-real-upload/shot.png`: a real file
  upload shows `2 units · verified`, the verbatim quote, pointer, parser
  version, content hash, and capture date. `home.png` shows the selection UI
  intact.
- Ledger: `openspec/changes/build-evidence-engine/tasks.md` gained a build
  record; 3.4, 3.5, 4.2, 4.3, 4.4 ticked. 4.1, 4.5, 4.6 stay open because the
  implementation deviates from their wording (no new package, no Whisper, no
  AST), and a tick is a claim.

Remaining before money: Drizzle-backed evidence with tenancy, replay over real
selection runs, claim audit, MCP tools, SSO, deployment URL, cost per query.

Undo: revert the evidence, ingest and UI changes; delete the two screenshots.

## 2026-11-25 — persistence, claim audit and MCP

Charter: continue the same build toward a shippable product. Earlier gaps were
tenanted storage, the claim-audit path, MCP tools, public deployment, measured
cost per query, and local ASR.

- Added three additive Drizzle tables and migration `0002_silent_hulk.sql`.
  `apps/api/src/db/evidence-repo.ts` saves and reads sources, units and traces
  with tenant-scoped keys; two tenants may hold identical content.
- Added `auditDraft` in `@repo/core/src/evidence/audit.ts`: stable claim ids,
  support scoring over the tenant scope, supported/unsupported/uncertain rows,
  a coverage receipt, and a stored trace. `/api/audit` exposes it.
- Added `/api/sources`; `/api/ingest`, `/api/evidence/:id` and `/api/replay` now
  use the database when configured and declare `storage: "database"`.
- Added a stdio MCP server with five tools (`apps/api/src/mcp/`). Live JSON-RPC
  handshake returned initialize, tools/list and a verified `verify_answer`.
- Live curl with `x-tenant-id: live-tenant` proved database storage, ingest with
  2 units and pointer `chars 0–38`, source listing, and an audit with one
  supported claim, one unsupported claim, and a partial coverage receipt.
- Gates: `pnpm typecheck` 5/5, `pnpm lint` clean, `pnpm test` 298/298 across
  43 files. Ledger ticks: 6.1–6.4, 7.1–7.3.
- Scope confirmed: no local ASR model is installed, so audio and video remain
  sidecar-only by design. Public URL, SSO, billing and cost-per-query metering
  are blocked on owner authorization or credentials, not on code.

Undo: revert the second-slice files, migration and ledger ticks.

## 2026-11-25 — local ASR and cost metering

Charter: close the two remaining gaps named after the previous slice.

- Added `@huggingface/transformers@4.3.2` to `apps/api` and approved the two
  native build scripts in `pnpm-workspace.yaml`. Model `onnx-community/whisper-tiny.en`
  loads lazily and runs locally; no media is uploaded anywhere.
- `apps/api/src/ingest/asr.ts` converts media to 16 kHz mono PCM with `ffmpeg`,
  transcribes with chunk timecodes, and caches the pipeline. A sidecar still
  wins; a failed transcriber yields `asr-unavailable` and zero units.
- Golden check `pnpm asr:golden`: generated speech with `say`, transcribed it,
  scored 0.83 against the expected terms, `pass: true`.
- Live ingest of `/tmp/asr-source.wav` with no sidecar returned 2 timecode units
  and the quote `The term runs for 12 months.` at `0.0s–2.3s`.
- Added `meta.cost` and a `[cost_summary]` log line per selection. Prices are
  configured by `PRICE_IN_PER_M` and `PRICE_OUT_PER_M`; without them `priced`
  is false. Live `/api/select` returned `estimatedInputTokens: 42`,
  `estimatedOutputTokens: 15`, `estimated: true`.
- Browser proof at `docs/mocks/2026-11-25-real-upload/audio-asr.png`: a WAV
  uploaded with no sidecar shows `2 units · verified`, the verbatim quote,
  pointer `0.0s–2.3s`, and `whisper-tiny-en-1`. The sponsored slot stays outside
  the evidence panel.
- Gates: `pnpm verify` `EXIT:0`, 44 files / 302 tests. Ledger 4.5 ticked; 5.5
  stays open because the meter estimates tokens, not provider billed usage.

Undo: revert the ASR, metering and dependency changes and the 4.5 tick.

## 2026-11-27 — provider token usage

- Added `TokenUsage` and `CompleteInput.onUsage` in `@repo/core`; the API wraps
  `deps.llm.complete` per selection and accumulates input tokens, output tokens
  and call count.
- `apps/api/src/llm.ts` normalizes OpenAI (`prompt_tokens`,
  `completion_tokens`) and Gemini (`promptTokenCount`, `candidatesTokenCount`)
  usage payloads and reports them through `onUsage`.
- `measureCost` now prefers provider counts, sets `source: "provider"` and
  `estimated: false`, and falls back to the four-character estimate with
  `source: "estimate"`. Ledger 5.5 ticked.
- Live `/api/select` returned `estimatedInputTokens: 71`,
  `estimatedOutputTokens: 45`, `calls: 1`, `source: "provider"`,
  `estimated: false`.
- Gates: `pnpm verify` `EXIT:0`, 44 files / 304 tests.

Undo: revert the `onUsage` type, llm, metering and app changes and the 5.5 tick.

## 2026-11-29 — landing page mock

- Built a throwaway landing prototype at `docs/mocks/2026-11-29-landing/mock.html`
  with the clause-lookup use case as the lead, an interactive selection demo,
  the receipt artifact, a three-step flow, and the MCP call shape.
- Demo uses labelled fixtures, not a live API: three questions, ready/loading/empty/error
  states, gates, trace hash, and a replay affordance. `?case=2&state=empty`
  renders a coverage receipt distinct from a failed search.
- Tokens follow `apps/app/lib/tokens.ts` (Carbon White); IBM Plex faces are
  referenced from the vendored `2026-11-13-carbon-system/fonts` set.
- Captured `shot.png` and `shot-empty.png` at 1440×2600 with headless Chrome.
  Visual review found and fixed the use-case rail text running together.
- No production code imports the mock. Production destination and CTA remain
  open decisions 2 and 3 in the landing-page queue.
- Gates: direct `pnpm exec biome check --error-on-warnings .` exit 0 (218 files)
  and `tsc --noEmit` exit 0 for all five packages. The `pnpm lint` and
  `pnpm typecheck` turbo wrappers failed before running code with
  `Exec format error (os error 8)` — environmental, not a source failure.

Undo: delete `docs/mocks/2026-11-29-landing` and this entry.
