## ADDED Requirements

### Requirement: Sections skeleton mirrors the decomposition
The answer surface SHALL render one labeled section per decomposed sub-question, in decomposition order, each carrying the sub-question's verbatim selected sentences and their citation chips, without rewriting them (contract 4.3).

#### Scenario: Multi-part query renders multiple sections
- **WHEN** the response carries sub-questions P1 and P2 with selected sentences
- **THEN** the surface renders two sections labeled by P1 and P2, in that order
- **AND** every selected sentence appears with its original text and its citation chip

#### Scenario: Renderer never rewrites selections
- **WHEN** a selected sentence contains TeX-like fragments or unusual punctuation
- **THEN** the sentence renders byte-identical text (typesetting and color only)
- **AND** no summarizer, normalizer, or smart-quote pass alters it

### Requirement: Derivation steps render as numbered steps with a terminal ∴ line
For `math_complexity` values `simple` and `complex` carrying derivation steps, the surface SHALL render steps numbered, followed by a rule-separated final line beginning with ∴, whose accessible label reads "therefore, <value>".

#### Scenario: Complex derivation shows 01A skeleton
- **WHEN** `math_complexity = 'complex'` and three checked steps arrive
- **THEN** steps render numbered 1–3 in order
- **AND** a rule-separated line renders with ∴ and the final result
- **AND** VoiceOver announces "therefore, <value>" for the ∴ element

#### Scenario: The ∴ glyph is never the sole accessible text
- **WHEN** the ∴ final line is announced by VoiceOver
- **THEN** the announced string begins with the word "therefore"
- **AND** the ∴ glyph itself carries no accessibility element

### Requirement: Density grades by query complexity
The surface SHALL grade density from the server `math_complexity` hint (`none | simple | complex`); when the hint is absent it SHALL default to `complex`.

#### Scenario: Simple math stays quiet
- **WHEN** `math_complexity = 'simple'` and one inline equation exists
- **THEN** the equation renders inline within the sentence
- **AND** no step numbering or section chrome is added

#### Scenario: Missing hint degrades to the skeleton
- **WHEN** the response carries math but no `math_complexity` field
- **THEN** the surface renders the full 01A skeleton
- **AND** never renders an empty ∴ line

### Requirement: Engine labels render faithfully and exclusively
Derived-step labels from `derived[]` (`unchecked | checked | failed`) and answer class (`computed | verified`) SHALL render as designed chips/marks; citation chips and engine labels SHALL be visually and semantically distinct; a `computed`-class block SHALL never carry citation chrome.

#### Scenario: Verified step shows its status
- **WHEN** a derived step arrives with `status = 'checked'`
- **THEN** the step renders a checked affordance with an accessible name "checked step"
- **AND** its citation chip (if any) renders as a separate element

#### Scenario: Computed block cannot masquerade as sourced
- **WHEN** `derived[]` carries `class = 'computed'`
- **THEN** the block renders under the label "COMPUTED — DERIVED, NOT FROM YOUR SOURCES"
- **AND** no source chips attach to its sentences
- **AND** VoiceOver announces the label verbatim before the block content

#### Scenario: Failed verification is visible, not hidden
- **WHEN** a derived step arrives with `status = 'failed'`
- **THEN** the step renders a failed affordance with the engine's short reason
- **AND** the rest of the answer renders unchanged

### Requirement: Phase-gating and rollback
All requirements SHALL live behind the `ANSWER_SURFACE_V2` build-time constant; disabling it SHALL restore the legacy answer block with zero data migration.

#### Scenario: Flag off restores legacy rendering
- **WHEN** `ANSWER_SURFACE_V2 = false`
- **THEN** the app renders the pre-v2 answer block
- **AND** no new endpoints are required
