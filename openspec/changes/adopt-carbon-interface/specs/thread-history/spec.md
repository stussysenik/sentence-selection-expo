## ADDED Requirements

### Requirement: History distinguishes loading, empty, and error

The history screen SHALL show a loading state while the first list request is pending, an empty state only after the API confirms zero threads, and an error state when the list request fails.

#### Scenario: Cold load
- **WHEN** the history screen opens with no cached list
- **THEN** it shows three 64pt skeleton rows
- **AND** it does not show `No past threads yet`

#### Scenario: Confirmed empty
- **WHEN** the API returns zero threads
- **THEN** the screen shows `No past threads yet.`
- **AND** it shows `Ask a question to start one.`

#### Scenario: List failure with no cache
- **WHEN** the list request fails and no cached list exists
- **THEN** the screen shows a 3pt Red 60 rule, `Couldn't load past threads`, and a 48pt `Retry`
- **AND** it does not show the empty state

#### Scenario: List failure with cache
- **WHEN** the list request fails and a cached list exists
- **THEN** the cached rows remain visible
- **AND** an inline error with `Retry` appears above them

### Requirement: Opening a thread always resolves

Opening a history row SHALL await the thread switch and its history load before leaving the list. The row SHALL report a busy state while opening.

#### Scenario: Successful open
- **WHEN** the reader taps a thread row
- **THEN** the row shows a busy indicator in place of its arrow
- **AND** the app waits for the switch and history load
- **AND** the conversation screen shows the stored thread
- **AND** the history screen is dismissed only after the load settles

#### Scenario: Open fails
- **WHEN** the switch or history load rejects
- **THEN** the history screen stays visible
- **AND** the row stops reporting busy
- **AND** an inline error with `Retry` appears
- **AND** the failure is not shown as an empty thread

#### Scenario: Slow open
- **WHEN** the switch or load is still pending after 2 seconds
- **THEN** the busy indicator remains
- **AND** the row does not start a second open while busy

### Requirement: History rows follow the shell system

History rows SHALL use the 16pt gutter, a 64pt minimum height, a 1pt Gray 20 divider, `body-compact-01` titles clamped at two lines, and `code-01` metadata in Gray 60.

#### Scenario: Row content
- **WHEN** a row is rendered
- **THEN** the title is the thread query, up to two lines
- **AND** the meta shows `3 selected · 26 sources` in `code-01`
- **AND** the row ends with a 16pt Blue 60 arrow

#### Scenario: Long title
- **WHEN** a thread title exceeds two lines
- **THEN** it clamps at two lines without clipping other row content
- **AND** the meta and arrow remain visible

#### Scenario: Pressed row
- **WHEN** the reader presses a row
- **THEN** the row shows a Gray 10 background within 70ms
- **AND** the arrow remains visible

### Requirement: Current thread is identifiable without color alone

The current thread SHALL show a 3pt Blue 60 inset rule, a Gray 10 background, and a meta line that starts with `Current`. Assistive technology SHALL report the row as selected.

#### Scenario: Current row
- **WHEN** the current thread appears in the list
- **THEN** it shows the inset rule and background
- **AND** its meta reads `Current · 3 selected · 26 sources`
- **AND** its accessible state is selected

### Requirement: New thread is always reachable

The history screen SHALL provide a fixed 48pt `New thread` action above the safe area. The action SHALL NOT scroll away with the list.

#### Scenario: New thread from history
- **WHEN** the reader taps `New thread`
- **THEN** the app switches to a new thread
- **AND** returns to the conversation screen
- **AND** the composer is ready for input

#### Scenario: Empty history
- **WHEN** the list is empty
- **THEN** `New thread` remains visible in the same fixed position

### Requirement: History follows the Carbon shell

The history screen SHALL use the shared masthead and the same type, spacing, color, and target tokens as the conversation surface. The screen title SHALL be `Past threads` in `heading-03`. The hidden `SAVED THREADS` subtitle SHALL remain hidden.

#### Scenario: Screen header
- **WHEN** the history screen opens
- **THEN** the masthead is 48pt high with a 48pt back target
- **AND** the title reads `Past threads`
- **AND** no `SAVED THREADS` line appears