## ADDED Requirements

### Requirement: Hybrid retrieval
The index SHALL combine lexical, vector, and structural retrieval and return ranked unit IDs. Lexical retrieval SHALL run first as the cheap floor.

#### Scenario: Cheap query stops early
- **WHEN** lexical retrieval yields a grounded candidate that passes all gates
- **THEN** the pipeline does not call the vector or decoder stages

### Requirement: Content-addressed sharding
Index shards SHALL be keyed by content hash so ingest workers are idempotent on `(sourceHash, unitRange)`.

#### Scenario: Duplicate ingest
- **WHEN** a worker retries an ingest range
- **THEN** the index contains one copy of each unit and the shard hash is unchanged

### Requirement: Scope isolation
A query scoped to a tenant MUST NOT retrieve units from another tenant.

#### Scenario: Cross-tenant request
- **WHEN** a query names a source outside its tenant scope
- **THEN** the retrieval step fails with a scope error before any unit is returned
