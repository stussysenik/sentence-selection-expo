## ADDED Requirements

### Requirement: Answer-first response

The assistant response SHALL present the query, then one answer block made of the selected sentences. It SHALL NOT show a results header, a consolidated wash box, repeated quote cards, or a source carousel above the answer.

#### Scenario: Response arrives
- **WHEN** a completed retrieval response is rendered
- **THEN** the first assistant content is the answer block
- **AND** the answer uses the selected sentences
- **AND** the source rail is folded below the answer

#### Scenario: No repeated prose
- **WHEN** the answer block is visible
- **THEN** the selected sentences are not repeated as individual quote cards
- **AND** the response fits one screen at the 430pt review width for the approved three-sentence run

### Requirement: Deterministic answer text

The answer SHALL use the text returned by `consolidateSelections(response)`. The app SHALL NOT summarize, rewrite, reorder, or generate prose.

#### Scenario: Answer text
- **WHEN** the answer is rendered
- **THEN** its text equals the consolidated segments joined in order
- **AND** each citation number equals its segment's `citation` value

#### Scenario: Citation offset
- **WHEN** a cited source is opened
- **THEN** the source detail receives the segment's exact `sourceId`, `start`, and `end`

### Requirement: Inline citation chips

Each consolidated segment SHALL end with a numbered citation chip. The chip SHALL be a 20×20 square with a 1pt Blue 60 border, `code-01` label, and zero radius. The active chip SHALL fill Blue 60 with White text.

#### Scenario: Default chip
- **WHEN** a segment is rendered
- **THEN** a chip follows the segment text
- **AND** the chip sits on the baseline without increasing the answer's line height
- **AND** its accessible label is `Citation n of 3, <source title>`

#### Scenario: Chip pressed
- **WHEN** the reader taps a citation chip
- **THEN** the source rail expands if it was folded
- **AND** the matching source row becomes active
- **AND** the row scrolls into view
- **AND** the answer remains visible

#### Scenario: Chip target
- **WHEN** a citation chip is 20pt
- **THEN** the 48pt `Sources` disclosure and 64pt rail rows provide the full-size accessible path
- **AND** the chip meets WCAG 2.5.8's spacing exception

### Requirement: Folded source rail

The source rail SHALL be folded by default and SHALL show one 48pt row with `Sources`, the cited count, and a chevron. The cited sources SHALL be ordered first.

#### Scenario: Folded state
- **WHEN** the answer arrives
- **THEN** the rail shows `Sources` and `3 cited`
- **AND** no source rows are visible
- **AND** the row's accessible state reports collapsed

#### Scenario: Cited order
- **WHEN** the rail is opened
- **THEN** the cited sources appear first in citation order
- **AND** the remaining retrieved sources follow in their original order

### Requirement: Expanded source rail

The expanded rail SHALL show 64pt source rows with a 24pt index, a two-line title, a one-line host, and a 16pt arrow. The active row SHALL use a Gray 10 background and a 3pt Blue 60 inset rule without changing its 16pt left padding.

#### Scenario: Expanded row
- **WHEN** a source row is rendered
- **THEN** its index, title, and host follow the source detail order
- **AND** the row opens the source detail at the exact offset

#### Scenario: Active row
- **WHEN** a citation chip selects a source
- **THEN** that row shows the active background and Blue 60 inset
- **AND** its index fills Blue 60 with White text
- **AND** the row's label reports the selected state

#### Scenario: View more
- **WHEN** the rail shows the cited sources
- **THEN** a 48pt `View 23 more sources` action reveals all 26
- **AND** the same action becomes `Show cited only` when expanded

### Requirement: Source detail

The source detail SHALL show the source title, URL, provider, exact character offset, and full source text. The selected span SHALL be highlighted with a Blue 20 background and Gray 100 text.

#### Scenario: Exact span
- **WHEN** a source row is opened with a valid range
- **THEN** the source detail highlights exactly that range
- **AND** it shows `Offset <start>–<end>` in `code-01`

#### Scenario: Return
- **WHEN** the reader returns from the source detail
- **THEN** the answer and the rail's active source remain in place

#### Scenario: Source loading
- **WHEN** the source run is still loading
- **THEN** the screen shows a 16pt spinner and `Loading source`
- **AND** it does not show `Not loaded` as a terminal state

### Requirement: Long content

Answer text, query text, source titles, and thread titles SHALL wrap without clipping. Source and thread titles SHALL clamp at two lines; host text SHALL clamp at one line.

#### Scenario: Long source title
- **WHEN** a source title exceeds two lines
- **THEN** it clamps at two lines
- **AND** the host remains visible

#### Scenario: Long answer
- **WHEN** the answer exceeds the viewport
- **THEN** the thread scrolls
- **AND** the composer remains fixed and usable

### Requirement: Searching state

After a query is sent, the assistant slot SHALL show a 16pt Blue 60 spinner and `Searching sources` within 400ms. The state SHALL NOT fake a percentage or render skeleton prose.

#### Scenario: Send
- **WHEN** the reader sends a query
- **THEN** the query appears in the thread
- **AND** the assistant slot shows the spinner and label
- **AND** the composer remains fixed while the run is active

#### Scenario: Still searching
- **WHEN** the run is still active after 8 seconds
- **THEN** the status adds `Still searching`
- **AND** a 48pt `Cancel` action appears

### Requirement: Retry state

When the runtime retries, the assistant slot SHALL show the attempt and delay and SHALL keep `Cancel` available.

#### Scenario: Retry
- **WHEN** the runtime reports a retry
- **THEN** the status shows `Retrying in <n>s · attempt <n> of <max>`
- **AND** the reader can cancel
- **AND** no second assistant answer is appended

### Requirement: Success state and scroll anchor

When the run succeeds, the status SHALL be replaced in place by the answer block. The viewport SHALL anchor at the answer header, not at the bottom of a long answer.

#### Scenario: Answer arrives
- **WHEN** the run succeeds
- **THEN** the answer, meta, and folded rail replace the status
- **AND** the answer header is visible
- **AND** the viewport does not jump to the bottom of the answer

#### Scenario: Completion announcement
- **WHEN** the answer appears
- **THEN** assistive technology announces `Answer ready. 3 sentences from 26 sources.`

### Requirement: Error state

When the run fails, the assistant slot SHALL show an inline error with a 3pt Red 60 rule, a title, a human message, a technical code, and a 48pt `Retry` action. The query SHALL remain available.

#### Scenario: Failure
- **WHEN** the run reaches an error
- **THEN** the error appears in the assistant slot
- **AND** the message does not print the API URL
- **AND** the technical code is visible in `code-01`
- **AND** `Retry` resends the query

#### Scenario: Error semantics
- **WHEN** the error appears
- **THEN** assistive technology receives an assertive announcement
- **AND** the error is not communicated by color alone

### Requirement: Cancelled state

When the reader cancels, the assistant slot SHALL show `Search cancelled` and a 48pt `Try again` action. The query SHALL remain available and no partial answer SHALL appear.

#### Scenario: Cancel
- **WHEN** the reader taps `Cancel`
- **THEN** the request aborts
- **AND** the slot shows `Search cancelled`
- **AND** `Try again` resends the preserved query
- **AND** no partial answer is appended
