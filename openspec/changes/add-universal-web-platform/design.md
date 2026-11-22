## Context

The repo is a pnpm 12 / Turborepo 2 workspace with three apps: `@repo/app` (Expo 58 + expo-router, React 19.3, RN 0.88), `@repo/api` (Hono 4 on Bun), and a Python FastAPI engine with no JS manifest. `@repo/core` holds the zod contracts shared by API and app. Storage is Drizzle + libSQL/Turso and lives entirely in the API. Web today is `expo start --web` inside `@repo/app`, so the web and native surfaces share a router but not a deployment target. Carbon White tokens live in `apps/app/lib/tokens.ts` and are already guarded by a drift test there.

Constraints carried forward from the repo's own history: a JSX-rewriting Babel plugin once stripped props from shared icons (2026-11-14 incident), so no new prop-rewriting plugin enters the Expo pipeline; Bun is the API runtime only, pnpm owns installs and gates; Biome replaces ESLint/Prettier; `docs/journal.md` is append-only; `.maestro/` and `TODO.md` are owner-kept.

```mermaid
flowchart TD
    CORE["@repo/core — zod contracts"] --> UI["@repo/ui — Tamagui tokens, provider, foundation"]
    CORE --> API["@repo/api — Hono + Drizzle + Turso"]
    CORE --> WEB["@repo/web — Next.js + Uno CSS"]
    UI --> APP["@repo/app — Expo native + existing Expo web"]
    UI --> WEB
    API -->|"typed HTTP /api/*"| WEB
    API -->|"typed HTTP /api/*"| APP
    ENGINE["apps/engine — Python sidecar"] --> API
```

## Goals / Non-Goals

**Goals:**
- One dependency direction: apps consume packages; packages never consume apps.
- One token source of truth with a mechanical drift guard.
- A dedicated Next.js web app that consumes the same shared UI contract as Expo.
- A documented IxDF interaction foundation whose rules are enforceable by tests.
- Reproducible verification: offline tests, contract tests, two build gates, one `pnpm verify`, CI coverage.

**Non-Goals:**
- Porting the existing Carbon screens to Tamagui; existing app screens stay untouched.
- Changing `@repo/core`, `@repo/api`, `@repo/engine`, or the Turso schema.
- Dropping Expo web; it stays as a second, unchanged web target.
- New Babel/Metro plugins in `apps/app`, and any compiler that rewrites JSX props.
- Live-provider or device-only verification as a merge gate; those remain owner gates.

## Decisions

**D1 — Layout and dependency direction.** `apps/web` and `packages/ui` join the existing globs in `pnpm-workspace.yaml`, so no workspace config change is needed. `@repo/ui` depends on `@repo/core` only for types where needed; `@repo/web` depends on both. A workspace contract test parses every manifest and fails on app-to-app edges. Alternative rejected: a single `packages/app` holding all shared code (the Tamagui starter shape) — it would collide with the existing `@repo/app` name and blur the existing `@repo/core` contract boundary.

**D2 — Token mirror, not a token migration.** `apps/app/lib/tokens.ts` stays authoritative. A Bun dev script (`scripts/generate-ui-tokens.ts`) imports it and writes `packages/ui/src/tokens/generated.ts`; a vitest contract test imports both and compares them structurally, failing with role/value detail. Bun is used only because it imports TS directly, matching its existing role as the repo's TS runtime. Alternative rejected: hand-copying tokens (drift by construction) or moving tokens into `@repo/ui` (would force edits to every Carbon file and app import).

**D3 — Tamagui runtime first, compiler later.** `packages/ui` exports `createTamagui` config built from the mirrored Carbon palette/space/motion plus a `UIProvider`. The web app adds `transpilePackages` for `@repo/ui`, `tamagui`, and `@tamagui/*`; Expo consumes the same package with no Babel or Metro plugin. This deliberately avoids the failure mode in the 2026-11-14 incident, where a plugin rewrote JSX props. Optimising compilation is a separate, opt-in phase behind a build flag once runtime rendering is green.

**D4 — Uno CSS is web-only layout.** `apps/web` owns `uno.config.ts` and a PostCSS integration; generated `uno.css` and Tamagui `outputCSS` are committed but excluded from Biome. Tamagui owns universal component styling; Uno owns page grid and spacing. A contract test fails when `unocss`, `@unocss/*`, or a `.css` import appears in `packages/ui/src` base files or `apps/app`. Alternative rejected: Uno in Expo web — it would create a third styling authority and require react-native-web CSS plumbing for no product gain.

**D5 — Web talks HTTP, never the database.** `apps/web/lib/api.ts` wraps `fetch` against the existing Hono base URL, validates responses with the zod schemas exported by `@repo/core`, and maps transport/validation/empty outcomes into distinct view states. No Drizzle or libSQL dependency enters `apps/web`. Alternative rejected: direct Turso access from Next.js server components — two writers for one schema and duplicated retry policy.

**D6 — IxDF as code plus prose.** `packages/ui/src/foundation/interaction.ts` exports `INTERACTION_DIMENSIONS`, `UNIVERSAL_DESIGN`, `FEEDBACK_STATES`, and `TARGET_MIN` with a short rule per entry. `docs/interaction-foundation.md` maps each entry to the IxDF source definition. The new web surface derives its control target size and state announcements from those constants, and pure tests assert completeness. This turns a design reference into something a regression test can fail.

**D7 — Verification shape.** Root `pnpm verify` runs (in order) `typecheck`, `lint`, `test`, `build:web`, `export:web:check`. Vitest's include list grows to cover `packages/ui/**` and `apps/web/**`. All new tests are offline and pure. CI gains one `web` job that installs with pnpm, runs the same gates, and keeps the existing `verify` and `engine` jobs. Each phase commits only after its gates print green, and appends a dated journal entry with the exact commands.

**D8 — Visual proof without a new owner gate.** The new web page is a faithful composition of existing Carbon roles, not a new visual language. A throwaway HTML mock plus a real-browser screenshot is captured under `docs/mocks/2026-11-22-universal-web/` before the page is finalised and is included in the change record. The owner's standing "work till done" authorisation carries implementation past that capture; the screenshot remains the artifact for review.

## Risks / Trade-offs

- **Tamagui peer compatibility with RN 0.88 / React 19.3** → pin the versions resolved at implementation time; install with pnpm; verify `pnpm typecheck`, `next build`, and `expo export` before committing each phase; fall back to runtime-only Tamagui if a compiler plugin is required.
- **Uno CSS and Tamagui both emit CSS** → disjoint responsibilities, generated files gitignored from Biome, import order fixed in the web layout, and a boundary test.
- **Token drift** → generator plus structural contract test; the drift test names the exact role and both values.
- **pnpm peer warnings** → record them as advisories in the journal; never silence with `any` or `--force`.
- **Expo export regression** → run the export gate after adding `@repo/ui` and after any package config change; compare against the pre-change baseline.
- **Disk pressure (31 GiB free at planning)** → no new lockfiles, no duplicate React copies; check disk before installs and stop if free space drops below 10 GiB.
- **Next.js build-time network** → no remote fonts or image loaders; all assets local.

## Migration Plan

Phases, each with gates and one commit:

- **P0 Plan:** OpenSpec proposal, specs, design, tasks; `openspec validate`; commit.
- **P1 Foundation:** root scripts, tsconfig paths, turbo tasks, Biome/vitest include, CI job; gates green; commit.
- **P2 Shared UI:** `packages/ui` package, token generator + mirror + drift test, provider, IxDF foundation + docs; gates green; commit.
- **P3 Web surface:** `apps/web`, Uno CSS, typed API client, home/ask/answer states with honest loading/empty/error; mock + screenshot; gates plus `next build`; commit.
- **P4 Cross-platform proof:** `@repo/ui` dependency and one dev route in `apps/app`; gates plus `expo export` for ios and web; commit.
- **P5 Close:** README, architecture doc, journal entries, task ticks, `openspec validate`, `pnpm verify`; commit. Archive is a separate owner gate.

Rollback is per phase: revert that phase's commit. No data migration, no schema change, no generated native project.

## Open Questions

- Tamagui and Uno CSS exact versions resolve at install time; compatibility is proven by the gates, not assumed here.
- Whether to enable the Tamagui optimising compiler on web later; explicitly deferred until runtime rendering is green.
- Whether the Expo dev route should be removed before a release build; owner decision, kept isolated either way.
- Exact Hono base URL for the web client; `NEXT_PUBLIC_API_URL` with a local default, no hard-coded LAN address.
