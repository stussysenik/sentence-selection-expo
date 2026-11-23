## ADDED Requirements

### Requirement: Inverted draft-to-evidence path
The engine SHALL accept a draft document, decompose it into atomic claims, run evidence selection per claim, and return a report with supported, unsupported, and uncertain claims.

#### Scenario: Unsupported claim
- **WHEN** a claim has no grounded candidate in scope
- **THEN** the report marks it unsupported and attaches a coverage receipt

#### Scenario: Supported claim
- **WHEN** a claim has a grounded candidate that passes gates
- **THEN** the report attaches the verbatim source sentence and its pointer

### Requirement: Report is replayable
The claim-audit report SHALL carry one trace hash per claim so a reviewer can replay each decision independently.

#### Scenario: Reviewer replay
- **WHEN** a reviewer replays a single claim trace
- **THEN** the result matches the report entry or the report entry is marked invalid
