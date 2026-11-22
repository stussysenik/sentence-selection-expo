## Why

The repository has a proven cross-platform core (Expo app, Hono API, Drizzle/Turso storage, Turborepo) but no first-class web application and no shared UI layer: the web surface lives inside Expo's `react-native-web` export, and the Carbon design system is trapped in `apps/app/lib/tokens.ts`. Adding a Next.js web app, a Tamagui shared package, and Uno CSS as parallel systems would create three styling authorities and three copies of the same tokens. This change establishes one opinionated, testable structure so web and native consume one foundation instead of drifting apart.

## What Changes

- Add `apps/web`, a Next.js App Router application, as the dedicated web surface; keep `apps/app` and its Expo web export intact.
- Add `packages/ui`, a Tamagui-based shared package holding the provider, tokens mirrored from the Carbon source of truth, the IxDF interaction foundation, and universal primitives.
- Add Uno CSS to `apps/web` only, with a documented boundary: Uno owns web page/layout utilities, Tamagui owns universal component styling.
- Mirror Carbon tokens into Tamagui config with a generated module and a drift test that fails when the two disagree; `apps/app/lib/tokens.ts` stays the source of truth.
- Keep `@repo/api` (Hono), Drizzle, and Turso untouched; `apps/web` talks to the existing HTTP API using schemas from `@repo/core`.
- Add a dev-only route in `apps/app` that renders `@repo/ui` primitives on native, proving the shared package is cross-platform without changing existing screens.
- Introduce an IxDF-grounded interaction foundation (five dimensions, seven universal-design principles) as code constants plus a readable reference, with feedback, target, and motion rules the new surface must satisfy.
- Add reproducible gates: per-package tests, token/API contract tests, `next build`, `expo export` regression, and a single `pnpm verify` command wired into CI.

## Capabilities

### New Capabilities

- `universal-workspace`: opinionated monorepo layout, dependency direction, path aliases, Turborepo tasks, and root verification commands.
- `shared-ui-foundation`: Tamagui config/provider, Carbon token mirror with drift guard, and universal component conventions in `packages/ui`.
- `interaction-foundation`: IxDF five-dimension and universal-design rules expressed as testable constants and a documented reference.
- `web-surface`: Next.js application, Uno CSS boundary, typed Hono API client, and honest loading/empty/error states.
- `cross-platform-proof`: Expo consumption of the shared package through an isolated dev route and platform-specific file rules.
- `reproducible-verification`: deterministic test, typecheck, lint, and build gates plus CI coverage for the new surfaces.

### Modified Capabilities

None. Existing `selection-pipeline`, `client-runtime`, and `link-in-query` behavior is unchanged.

## Impact

- New: `apps/web/**`, `packages/ui/**`, `docs/architecture.md`, `docs/interaction-foundation.md`.
- Edited: root `package.json`, `pnpm-workspace.yaml` (no change needed — globs already cover both), `tsconfig.base.json`, `turbo.json`, `biome.json`, `vitest.config.ts`, `.github/workflows/ci.yml`, `README.md`, `docs/journal.md`.
- Minimal edits in `apps/app`: add `@repo/ui` dependency and one dev route; no existing screen or token changes.
- New dependencies: `next`, `react`/`react-dom` (already 19.3.0), `tamagui`, `@tamagui/config`, `@tamagui/core`, `@unocss/postcss` or `unocss`, `@unocss/reset`. All installed with pnpm; no Bun or lockfile changes.
- No changes to `@repo/api`, `@repo/core`, or `apps/engine` contracts.
