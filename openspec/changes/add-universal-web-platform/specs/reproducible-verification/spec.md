## ADDED Requirements

### Requirement: Deterministic test suites
All tests added by this change SHALL be offline and deterministic: no live HTTP, no live LLM, no live database, no wall-clock assertions, and no shared mutable state between cases. Fixtures and injected clients MUST stand in for external systems.

#### Scenario: Offline test run
- **WHEN** the full test suite runs with network access disabled
- **THEN** every test passes with the same result as a connected run

#### Scenario: Repeated runs agree
- **WHEN** the suite runs twice in succession on the same revision
- **THEN** both runs report the identical test count and pass/fail set

### Requirement: Contract tests guard the seams
The suite SHALL include contract tests for the token mirror, the workspace manifest rules, the style boundary, and the web API client schema. Each contract test MUST fail on its specific violation rather than on an unrelated build error.

#### Scenario: Focused failure
- **WHEN** a mirrored token is edited to a wrong value
- **THEN** the token mirror test fails and the other contract tests still pass

### Requirement: Continuous integration covers new surfaces
CI SHALL run typecheck, lint, the full test suite, the Next.js production build, and the Expo web export on every push and pull request. A failure in any job MUST mark the run failed.

#### Scenario: New web app job
- **WHEN** a pull request adds a type error only in `apps/web`
- **THEN** the CI typecheck or web build job fails and the run is marked failed

#### Scenario: Existing engine job survives
- **WHEN** CI runs on a clean revision
- **THEN** the existing `engine` job still runs the Python bank and passes

### Requirement: Documented verification record
Every implementation phase SHALL append a dated entry to `docs/journal.md` naming the commands run and their observed results before the phase is called complete.

#### Scenario: Phase closure
- **WHEN** a phase is marked complete in `tasks.md`
- **THEN** a matching journal entry exists with the gate commands and their results
