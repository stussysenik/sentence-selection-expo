## ADDED Requirements

### Requirement: Text contrast meets WCAG 2.2 AA

All text SHALL meet 4.5:1 contrast against its background. Non-text indicators, icons, and focus rings SHALL meet 3:1. Green 50 SHALL be used only as an icon, and Yellow 30 SHALL NOT be used as text.

#### Scenario: Primary and secondary text
- **WHEN** text renders on White or Gray 10
- **THEN** Gray 100, Gray 70, and Gray 60 text meet 4.5:1

#### Scenario: Placeholder
- **WHEN** placeholder text renders in the composer
- **THEN** it uses Gray 60 at 5.02:1 on White
- **AND** the intentional deviation from Carbon's 40% black is documented

#### Scenario: Verification icon
- **WHEN** the answer header shows the Green 50 check
- **THEN** the check is icon-only
- **AND** its meaning is also carried by the `3 selected` label

#### Scenario: Action color
- **WHEN** Blue 60 is used for a citation, link, button, or focus ring
- **THEN** it is not used as body text color on Gray 10 without checking contrast
- **AND** pressed states use Blue 70

### Requirement: Every control has a full-size target

Interactive controls SHALL provide at least a 48pt target. Rows SHALL provide at least 64pt. Inline citation chips MAY use a 20pt visual box because the 48pt disclosure and 64pt rail rows provide the equivalent path.

#### Scenario: Buttons and rows
- **WHEN** a send, cancel, retry, back, disclosure, or history row control renders
- **THEN** its tappable area is at least 48pt
- **AND** rail and history rows are at least 64pt

#### Scenario: Citation chip
- **WHEN** a 20pt citation chip renders inline
- **THEN** the chip meets WCAG 2.5.8's spacing exception
- **AND** the same source is reachable through the 48pt disclosure and 64pt rows
- **AND** the chip is not the only way to open a source

#### Scenario: Dynamic Type
- **WHEN** system text is scaled to 200%
- **THEN** controls grow with their labels
- **AND** no target shrinks below 48pt

### Requirement: Screen reader semantics

Every control SHALL expose an accessible name, role, and state. The answer SHALL read in order, and citations SHALL announce their position and source.

#### Scenario: Citation chip
- **WHEN** a screen reader focuses a chip
- **THEN** it announces `Citation 1 of 3, <source title>`
- **AND** its role is link

#### Scenario: Source rail toggle
- **WHEN** a screen reader focuses the `Sources` row
- **THEN** it announces the label and cited count
- **AND** it reports expanded or collapsed

#### Scenario: Source row
- **WHEN** a screen reader focuses a source row
- **THEN** it announces the index, title, host, and that the row opens the source
- **AND** the active row reports selected

#### Scenario: History row
- **WHEN** a screen reader focuses a history row
- **THEN** it announces the title, meta, and current state
- **AND** a busy row reports busy

#### Scenario: Composer and actions
- **WHEN** a screen reader focuses the input or an action
- **THEN** the input is labelled as the search query field
- **AND** send, cancel, retry, and back have explicit labels

### Requirement: Status changes are announced

Run status SHALL be exposed as a live region. Searching, retrying, and cancellation SHALL be polite; errors SHALL be assertive. Completion SHALL be announced once.

#### Scenario: Searching
- **WHEN** the run starts
- **THEN** `Searching sources` is announced politely
- **AND** it is not announced again on every render

#### Scenario: Retrying
- **WHEN** the runtime schedules a retry
- **THEN** the retry line is announced politely

#### Scenario: Completion
- **WHEN** the answer appears
- **THEN** `Answer ready. 3 sentences from 26 sources.` is announced once
- **AND** focus does not jump to the bottom of the answer

#### Scenario: Error
- **WHEN** the run fails
- **THEN** the title and cause are announced assertively
- **AND** the message is available in the reading order

### Requirement: Dynamic Type up to 200%

Every screen SHALL remain usable at 200% system text size. Text SHALL wrap, rows SHALL grow from minimum heights, and no label or value SHALL clip.

#### Scenario: Answer at 200%
- **WHEN** the answer renders at 200% text
- **THEN** the text wraps without clipping
- **AND** citation chips remain aligned and readable

#### Scenario: History at 200%
- **WHEN** history rows render at 200% text
- **THEN** titles wrap to two lines
- **AND** the meta and arrow remain visible
- **AND** rows grow beyond 64pt as needed

#### Scenario: Composer at 200%
- **WHEN** the composer renders at 200% text
- **THEN** the field grows up to its maximum
- **AND** the send target stays at least 48pt

### Requirement: Reduce Motion is respected

When Reduce Motion is enabled, fades, chevron rotation, skeleton pulse, and other non-essential animation SHALL be disabled. State changes SHALL be instant.

#### Scenario: Reduce Motion enabled
- **WHEN** the system setting is on
- **THEN** the rail opens without a fade or chevron rotation
- **AND** skeletons render static
- **AND** the answer appears without an entrance transition

#### Scenario: Reduce Motion changes at runtime
- **WHEN** the setting changes while the app is open
- **THEN** the app applies the new preference without a restart

### Requirement: Focus is visible and ordered

Keyboard and pointer focus SHALL show a 2pt Blue 60 ring inside the control's bounds. Focus order SHALL follow the reading order and SHALL NOT trap.

#### Scenario: Keyboard focus
- **WHEN** the reader moves focus with a keyboard or pointer on iPad
- **THEN** each focused control shows the ring
- **AND** the ring does not change layout

#### Scenario: Focus order
- **WHEN** focus moves through the answer surface
- **THEN** it follows query, answer, citations, rail, then composer
- **AND** focus can leave the surface

### Requirement: Meaning is never color alone

State and meaning SHALL be carried by text, icon, or shape in addition to color.

#### Scenario: Verification
- **WHEN** selected sentences are reported
- **THEN** the check icon and `3 selected` label both carry the meaning

#### Scenario: Error
- **WHEN** a run fails
- **THEN** the red rule is paired with an error title and icon

#### Scenario: Active source
- **WHEN** a source becomes active
- **THEN** its index fills, its row gains a rule, and its accessible state reports selected