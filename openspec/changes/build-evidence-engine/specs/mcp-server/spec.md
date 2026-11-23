## ADDED Requirements

### Requirement: MCP tools mirror the HTTP API
The MCP server SHALL expose `ingest_source`, `select_sentences`, `verify_answer`, `replay_decision`, and `search_web` backed by the same `@repo/core` pipeline used by the Hono routes.

#### Scenario: Same answer from both surfaces
- **WHEN** an identical scoped question is sent over HTTP and over MCP
- **THEN** both responses carry the same answer ID and trace hash

### Requirement: Evidence resources expose pointers
MCP resources SHALL expose individual evidence units with pointer, source version, and timestamp, without exposing credentials or other tenant data.

#### Scenario: Resource inspection
- **WHEN** a client reads an evidence resource
- **THEN** it receives the unit and pointer but no secret material
