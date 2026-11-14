## ADDED Requirements

### Requirement: Header anatomy is total on open
The source page header SHALL show title, host, publication date, license, and document type; absent fields SHALL render the literal "unknown".

#### Scenario: All fields present
- **WHEN** a source carries full metadata
- **THEN** the header renders title, host, date, license, and type in that order

#### Scenario: Missing metadata is honest
- **WHEN** host or license is absent
- **THEN** the header renders "unknown" in that field's slot
- **AND** no synthesized value appears anywhere in the app

### Requirement: Anchored scroll lands on the cited block in place
Tapping a citation chip SHALL scroll the already-open source page to the cited block in place (no route change); the target block SHALL gain a visible rule for the flash duration; block splitting SHALL derive from the same sanitized block list used for rendering.

#### Scenario: Chip tap scrolls to block
- **WHEN** the user taps chip 2 of a 3-chip answer
- **THEN** the page scrolls to the block whose character range covers offsets of chip 2's anchor
- **AND** the block's rule renders for the flash duration

#### Scenario: Split failure falls back, never crashes
- **WHEN** block splitting throws or yields zero blocks
- **THEN** the page renders the single-block fallback with in-document offset highlighting
- **AND** if that also fails, the 10A pinned-excerpt flag renders a pinned excerpt block instead

### Requirement: Cited navigator cycles cited blocks only
The navigator SHALL show `<position> of <count>` over cited blocks on the source page with prev/next controls; prev at position 1 SHALL announce a wrap, and next at position count SHALL announce a wrap.

#### Scenario: Next wraps with announcement
- **WHEN** the user is on the last cited block and presses next
- **THEN** the navigator scrolls to the first cited block
- **AND** VoiceOver announces "back to first cited block"

#### Scenario: Navigator outlives a single chip
- **WHEN** the answer cites 3 of 26 sources
- **THEN** the navigator counts exactly the 3 cited blocks
- **AND** blocks for uncited sources never enter the cycle

### Requirement: Reader render serves sanitized structured blocks
The source page SHALL render from `GET /sources/:id/blocks`: an ordered block list (`paragraph | list | table | figure | heading`) derived at request time from stored raw markup by `sanitize-html` with a strict allowlist (no `script`, `style`, `iframe`, no event handlers, no external CSS; `a[href]`/`img[src]` restricted to http/https; relative URLs rejected). Storage of source text and offsets SHALL remain untouched; this renderer rewrite is the documented, single exception to the verbatim rule (storage stays verbatim; the rendered text is sanitized copy).

#### Scenario: Script payload is neutralized
- **WHEN** raw source markup contains `<script>` or `onerror=` attributes
- **THEN** the blocks endpoint omits or strips them
- **AND** no executable content appears in any block

#### Scenario: Traversal order equals block order
- **WHEN** VoiceOver traverses the source page
- **THEN** the read order matches the sanitized block order exactly
- **AND** links announce as links with http/https targets on activation
