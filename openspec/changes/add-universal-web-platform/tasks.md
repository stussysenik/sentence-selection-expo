## 0. Plan (P0)

- [x] 0.1 Draft proposal with six new capabilities and no modified capabilities
- [x] 0.2 Draft six delta specs with SHALL requirements and WHEN/THEN scenarios
- [x] 0.3 Draft design with dependency diagram, decisions, risks, and phase plan
- [x] 0.4 Write this task ledger and validate the change with `openspec validate`

## 1. Workspace foundation (P1)

- [ ] 1.1 Add `@repo/ui` and `@repo/web` to the pnpm workspace by manifest creation (globs already cover them)
- [x] 1.2 Add root scripts: `dev:web`, `build:web`, `export:web:check`, `tokens:generate`, `verify`
- [x] 1.3 Add `@repo/ui/*` and `@repo/core/*` path aliases to `tsconfig.base.json`
- [x] 1.4 Add `build` and `test` tasks to `turbo.json` with config outputs
- [x] 1.5 Extend `vitest.config.ts` to include `packages/ui/**` and `apps/web/**` tests
- [x] 1.6 Add the workspace contract test (namespaced names, no app-to-app edges)
- [x] 1.7 Add a `web` CI job; keep `verify` and `engine` jobs unchanged
- [x] 1.8 Run typecheck, lint, and test; append the P1 journal entry; commit

## 2. Shared UI foundation (P2)

- [x] 2.1 Create `packages/ui` manifest with pinned Tamagui dependencies and public exports (no `@repo/core` import is needed yet)
- [x] 2.2 Write `scripts/generate-ui-tokens.ts` that imports the Carbon source and emits `packages/ui/src/tokens/generated.ts`
- [x] 2.3 Build `packages/ui/src/tokens/tamagui.config.ts` from mirrored roles, space, type, and motion
- [x] 2.4 Add the token drift contract test with exact role/value failure detail
- [x] 2.5 Add `UIProvider` and one universal primitive with a barrel export
- [x] 2.6 Add `INTERACTION_DIMENSIONS`, `UNIVERSAL_DESIGN`, `FEEDBACK_STATES`, and `TARGET_MIN` with completeness tests
- [x] 2.7 Write `docs/interaction-foundation.md` mapping every constant to its IxDF source
- [x] 2.8 Add the style-boundary contract test for Uno/CSS imports in shared and app code
- [x] 2.9 Run all gates; append the P2 journal entry; commit

## 3. Next.js web surface (P3)

- [x] 3.1 Create `apps/web` with App Router, strict TypeScript, and `@repo/ui`/`@repo/core` dependencies
- [x] 3.2 Configure Next.js `transpilePackages` for Tamagui and workspace packages; no build-time network
- [x] 3.3 Add Uno CSS config and a committed pre-generated stylesheet with a `css:check` regeneration gate (PostCSS plugin dropped — incompatible with Turbopack config loading)
- [x] 3.4 Add `UIProvider` through an app-local client wrapper; Tamagui runtime styles, no generated CSS file
- [x] 3.5 Add the typed API client using `@repo/core` response schemas and injected fetch
- [x] 3.6 Add offline client contract tests for success, transport failure, malformed payload, and empty result
- [x] 3.7 Build the home page and ask/answer states from `@repo/ui` primitives and Uno layout
- [x] 3.8 Wire feedback states, 48px targets, and reduced motion from the foundation constants
- [x] 3.9 Capture the throwaway mock and real-browser screenshot under `docs/mocks/2026-11-22-universal-web/`
- [x] 3.10 Run typecheck, lint, tests, and `next build`; append the P3 journal entry; commit

## 4. Cross-platform proof (P4)

- [ ] 4.1 Add `@repo/ui` as a dependency of `@repo/app`
- [ ] 4.2 Add one isolated dev route in the Expo app router that renders shared primitives
- [ ] 4.3 Add the structure test for platform overrides and the isolated route
- [ ] 4.4 Re-run the existing Babel prop regression guard unchanged
- [ ] 4.5 Run `expo export --platform ios`, `--platform android`, and `--platform web`; append the P4 journal entry; commit

## 5. Close the change (P5)

- [ ] 5.1 Update `README.md` with the new structure, commands, and dependency rules
- [ ] 5.2 Write `docs/architecture.md` as the opinionated structure reference
- [ ] 5.3 Verify every spec scenario has a named test, gate, or documented owner check
- [ ] 5.4 Run `openspec validate add-universal-web-platform`
- [ ] 5.5 Run `pnpm verify` end to end and record the output in `docs/journal.md`
- [ ] 5.6 Tick every completed task and commit; archiving stays a separate owner gate
