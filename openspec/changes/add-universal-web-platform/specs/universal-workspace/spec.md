## ADDED Requirements

### Requirement: One dependency direction
Every workspace package SHALL be named under the `@repo/*` scope. Applications in `apps/` MUST depend on libraries in `packages/` but MUST NOT depend on another application. Libraries MUST NOT depend on applications.

#### Scenario: Workspace manifest audit
- **WHEN** the workspace contract test reads every `apps/*/package.json` and `packages/*/package.json`
- **THEN** all names start with `@repo/` and no application lists another application as a dependency

#### Scenario: Adding a cross-app dependency is rejected
- **WHEN** an application manifest adds a dependency on a package under `apps/`
- **THEN** the workspace contract test fails with the offending manifest path and dependency name

### Requirement: One verification entry point
The root SHALL expose `pnpm verify` as the single command that runs typecheck, lint, tests, and the web and native build checks in a deterministic order.

#### Scenario: All gates pass
- **WHEN** every gate passes
- **THEN** `pnpm verify` exits 0 and prints one labelled result per gate

#### Scenario: A gate fails
- **WHEN** any gate exits non-zero
- **THEN** `pnpm verify` stops at that gate, exits non-zero, and names the failing gate

### Requirement: Opinionated source layout
Each library SHALL expose exactly one public entry point (`src/index.ts`), organise internals by feature, and colocate `*.test.ts`/`*.test.tsx` files with the code they cover. Applications SHALL keep platform-specific overrides in `*.web.tsx` / `*.native.tsx` files beside a universal `*.tsx` base.

#### Scenario: Library boundary audit
- **WHEN** the structure test scans `packages/*/src`
- **THEN** each package has one `src/index.ts` and every file outside it lives under a named feature or foundation folder

#### Scenario: Platform override naming audit
- **WHEN** the structure test finds a file with a `.web.` or `.native.` infix
- **THEN** a matching universal base file exists in the same folder
