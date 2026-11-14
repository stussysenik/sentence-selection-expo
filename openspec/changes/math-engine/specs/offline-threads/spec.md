## ADDED Requirements

### Requirement: H1 — a repository seam owns all thread I/O
The app SHALL route every thread/answer read-write through a `ThreadsRepository` interface with two implementations (`ApiThreadsRepository` = today's behavior; `OfflineThreadsRepository` = H2); UI code SHALL depend only on the interface; the honest-states taxonomy SHALL include `offline`.

#### Scenario: Panes survive offline mode
- **WHEN** the repository reports `offline`
- **THEN** previously cached threads render read-only with an explicit offline label
- **AND** the composer stays enabled but queued sends render honestly as "sends when back online"

### Requirement: H2 — local persistence via expo-sqlite, Turso sync flagged
Cached rows (threads, answers, citations, source blocks) SHALL live in expo-sqlite keyed by (threadId, messageIndex) and (sourceId, content-hash); on reconnect, stale rows SHALL invalidate wholesale; Turso embedded replica / `@tursodatabase/sync` SHALL sit behind `SYNC_TURSO` (off by default; public beta; conflict detection only — resolution unimplemented) and SHALL NOT reach the default path until it exits beta with a device matrix pass.

#### Scenario: Stale cache never outranks server truth
- **WHEN** the app reconnects after offline edits to a cited source
- **THEN** cached source blocks and citations invalidate by hash mismatch
- **AND** the next render fetches server-truth citations

#### Scenario: Sync beta is invisible by default
- **WHEN** `SYNC_TURSO` is unset
- **THEN** no sync machinery runs, no sockets open, and expo-sqlite is the sole store

### Requirement: H3 — local LLM is an opt-in draft mode, labeled unverified
Draft generation SHALL be opt-in per session; on iOS 18+ the Apple Foundation Models path (`react-native-ai`) SHALL be preferred (no download); otherwise llama.rn GGUF with user-initiated download, byte counts, cellular warning; every locally generated span SHALL render labeled `UNVERIFIED — OFFLINE DRAFT`, SHALL carry no citation chips and no checked marks, and SHALL be stored as `draft` rows excluded from citation maps.

#### Scenario: Local model output cannot enter the citation contract
- **WHEN** a draft span renders
- **THEN** it announces "UNVERIFIED — OFFLINE DRAFT" to VoiceOver
- **AND** it is absent from the citations navigator and the sources summary

### Requirement: H4 — client CAS subset, labeled unverified
Nerdamer (Apache-2.0) MAY ship for basic algebra (solve/diff/integrate simple classes); outputs SHALL render labeled `unverified-offline`; no output of it SHALL cache as engine-checked; on unsupported expressions it SHALL defer to the not-found state, not approximate silently.

#### Scenario: Non-covered expression defers honestly
- **WHEN** the local CAS cannot parse an expression
- **THEN** the UI shows "unverified offline — no local check available"
- **AND** nothing is claimed checked

### Requirement: Offline never claims the verbatim promise
No offline path SHALL render citation chrome, checked marks, or the COMPUTED label on locally generated content; all H3/H4 spans carry their labels through render, VoiceOver, and export.

#### Scenario: Accessibility audit covers offline copy
- **WHEN** the accessibility snapshot covers the offline draft screen
- **THEN** every AI-generated span announces its unverified label
- **AND** audit fails CI if any span lacks it
