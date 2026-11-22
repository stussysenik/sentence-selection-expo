## ADDED Requirements

### Requirement: Carbon tokens have one source of truth
`apps/app/lib/tokens.ts` SHALL remain the authoritative Carbon token set. `@repo/ui` MUST expose a generated mirror of those tokens and MUST NOT hand-edit mirrored values. A drift test SHALL fail when the mirror and the source disagree.

#### Scenario: Tokens agree
- **WHEN** the mirror is generated from the current source
- **THEN** the token contract test passes and every role name resolves to the same value on both sides

#### Scenario: Source token changes without regeneration
- **WHEN** a value in `apps/app/lib/tokens.ts` changes while the mirror is stale
- **THEN** the token contract test fails and names the exact role, source value, and mirrored value

### Requirement: Universal provider and primitives
`@repo/ui` SHALL export a `UIProvider` that wraps Tamagui's provider and a small set of universal primitives. The same import path and token names MUST resolve on Next.js web and Expo native.

#### Scenario: Web render
- **WHEN** `apps/web` renders a shared primitive under `UIProvider`
- **THEN** the primitive resolves the mirrored token values with no platform-specific import in the consuming file

#### Scenario: Native render
- **WHEN** the Expo dev route renders the same shared primitive under `UIProvider`
- **THEN** the same token names resolve and the route bundles for iOS and Android

### Requirement: No competing style authority in shared code
Base files in `@repo/ui` MUST NOT import Uno CSS or web-only CSS. Only `*.web.tsx` overrides MAY use web-only styling, and only for layout that has no native equivalent.

#### Scenario: Style boundary audit
- **WHEN** the style-boundary test scans `packages/ui/src/**/*.tsx` excluding `*.web.tsx`
- **THEN** no file imports `unocss`, `@unocss/*`, or a `.css` asset
