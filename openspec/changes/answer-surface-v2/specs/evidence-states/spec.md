## ADDED Requirements

### Requirement: Not-found voice never fabricates evidence
When no gate accepts any candidate for the query, the surface SHALL render the header text "Nothing in your sources answers this." and SHALL offer up to 3 closest sources strictly unselected, with inert affordances, and SHALL NOT synthesize an answer sentence.

#### Scenario: Zero selected, five rejected
- **WHEN** every outcome for the query is `rejected`
- **THEN** the surface renders exactly the header sentence above
- **AND** up to 3 closest sources show as unselected rows
- **AND** tapping a row opens it but attaches nothing to the answer

#### Scenario: Not-found state is never a silent empty
- **WHEN** the run completes with zero selections and zero visible content
- **THEN** the surface renders the same header sentence
- **AND** an explicit retry affordance is present

### Requirement: Subjective answers render two honest sides
For subjective queries the surface SHALL render tagged side groups (`FOR` / `AGAINST`) with citations in each side, SHALL render "no rebuttal in your sources" for a missing side, and SHALL NOT render any verdict or agreement pill.

#### Scenario: Both sides present
- **WHEN** both FOR and AGAINST candidates select cleanly
- **THEN** both tagged groups render, each with its citation chips
- **AND** no verdict element appears anywhere on the answer

#### Scenario: One side missing
- **WHEN** only FOR candidates select
- **THEN** the FOR group renders with citations
- **AND** the AGAINST slot renders the honest string "no rebuttal in your sources"
- **AND** no balancing or synthesized rebuttal is generated

### Requirement: UNVERIFIED and COMPUTED labels never join citation chrome
Engine-labeled content SHALL be visually and semantically distinct from cited evidence; VoiceOver SHALL announce the distinct label; contrast for the distinct treatment SHALL meet WCAG 2.2 AA.

#### Scenario: Computed block announced distinctly
- **WHEN** VoiceOver focuses a computed block
- **THEN** it announces "COMPUTED — DERIVED, NOT FROM YOUR SOURCES" before the block's first sentence
- **AND** the block exposes no citation chips to assistive technology
