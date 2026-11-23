## ADDED Requirements

### Requirement: Three product surfaces
`apps/web` SHALL present FILES, SEARCH, and claim audit as three views over one engine. Shared controls SHALL come from `@repo/ui`; page layout stays in the web app.

#### Scenario: Common citation chip
- **WHEN** an answer is rendered in FILES, SEARCH, or the audit report
- **THEN** the same `@repo/ui` citation chip shows the pointer and source version

### Requirement: Honest states
Loading, empty, coverage-receipt, and error states SHALL render distinct visible text derived from `FEEDBACK_STATES`. No failure state SHALL render a fabricated answer.

#### Scenario: Coverage receipt
- **WHEN** a scope is fully searched with no matching unit
- **THEN** the UI renders the coverage receipt text and no answer span

### Requirement: Ad trust boundary
Any ad or sponsored placement SHALL render outside the evidence panel and MUST NOT be visually attached to a citation.

#### Scenario: Placement audit
- **WHEN** the evidence panel is rendered
- **THEN** no sponsored element appears inside it or inside a citation chip
