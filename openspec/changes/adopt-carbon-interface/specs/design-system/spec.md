## ADDED Requirements

### Requirement: Single token source

The native app SHALL derive colors, typography, spacing, border widths, radii, and motion from one token module. Components SHALL NOT define raw hex colors, font sizes, line heights, or layout spacing, except the fixed geometry of icons and citation marks defined by this change.

#### Scenario: Component needs a visual value
- **WHEN** a native component styles a surface, text, rule, or gap
- **THEN** it uses a semantic token or a named type role from the token module
- **AND** no hex literal or raw type size appears in the component

#### Scenario: A new visual value is proposed
- **WHEN** a new color, size, or spacing value is needed
- **THEN** it is added to the token module with its Carbon reference
- **AND** the token test fails until the exact value is recorded

### Requirement: Carbon type roles

Every native text style SHALL use one of the approved Carbon roles: `heading-03` 20/28/400, `heading-01` 14/20/600, `body-02` 16/24/400, `body-compact-02` 16/22/400, `body-compact-01` 14/18/400, `body-01` 14/20/400, `label-01` 12/16/400, `code-01` 12/16/400 mono, or `code-02` 14/20/400 mono. The app SHALL use 400 and 600 weights only.

#### Scenario: Answer prose
- **WHEN** the answer is rendered
- **THEN** it uses `body-02` at 16pt with 24pt leading
- **AND** it uses Plex Sans 400 with zero tracking

#### Scenario: Mono metadata
- **WHEN** a citation number, host, count, offset, or technical code is rendered
- **THEN** it uses `code-01` at 12pt with 16pt leading and 0.32 tracking

#### Scenario: Disclosure title
- **WHEN** the `Sources` disclosure is rendered
- **THEN** it uses `heading-01` at 14pt with 20pt leading and 600 weight

#### Scenario: Composer input
- **WHEN** the composer input is rendered
- **THEN** it uses `body-compact-02` at 16pt with 22pt leading

### Requirement: Text renders without clipping

Text SHALL remain fully visible, including ascenders and descenders, at default size and at 200% system text scaling on iOS and Android. Containers that hold text SHALL use minimum heights and padding, not fixed heights that clip or overlap glyphs.

#### Scenario: 200% text scaling
- **WHEN** the system text size is set to 200%
- **THEN** the answer, query, source titles, meta, buttons, and rail rows wrap or grow without clipping
- **AND** no control loses its label or target

#### Scenario: Plex descenders
- **WHEN** the answer and source text render on Android
- **THEN** descenders are visible and lines do not overlap
- **AND** no negative margin or disabled font padding hides glyphs

### Requirement: Eight-point layout rhythm

Layout spacing SHALL use Carbon's scale: 2, 4, 8, 12, 16, 24, 32, 40, 48, and 64. The page gutter SHALL be 16, the section gap SHALL be 24, and the inner gap SHALL be 8. Components SHALL NOT use 20pt spacing.

#### Scenario: Page margin
- **WHEN** a screen renders below 600pt width
- **THEN** its content starts and ends at a 16pt gutter

#### Scenario: Wide screen
- **WHEN** a screen renders at 600pt width or above
- **THEN** the gutter is 24pt
- **AND** the content is capped at 640pt

#### Scenario: Section separation
- **WHEN** the query block ends and the answer begins
- **THEN** the gap is 24pt
- **AND** the inner label-to-value gap is 8pt or less

### Requirement: Semantic Carbon color

The app SHALL use the Carbon White theme semantic roles. Blue 60 SHALL mark interactive elements only. Green 50 SHALL mark verification with an icon only. Red 60 SHALL mark errors only. Yellow 30 SHALL be reserved and SHALL NOT be used as text. Helper text and placeholders SHALL meet 4.5:1 contrast.

#### Scenario: Action
- **WHEN** a citation, link, primary button, focus ring, or active source rule is rendered
- **THEN** it uses Blue 60 or its pressed variant Blue 70

#### Scenario: Verification
- **WHEN** the answer header shows that sentences were selected
- **THEN** it uses a Green 50 check icon with Gray 70 text
- **AND** it does not set green text

#### Scenario: Error
- **WHEN** a request fails
- **THEN** the inline error uses a Red 60 rule and icon with Gray 100 title text
- **AND** the failure is not communicated by red alone

#### Scenario: Placeholder contrast
- **WHEN** composer placeholder text is rendered
- **THEN** it uses Gray 60 at 5.02:1 on White
- **AND** it does not use Carbon's 40% black placeholder

### Requirement: Square surfaces and one-point rules

App surfaces SHALL use zero radius and no elevation or shadow. Structural rules SHALL be 1pt, focus rings 2pt, and active rules 3pt. Only the device chrome in presentation mocks may be round.

#### Scenario: Interactive surface
- **WHEN** a button, field, citation chip, source index, row, or error block is rendered
- **THEN** its corners are square

#### Scenario: Structure
- **WHEN** a section, row, or masthead is separated
- **THEN** the separator is a 1pt Gray 20 rule
- **AND** no shadow or blur is used

### Requirement: Carbon motion

The app SHALL use Carbon motion durations: 70ms for press feedback, 150ms for disclosure and small fades, and 240ms for larger transitions. Easing SHALL be Carbon's productive standard. Reduce Motion SHALL remove non-essential animation.

#### Scenario: Press feedback
- **WHEN** a row or button is pressed
- **THEN** its pressed state appears within 70ms

#### Scenario: Rail disclosure
- **WHEN** the source rail expands or collapses
- **THEN** the chevron rotates over 150ms
- **AND** no height animation moves the answer

#### Scenario: Reduce Motion
- **WHEN** the system Reduce Motion setting is enabled
- **THEN** fades, chevron rotation, and skeleton pulse are disabled
- **AND** state changes are instant

### Requirement: Local font delivery

The app SHALL bundle IBM Plex Sans 400/600 and IBM Plex Mono 400 as local assets. Fonts SHALL NOT load from a runtime CDN. The first frame SHALL NOT display the app in a fallback face.

#### Scenario: Fonts load
- **WHEN** the app starts
- **THEN** the first text frame uses Plex
- **AND** no text flashes in the system face

#### Scenario: Fonts fail
- **WHEN** a font asset fails to load
- **THEN** the app remains usable with the system face
- **AND** the failure is logged without blocking the screen

#### Scenario: Web assets are not reused
- **WHEN** the native app bundles fonts
- **THEN** it does not import the mock's woff2 files
- **AND** it uses native font files supported by React Native
