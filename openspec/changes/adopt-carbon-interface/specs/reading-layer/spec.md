## ADDED Requirements

Amendment 2026-11-13. Wikipedia reading layer for the answer document; complements the conversation-surface capability.

### Requirement: One numbering scheme

The answer chips, the source rail indices, and the References list SHALL derive from one `sourceId → citation` map. No surface SHALL label a row positionally (`index + 1`) over the id-sorted `sources` array.

#### Scenario: Footnote and reference agree

- **WHEN** a completed response renders
- **THEN** footnote `n` and cited reference `n` name the same source
- **AND** pressing reference `n` opens the exact `start`–`end` offset

#### Scenario: Uncited sources

- **WHEN** sources were retrieved but never cited
- **THEN** they appear after the cited references without citation numbers
- **AND** they remain reachable via `View n more sources`

### Requirement: Contents disclosure

The answer document SHALL offer a folded Wikipedia-style `Contents` disclosure when the document is structured into more than one part (Query, sections, References). It SHALL be a 48pt row with a chevron and an entry count; expanding reveals one row per part.

#### Scenario: Folded by default

- **WHEN** the answer arrives
- **THEN** `Contents` renders folded above the answer text
- **AND** activating it expands the entries in place without shifting the answer layout

#### Scenario: Jump to part

- **WHEN** a reader activates a Contents entry
- **THEN** the matching anchor scrolls into view
- **AND** assistive technology announces the target part

#### Scenario: Reading measure

- **WHEN** the viewport is wider than 600pt
- **THEN** the answer text keeps a 65–75 character measure centered in the column

### Requirement: Copyable query

The query SHALL be copyable verbatim from the user block via a 16pt icon button with a 48pt target.

#### Scenario: Copy succeeds

- **WHEN** the reader activates the copy button
- **THEN** the clipboard holds the exact query text
- **AND** assistive technology announces `Copied`
- **AND** a confirmation toast appears (see Toast notifications)

### Requirement: Toast notifications

Transient feedback SHALL use one toast primitive following the Carbon inline-notification anatomy: 16pt icon, `heading-compact-01` title, `body-compact-01` subtitle, optional action. Toasts SHALL anchor under the masthead; only one is visible at a time; a queue holds the rest.

#### Scenario: Success toast

- **WHEN** a background action succeeds (copy, archive, delete)
- **THEN** a polite toast shows the outcome and dismisses after 4 seconds
- **AND** its meaning is not carried by color alone (icon and title required)

#### Scenario: Error toast

- **WHEN** an action fails
- **THEN** an assertive toast shows the failure with an action (e.g. `Retry`)
- **AND** the toast persists until dismissed or acted on
- **AND** it never prints the API URL

### Requirement: Haptics

The app SHALL map system-initiated outcomes to subtle haptics via `expo-haptics`, never as decoration for ambient events.

#### Scenario: Send

- **WHEN** a reader sends a query
- **THEN** the system plays the light impact feedback

#### Scenario: Completion

- **WHEN** the answer arrives
- **THEN** the system plays the soft notification feedback

#### Scenario: Error

- **WHEN** the run fails
- **THEN** the system plays the warning notification feedback

#### Scenario: Platform switch

- **WHEN** the platform haptics are disabled or Reduce Motion is on
- **THEN** the app does not compensate with louder or repeated feedback
