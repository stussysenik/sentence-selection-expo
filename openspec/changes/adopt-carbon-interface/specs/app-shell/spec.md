## ADDED Requirements

### Requirement: Shared masthead

Every native screen SHALL use one masthead: 48pt high, 16pt side gutter, a 1pt Gray 20 bottom rule, and 48pt targets. The masthead SHALL show a 20pt icon on the leading side and SHALL NOT resurrect the hidden brand copy.

#### Scenario: Conversation screen
- **WHEN** the conversation screen renders
- **THEN** the masthead is 48pt high with a 1pt bottom rule
- **AND** its leading control has a 48pt target

#### Scenario: Secondary screen
- **WHEN** the history or source screen renders
- **THEN** the masthead shows a 48pt back target
- **AND** the masthead height and rule match the conversation screen

### Requirement: Fixed composer dock

The composer SHALL stay fixed at the bottom of the conversation screen. It SHALL use a 1pt Gray 20 top rule, a 16pt gutter, and 12pt vertical padding plus the bottom safe area.

#### Scenario: Long thread
- **WHEN** the thread scrolls
- **THEN** the composer stays in place
- **AND** the thread content scrolls behind it without being permanently obscured

#### Scenario: Safe area
- **WHEN** the device has a home indicator
- **THEN** the composer sits above the safe-area inset
- **AND** the send button remains fully visible

### Requirement: Composer field and send action

The composer field SHALL use a Gray 10 background, a 1pt Gray 50 bottom rule, a 64pt minimum height, a 120pt maximum height, and `body-compact-02` text. The send action SHALL be 48×48, Blue 60 when enabled, and Gray 20 fill with a Gray 50 icon when disabled.

#### Scenario: Empty input
- **WHEN** the composer has no text
- **THEN** the send action is disabled
- **AND** it does not submit

#### Scenario: Ready input
- **WHEN** the composer has text
- **THEN** the send action is Blue 60 with a White 20pt icon
- **AND** pressing it sends the query

#### Scenario: Focus
- **WHEN** the input receives focus
- **THEN** a 2pt Blue 60 bottom rule replaces the 1pt baseline
- **AND** the composer height does not change

#### Scenario: Placeholder
- **WHEN** the input is empty
- **THEN** the placeholder uses Gray 60
- **AND** it meets 4.5:1 contrast on the Gray 10 field

### Requirement: Empty conversation state

With no messages, the conversation screen SHALL show the S/S mark, a `heading-03` title, and a 24pt gap above the composer. The hidden hero copy SHALL remain hidden.

#### Scenario: First launch
- **WHEN** the conversation has no messages
- **THEN** the S/S mark renders at `code-02`
- **AND** the title renders in `heading-03`
- **AND** no hero paragraph appears

#### Scenario: First send
- **WHEN** the reader sends the first query
- **THEN** the empty state is replaced by the thread
- **AND** the status appears in the assistant slot within 400ms

### Requirement: Keyboard behavior

The composer SHALL remain above the keyboard on both platforms, and the conversation SHALL keep the active query visible when the keyboard opens.

#### Scenario: Keyboard opens
- **WHEN** the reader focuses the composer
- **THEN** the composer rises above the keyboard
- **AND** the focused field is not covered

#### Scenario: Keyboard closes
- **WHEN** the reader dismisses the keyboard
- **THEN** the composer returns to the safe area
- **AND** the thread position is preserved

### Requirement: Responsive gutters and measure

Screen content SHALL use a 16pt gutter below 600pt width and a 24pt gutter at 600pt and above, with a 640pt maximum content width.

#### Scenario: Phone width
- **WHEN** the screen is narrower than 600pt
- **THEN** content starts and ends at 16pt

#### Scenario: Wide width
- **WHEN** the screen is 600pt or wider
- **THEN** content starts and ends at 24pt
- **AND** the reading column is capped at 640pt and centered

### Requirement: Consistent screen chrome

The conversation, history, and source screens SHALL share the masthead, background, gutter, rule, type, and target tokens. No screen SHALL introduce a second visual system.

#### Scenario: Moving between screens
- **WHEN** the reader moves from the conversation to history or a source
- **THEN** the masthead height, gutter, background, and rules match
- **AND** the type roles come from the same token module

#### Scenario: Startup
- **WHEN** the app starts
- **THEN** the shell renders on a White background
- **AND** the first visible frame uses the bundled Plex faces