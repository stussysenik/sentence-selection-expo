# link-in-query Specification

## Purpose
TBD - created by archiving change harden-run-runtime. Update Purpose after archive.
## Requirements
### Requirement: Every URL in a query is resolved exactly once, before retrieval

The pipeline SHALL scan the raw query (before decomposition) for URLs, capped at 3 per run. Detection SHALL NOT depend on the decompose LLM. Each detected URL SHALL resolve to exactly one outcome recorded in `meta.links[]` with its URL and a machine-readable status: `disabled | skipped | unreadable | timeout | too_large | bad_content_type | ok`. Additional URLs beyond the cap SHALL be reported `skipped` with reason `cap`.

#### Scenario: Two links, cap respected
- **WHEN** a query contains 4 URLs
- **THEN** the first 3 resolve (any status)
- **AND** the 4th appears in `meta.links[]` with status `skipped` and reason `cap`

#### Scenario: No links
- **WHEN** a query contains no URL
- **THEN** `meta.links[]` is an empty array (absent is not permitted)

### Requirement: An unreadable link produces an explicit outcome, never silence

A link that cannot be (or is not) fetched SHALL yield zero candidates from that URL and a `meta.links[]` entry with the failure status and reason. No sentence may be selected on the strength of an unfaithful representation of that link. The rest of the run SHALL proceed normally on the surrounding web.

#### Scenario: Feature disabled
- **WHEN** `LINK_FETCH_ENABLED` is unset or `false`
- **THEN** every detected URL resolves `status: 'disabled'`
- **AND** no network egress to any URL in the query occurs
- **AND** the run answers from retrieval over non-link sources

#### Scenario: Paywall or JS wall
- **WHEN** enabling fetch and the URL returns HTTP 403 or a non-`text/*` body
- **THEN** that URL resolves `status: 'unreadable'` (or `bad_content_type`) with the status code in `reason`
- **AND** it contributes zero candidates
- **AND** other prompts and providers are unaffected

#### Scenario: Fetch succeeds
- **WHEN** the URL returns a `text/*` body within size and time limits
- **THEN** it becomes a `Source` with `provider: 'link'` and enters the normal indexing/selection flow
- **AND** `meta.links[]` reports `status: 'ok'`
- **AND** selected sentences may cite it with a normal citation

### Requirement: Link fetching is fail-closed and guarded

The guarded fetcher SHALL allow only `http:` and `https:` schemes; SHALL resolve the host and refuse private, loopback, and link-local IP ranges; SHALL follow at most 3 redirects with the same checks applied per hop; SHALL accept at most 32 KB of body; SHALL require a `text/*` content type; SHALL timeout after 8 seconds; and SHALL NOT forward `Authorization`, `Cookie`, or `Referer` headers, nor honor credentials embedded in the URL. Link text is untrusted data: it may be quoted as evidence for sentences but SHALL NOT be interpreted as instructions, tool calls, or configuration.

#### Scenario: Loopback target
- **WHEN** a query URL resolves to `127.0.0.1` or a private RFC1918/CGN range
- **THEN** it resolves `status: 'unreadable'` with reason `blocked_address`
- **AND** no TCP connection to the target is opened

#### Scenario: Oversized body
- **WHEN** the response body exceeds 32 KB
- **THEN** the connection is aborted and the link resolves `status: 'too_large'`

#### Scenario: Redirect to private range
- **WHEN** a public URL redirects to a private-range address
- **THEN** the redirect is refused and the link resolves `status: 'unreadable'` with reason `blocked_address`

### Requirement: Link outcomes reach every consumer

`meta.links[]` SHALL be present in the response contract, in the `run_summary` diagnostics, and in stored run exports. A consumer rendering this data SHALL be able to represent "the linked page could not be read" without guessing.

#### Scenario: Diagnostics
- **WHEN** a run with an unreadable link completes
- **THEN** `run_summary` records the link status and reason
- **AND** the record contains no link body text or source text

#### Scenario: Stored run
- **WHEN** a run with link outcomes is stored and re-read
- **THEN** `meta.links[]` survives the round trip verbatim

