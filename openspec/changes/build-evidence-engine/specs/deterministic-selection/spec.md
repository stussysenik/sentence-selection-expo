## ADDED Requirements

### Requirement: Constrained ID selection
The model SHALL receive a closed list of candidate unit IDs and return one ID. It MUST NOT emit prose. The response MUST validate against a strict schema.

#### Scenario: Model emits prose
- **WHEN** the decoder returns text that is not a candidate ID
- **THEN** the selection step fails with a typed validation error and no answer is rendered

### Requirement: Context and coverage gates
Gates SHALL reject a unit when neighboring sentences negate or condition it, and SHALL distinguish "scope searched, none found" from "search failed" with a coverage receipt.

#### Scenario: Negated quote
- **WHEN** the source sentence is negated by the following sentence
- **THEN** the context gate rejects it and records the neighbor pointer as the reason

#### Scenario: Negative evidence
- **WHEN** no candidate exists in a fully searched scope
- **THEN** the engine returns a coverage receipt rather than an empty panel or a fabricated answer

### Requirement: Determinism manifest and replay
The manifest SHALL hash parser, tokenizer, index config, model revision, prompt, temperature, seed, and gate set. The answer ID MUST be a function of canonical input, manifest, and scope.

#### Scenario: Same input, same answer
- **WHEN** the same input bytes and manifest are submitted twice
- **THEN** both runs produce the same answer ID and trace hash

#### Scenario: Trace mismatch
- **WHEN** replay produces a different trace hash
- **THEN** the answer is marked invalid and no prose fallback is used
