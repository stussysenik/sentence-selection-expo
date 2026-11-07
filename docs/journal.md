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
