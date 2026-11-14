## ADDED Requirements

### Requirement: COMPUTED class eligibility is narrow and honest
A COMPUTED block SHALL be emitted only when `math_complexity != 'none'` AND zero candidates were selected for the math sub-questions; if any evidence was selected for those sub-questions the spine stays A (verified-selections) and no COMPUTED block exists.

#### Scenario: Pure computation with no evidence triggers COMPUTED
- **WHEN** the query is "integrate x^2 ln x and show steps" and every retrieval yields zero selectable candidates for the math sub-question
- **THEN** the engine emits a COMPUTED block with engine-generated steps
- **AND** every step carries a status from the engine's own checks

#### Scenario: One retrieved candidate keeps the spine A
- **WHEN** the math sub-question selects even one sentence
- **THEN** no COMPUTED block is emitted
- **AND** the selected sentence carries its citation chip

### Requirement: COMPUTED blocks never claim sourcing
The block SHALL carry the exact label "COMPUTED — DERIVED, NOT FROM YOUR SOURCES" as its first announced element; sentences inside it SHALL carry no citation chips; the block's text SHALL NOT enter `consolidateSelections` output; the block SHALL NOT render in the citations summary count.

#### Scenario: Citation chrome absent from COMPUTED
- **WHEN** the COMPUTED block renders
- **THEN** zero source chips appear within it
- **AND** the citations navigator and FOOOTERS counts exclude it entirely

#### Scenario: Label is non-negotiable
- **WHEN** a COMPUTED block is missing its label element for any reason
- **THEN** the block fails its render assertion in CI (component test + accessibility audit)
- **AND** the pipeline never ships the unlabeled state

### Requirement: Engine failure does not fabricate a COMPUTED block
If the engine cannot prove steps (down, timeout, unsafe expression at generation), the surface SHALL fall back to the not-found honest state; it SHALL NOT render partial unlabeled steps.

#### Scenario: Engine down with zero evidence
- **WHEN** the query is pure computation and the engine is unreachable
- **THEN** the user sees "Nothing in your sources answers this."
- **AND** no COMPUTED block, steps, or statuses render
- **AND** the failure appears as a degraded note for the client, never as an error card
