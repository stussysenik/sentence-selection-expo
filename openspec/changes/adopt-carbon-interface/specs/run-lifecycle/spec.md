## ADDED Requirements

### Requirement: Every run reaches a terminal state

A search run SHALL end in exactly one of success, error, or cancelled. The total visible run time SHALL NOT exceed 120 seconds, including retries and backoff.

#### Scenario: Run completes
- **WHEN** the API returns a valid selection response
- **THEN** the run ends in success
- **AND** the assistant slot shows the answer

#### Scenario: Run exceeds the budget
- **WHEN** the run is still active at 120 seconds
- **THEN** the app aborts the request
- **AND** the run ends in error
- **AND** the error offers `Retry`

#### Scenario: Server never answers
- **WHEN** a request receives no response before the remaining budget elapses
- **THEN** the app aborts it
- **AND** the run ends in error rather than staying in `Searching`

### Requirement: Reader can cancel a run

Every active run SHALL offer a 48pt `Cancel` action after 8 seconds. Cancelling SHALL abort the in-flight request and end the run in the cancelled state.

#### Scenario: Cancel during search
- **WHEN** the reader taps `Cancel`
- **THEN** the request aborts
- **AND** the assistant slot shows `Search cancelled`
- **AND** no partial answer is appended
- **AND** the query remains available

#### Scenario: Cancel during retry wait
- **WHEN** the reader taps `Cancel` while the runtime waits to retry
- **THEN** the pending retry does not start
- **AND** the run ends in the cancelled state

### Requirement: Retries are bounded and visible

The runtime SHALL retry only transient failures, SHALL share the 120-second budget across all attempts, and SHALL report the attempt in the assistant slot. A retry SHALL NOT append a second assistant answer.

#### Scenario: Transient failure
- **WHEN** a request fails with a retryable status
- **THEN** the status shows `Retrying in <n>s · attempt <n> of <max>`
- **AND** `Cancel` remains available
- **AND** the attempt runs only within the remaining budget

#### Scenario: Retry budget exhausted
- **WHEN** the retry limit or the total budget is reached
- **THEN** the run ends in error
- **AND** the reader sees one error block, not one per attempt

#### Scenario: Retry after success
- **WHEN** the reader retries after a terminal error
- **THEN** a new run starts for the preserved query
- **AND** the failed run's assistant message is replaced, not duplicated

### Requirement: Failures are truthful and actionable

A failed run SHALL show a human-readable cause, a technical code in `code-01`, and a 48pt `Retry` action. A failure SHALL NOT be rendered as an empty answer, a spinner without end, or a success state. The resolved API URL SHALL NOT appear in the interface.

#### Scenario: Transport failure
- **WHEN** the request cannot reach the API
- **THEN** the error says the search could not reach the service
- **AND** it shows a technical code
- **AND** `Retry` resends the preserved query

#### Scenario: Invalid response
- **WHEN** the API returns a response that fails contract validation
- **THEN** the run ends in error
- **AND** the error states that the response was invalid
- **AND** no partial result is rendered as an answer

#### Scenario: Failure is announced
- **WHEN** the error appears
- **THEN** assistive technology receives an assertive announcement of the title and cause

### Requirement: Runs are diagnosable

Each run SHALL record its resolved endpoint, request start and end, attempt number, and abort reason in development diagnostics. The record SHALL distinguish a timeout, a user cancel, a transport failure, and a contract failure.

#### Scenario: Reproducing a stalled run
- **WHEN** a run does not complete during development
- **THEN** the diagnostics show the last attempt's endpoint, elapsed time, and abort reason
- **AND** the record identifies whether the reader cancelled

#### Scenario: Production safety
- **WHEN** the app runs outside development
- **THEN** diagnostics do not expose request bodies or source text
- **AND** the interface still shows only the technical code

### Requirement: Answer appears once per send

A completed run SHALL produce one assistant answer for one reader send. Completion, retry, and reopening a thread SHALL NOT duplicate the answer.

#### Scenario: Single answer
- **WHEN** a run succeeds
- **THEN** the thread contains one assistant message for that send
- **AND** its retrieval data matches the completed run

#### Scenario: Reopen after completion
- **WHEN** the reader leaves and reopens the thread
- **THEN** the stored answer loads once
- **AND** no new run starts automatically