## ADDED Requirements

### Requirement: Expo consumes the shared package
`apps/app` SHALL depend on `@repo/ui` and include one development-only route that renders the shared primitives. No existing screen, navigation entry, or token file SHALL change as part of this integration.

#### Scenario: Native route bundles
- **WHEN** `pnpm --filter @repo/app export:ios` runs
- **THEN** the dev route compiles with `@repo/ui` imports and the pre-existing screens are byte-identical to the previous revision

#### Scenario: Route is isolated
- **WHEN** the structure test inspects the Expo app router folder
- **THEN** the dev route is a single new file with no import from any existing screen module

### Requirement: Platform overrides follow one rule
A universal component SHALL live in `*.tsx`. Platform differences SHALL live in `*.web.tsx` or `*.native.tsx` beside it, and a platform override MUST NOT exist without its universal base.

#### Scenario: Override without base is rejected
- **WHEN** a `.web.tsx` or `.native.tsx` file has no matching `.tsx` base
- **THEN** the structure test fails with the orphan path

#### Scenario: Both platforms resolve an import
- **WHEN** `apps/web` and `apps/app` import the same `@repo/ui` entry
- **THEN** each bundler resolves the correct platform file without a consumer-side alias

### Requirement: Native toolchain remains stable
Adding the shared package MUST NOT introduce a Babel or Metro plugin that rewrites JSX props in `apps/app`.

#### Scenario: Babel prop regression guard
- **WHEN** the existing `babel-props.test.ts` guard compiles the app's masthead
- **THEN** component props such as `color` and `size` arrive intact on the compiled element
