## ADDED Requirements

### Requirement: One universal unit shape
Every adapter SHALL emit the same evidence unit: stable ID, verbatim text, pointer, source ID, source version, captured-at timestamp, and content hash. The ID MUST be derived from the source hash and unit ordinal so re-ingest is idempotent.

#### Scenario: Round-trip proof
- **WHEN** a unit is resolved against its source bytes using its pointer
- **THEN** the resolved text equals the unit's verbatim text exactly

#### Scenario: Re-ingest is idempotent
- **WHEN** the same artifact is ingested twice
- **THEN** both runs produce identical unit IDs and no duplicate units are stored

### Requirement: Pointers carry version and time
A pointer MUST include the source version and the time the source was captured. A verbatim quote from a superseded version MUST NOT satisfy a question about the current version.

#### Scenario: Superseded source is rejected
- **WHEN** a unit's source version is older than the scope's required version
- **THEN** the selection gate rejects it and records the reason

### Requirement: Decision events are immutable
Each pipeline step SHALL append an event; the answer MUST be a fold over those events and never a mutation of an earlier one.

#### Scenario: Replay agrees
- **WHEN** `replay(answer_id)` recomputes the fold from stored events
- **THEN** it produces the same trace hash or marks the answer invalid
