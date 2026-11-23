## ADDED Requirements

### Requirement: Local-first ingestion
Each adapter SHALL produce evidence units using local tooling before any paid service. A paid service MAY be used only when the local result fails a golden-set quality check, and the choice MUST be recorded in the manifest.

#### Scenario: PDF text layer
- **WHEN** a PDF has a text layer
- **THEN** the adapter extracts sentences with page and character offsets without a network call

#### Scenario: Scanned PDF fallback
- **WHEN** a PDF has no text layer and local OCR is below the quality threshold
- **THEN** the adapter records the fallback and emits units with bounding-box pointers

### Requirement: One adapter per format
Formats SHALL be implemented as independent adapters behind one interface. Adding a format MUST NOT change `@repo/core`.

#### Scenario: New format
- **WHEN** a new adapter implements the interface and registers a format code
- **THEN** the existing pipeline consumes its units with no core code change

### Requirement: No secret enters a client
Adapters SHALL read credentials only in `apps/api` or the adapter package's server entry. No key value SHALL appear in `apps/web`, `apps/app`, MCP resources, or logs.

#### Scenario: Credential boundary audit
- **WHEN** the credential-boundary test scans client source and MCP payload fixtures
- **THEN** no key name from the secret allowlist appears with a non-empty value
