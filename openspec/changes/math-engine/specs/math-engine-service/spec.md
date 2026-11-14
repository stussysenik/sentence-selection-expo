## ADDED Requirements

### Requirement: The engine is a private, authenticated sidecar
The engine SHALL run only as a private service reachable from `apps/api` under a shared bearer (`ENGINE_TOKEN`), honoring `POST /api/engine` and `GET /health`; responses SHALL carry the engine version and pinned CODATA/SymPy versions; the API client SHALL time out at 10s and circuit-break after 3 consecutive failures for 30s.

#### Scenario: Successful engine call
- **WHEN** apps/api posts a well-formed `verify` request
- **THEN** the engine resolves within budget with `{ ok: true, statuses[], versions }`
- **AND** logs carry request id and wall time, never payload math beyond 4000 chars

#### Scenario: Engine unreachable degrades, never errors
- **WHEN** the engine connection refuses or the breaker is open
- **THEN** the API returns unannotated answers with a degraded note in `meta.degraded`
- **AND** the HTTP response to the client is still 200 with the same body shape otherwise

### Requirement: All engine evaluation passes an AST whitelist
Every expression routed for evaluation SHALL be parsed to an AST before evaluation; imports, dunder names, and attribute access outside the documented whitelist map SHALL be rejected with `unsafe_expression` and never executed; evaluation SHALL run under rlimits (2s CPU, 256MB), a read-only filesystem, and no network egress.

#### Scenario: Import is refused
- **WHEN** a payload contains `__import__('os')` or `import os`
- **THEN** the engine responds `{ ok: false, error: 'unsafe_expression' }`
- **AND** nothing evaluates (proved by absence of side effects and absence of result fields)

#### Scenario: Timeout terminates eval
- **WHEN** an allowed-expression check exceeds 2s CPU
- **THEN** the engine returns a timeout error for that claim
- **AND** the API marks the corresponding step `unchecked`

### Requirement: Determinism is enforced by a known-answer bank
The bank (`apps/engine/tests/known_answers.json`) SHALL pass in CI on every change and on every dependency-bump; engine output for identical inputs SHALL be byte-identical; nondeterministic sources (unseeded randomness, wall-clock, network) SHALL NOT exist in engine code paths.

#### Scenario: Dependency bump breaks the bank
- **WHEN** a SymPy bump changes a canonical form
- **THEN** CI fails on the bank before merge
- **AND** the bump PR carries either a bank update with owner review or a revert
