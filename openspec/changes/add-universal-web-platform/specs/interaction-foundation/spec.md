## ADDED Requirements

### Requirement: Five interaction dimensions are represented
The shared package SHALL export an `INTERACTION_DIMENSIONS` constant covering words, visual representations, physical space, time, and behaviour, each with a concrete repository rule. A readable reference SHALL map each dimension to the IxDF definition and to the rule enforced in code.

#### Scenario: Dimension completeness
- **WHEN** the interaction foundation test reads `INTERACTION_DIMENSIONS`
- **THEN** it contains exactly five entries keyed `words`, `visual`, `space`, `time`, and `behaviour`, each with a non-empty rule and source note

#### Scenario: Reference matches code
- **WHEN** a reviewer compares `docs/interaction-foundation.md` with the constant
- **THEN** every dimension and rule in the constant appears in the reference with the same name

### Requirement: Universal design rules are testable
The shared package SHALL export a `UNIVERSAL_DESIGN` constant covering equitable use, flexibility, simple use, perceptible information, error tolerance, minimal effort, and size and space. Each rule MUST map to at least one concrete check the new web surface can satisfy.

#### Scenario: Rule completeness
- **WHEN** the foundation test reads `UNIVERSAL_DESIGN`
- **THEN** all seven IxDF universal-design principles are present and each carries a non-empty `check` string

#### Scenario: Perceptible information in the web surface
- **WHEN** the web surface is in a loading, empty, or error state
- **THEN** the state renders a visible textual status that matches the foundation's perceptible-information rule

### Requirement: Feedback, reversibility, and timing
Every interactive control on the new web surface SHALL expose visible feedback for its current state, SHALL be reversible without losing prior input, and SHALL keep tap targets at 48 CSS pixels or larger. Motion SHALL use the mirrored Carbon motion tokens and SHALL be disabled under reduced-motion preference.

#### Scenario: State vocabulary
- **WHEN** the interaction foundation test reads the `FEEDBACK_STATES` constant
- **THEN** it contains `idle`, `loading`, `success`, and `error`, each with an announcement string

#### Scenario: Target floor
- **WHEN** the target constant is read
- **THEN** the minimum interactive target is 48 and the web surface's control styles derive from that constant

#### Scenario: Reduced motion
- **WHEN** the user prefers reduced motion
- **THEN** the web surface renders without duration-based transitions while all state changes remain visible
