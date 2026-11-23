# Architecture (structure reference)

Role: append-only structure reference — the opinionated rules for this monorepo. From 2026-11-23 this file is append-only by owner direction: add a dated section rather than rewriting an earlier one. The product and system record lives in root `ARCHITECTURE.md`; the decision board in root `DOCS.md`; the execution record in `docs/journal.md`.

## 2026-11-22 — original structure rules (superseded in place by append-only policy only)

The OpenSpec change `add-universal-web-platform` holds the platform decisions; this file is where a maintainer checks the shape of a new file before writing it.

## Layout

```
apps/api     Hono API on Bun — the only writer of Drizzle/Turso
apps/app     Expo native + the original Expo web surface
apps/engine  Python sidecar — no JS manifest, own uv.lock
apps/web     Next.js web surface — the primary web target
packages/core  zod contracts and pure pipeline logic
packages/ui    Tamagui tokens, provider, IxDF foundation, primitives
```

## Rules

1. **One dependency direction.** Apps depend on packages; packages never depend on apps; apps never depend on apps. Enforced by `scripts/workspace-contract.test.ts`.
2. **One public entry per package.** `src/index.ts` is the barrel. Internal code lives in named folders (`components/`, `foundation/`, `tokens/`). Enforced by `scripts/structure-contract.test.ts`.
3. **One token source.** `apps/app/lib/tokens.ts` owns Carbon White values. `packages/ui/src/tokens/generated.ts` is produced by `pnpm tokens:generate` and guarded by a drift test. Never hand-edit generated files.
4. **One styling boundary.** Tamagui owns universal component styling in `@repo/ui`. Uno CSS owns page layout in `apps/web` only. Generated CSS (`uno.generated.css`) is committed and guarded by `pnpm css:check`. No Uno or CSS import in shared base files or the Expo app — `packages/ui/src/style-boundary.test.ts` fails on it.
5. **Platform overrides are explicit.** Universal code is `*.tsx`; a difference lives in `*.web.tsx` or `*.native.tsx` next to it. An override without a base is a defect.
6. **No prop-rewriting Babel/Metro plugins in the Expo app.** A 2026-11-14 plugin silently stripped `color`/`size` from icon props; `apps/app/lib/babel-props.test.ts` is the permanent guard.
7. **The web client never opens the database.** `apps/web/lib/api.ts` calls the Hono API over HTTP and validates with `@repo/core` schemas. Transport, validation, empty, and success states are distinct.
8. **Tests are offline and deterministic.** No live HTTP, LLM, database, or wall clock. Inject clients and use fixtures.
9. **Server components do not evaluate Tamagui.** Import the provider through the app-local `'use client'` wrapper (`apps/web/components/ui-provider.tsx`), never the shared barrel from a server file.
10. **Generated output is ignored by the formatter.** `.next`, `next-env.d.ts`, `uno.generated.css`, and token payloads are excluded from Biome and gitignored where appropriate.

## Verification

`pnpm verify` runs, in order: typecheck, lint, test, `css:check`, `build:web`, `export:web:check`. CI splits the same gates across `verify` (Node) and `web` jobs, and keeps the Python `engine` job. Each code commit in the change closes with a dated entry in `docs/journal.md`.

Owner gates that automation cannot claim: device visual review of the Expo `dev-ui` route, VoiceOver/Dynamic Type/reduced-motion on hardware, and archiving the OpenSpec change.
