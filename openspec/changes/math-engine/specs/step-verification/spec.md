## ADDED Requirements

### Requirement: Verification is an annotator, never a gate
The verify stage SHALL run in apps/api after selection completes; it SHALL NOT change gate outcomes, selection results, citation maps, or `consolidateSelections`; it SHALL annotate derived steps with statuses only; any engine failure SHALL degrade those annotations to `unchecked`.

#### Scenario: Engine down annotates nothing
- **WHEN** the engine times out
- **THEN** every derived step ships with `status = 'unchecked'`
- **AND** the answer text, citations, and ordering are byte-identical to the no-engine case

#### Scenario: Verification never reranks citations
- **WHEN** a step fails symbolic check
- **THEN** the failed status renders beside the step
- **AND** the citation chip, source mapping, and sentence text stay unchanged

### Requirement: Three deterministic verification tiers
Claims SHALL be tried in order: (a) symbolic `simplify(lhs - rhs) == 0` within a 2s CPU budget; (b) fixed-seed sampled equality over a locked point set; (c) Pint unit balance for quantity sentences. Tier (a) parse failure or timeout SHALL fall through to (b); absence of both a parseable identity and quantity structure SHALL yield `unchecked` — never `failed` on ambiguity alone.

#### Scenario: Symbolic tier confirms an identity
- **WHEN** a selected sentence yields `∫cos(x)dx = sin(x) + C` as parseable equality
- **THEN** the step annotation is `checked`
- **AND** the response notes the tier used (`symbolic`)

#### Scenario: Sampling disproves a wrong identity
- **WHEN** the engine checks `x^2 == 2*x` via sampling
- **THEN** the annotation is `failed`
- **AND** the sample witness that failed is reported (variable, value)

#### Scenario: Unit imbalance fails Pint tier
- **WHEN** a sentence implies `5 N = 3 J`
- **THEN** the annotation is `failed` with reason "unit mismatch: N vs J"

### Requirement: The verbatim contract holds
Engines SHALL NOT rewrite, paraphrase, or re-render selected sentences; verification SHALL reference sentence ids and offsets only.

#### Scenario: Selected sentence round-trips untouched
- **WHEN** a selected sentence annotates through the verify stage
- **THEN** the response's selected-sentence payloads are byte-identical pre/post verification
- **AND** annotations live exclusively in `derived[]`
