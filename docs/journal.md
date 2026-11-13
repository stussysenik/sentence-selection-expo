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
