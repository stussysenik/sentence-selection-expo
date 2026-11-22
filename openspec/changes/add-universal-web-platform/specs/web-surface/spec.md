## ADDED Requirements

### Requirement: Dedicated Next.js web application
The repository SHALL contain `apps/web`, a Next.js App Router application that is independently buildable and is the primary web surface. The existing Expo web export in `apps/app` MUST remain available and unchanged.

#### Scenario: Web build
- **WHEN** `pnpm --filter @repo/web build` runs
- **THEN** Next.js produces a production build with no type errors and no external network calls

#### Scenario: Expo web regression
- **WHEN** `pnpm --filter @repo/app export:web` runs after the web app is added
- **THEN** the Expo web export succeeds with the same entry point as before the change

### Requirement: Uno CSS owns web layout only
`apps/web` SHALL configure Uno CSS for page and layout utilities. Tamagui SHALL own component styling. A contract test MUST fail if Uno CSS is imported from `packages/ui` or `apps/app`.

#### Scenario: Web page uses Uno utilities
- **WHEN** the web home page is rendered
- **THEN** its page-level layout uses Uno utility classes and its shared controls use `@repo/ui` components

#### Scenario: Boundary violation
- **WHEN** a source file in `packages/ui/src` or `apps/app` imports `unocss` or `@unocss/*`
- **THEN** the style-boundary test fails with that file path

### Requirement: Typed API client with honest states
The web application SHALL call the existing Hono API through a typed client that validates responses with `@repo/core` schemas. Transport failure, malformed responses, empty results, and success MUST produce distinct rendered states; no failure state SHALL render a fabricated answer.

#### Scenario: Successful response
- **WHEN** `/api/select` returns a payload that parses against the core response schema
- **THEN** the web surface renders the selection with its citations

#### Scenario: Transport failure
- **WHEN** the API is unreachable
- **THEN** the web surface renders an error state with a retry control and does not render a selection

#### Scenario: Malformed response
- **WHEN** the API returns a payload that fails schema validation
- **THEN** the client raises a typed validation error and the web surface renders the error state

#### Scenario: Empty result
- **WHEN** the API returns a valid response with zero selections
- **THEN** the web surface renders an explicit empty state rather than a blank panel
