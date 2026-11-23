## ADDED Requirements

### Requirement: Golden set with hallucination traps
The repository SHALL hold a golden set of offline cases including negation, context collapse, superseded versions, empty scope, and malformed model output. A measured hallucination rate SHALL be produced from it and recorded in the journal.

#### Scenario: Deterministic golden run
- **WHEN** the golden set runs twice on the same revision
- **THEN** both runs report the same case count and pass/fail set

### Requirement: Cost-per-answered-query gate
The engine SHALL record tokens and paid calls per answered query. A free-tier escalation that pushes cost above the configured ceiling SHALL be rejected.

#### Scenario: Expensive escalation
- **WHEN** a query would exceed the cost ceiling after vector retrieval
- **THEN** the ladder stops and returns a grounded lexical result or a coverage receipt

### Requirement: Credentials are server-side only
All engine SHALL read secrets from `apps/api`. Client bundles, MCP payloads, and logs MUST NOT contain secret values.

#### Scenario: Bundle scan
- **WHEN** the built client bundles are scanned for known secret prefixes
- **THEN** no secret value is found
