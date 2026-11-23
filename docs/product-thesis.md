# Product thesis — deterministic evidence infrastructure

Role: product direction — what we are building and why. `docs/architecture.md`
owns code structure; this file owns the product. Owner notes `IDEA.md` and
`RESEARCH.md` are the owner's record and are not edited here.

## Context

The repo already has the seed of the product: a query is decomposed into
independent prompts, candidates are retrieved, the model emits only a sentence
ID, gates reject invalid output, and the answer is verbatim sentences with exact
source offsets. The model never writes prose. That is the differentiator and the
thing to make razor sharp.

The owner's expansion: become the B2B vendor of deterministic services. Accept
every format — video, audio, PDF, image, document, code repo, HTML — and both
modes: **FILES** (private artifacts) and **SEARCH** (the internet). Expose it as
the ultimate MCP tool so any agent can call one evidence primitive.

```mermaid
flowchart TD
    A[Input: FILES or SEARCH] --> B[Normalize to Evidence Units]
    B --> C{Every unit has a pointer?}
    C -->|No| X[Reject: no citation, no answer]
    C -->|Yes| D[Content-addressed Evidence Store]
    D --> E[Hybrid index: lexical plus vector plus structural]
    Q[Natural-language question] --> F[Decompose into subquestions]
    F --> G[Retrieve candidate units per subquestion]
    E --> G
    G --> H[Constrained decoder: emit one unit ID]
    H --> I[Gates: membership, uniqueness, grounding, offsets]
    I -->|Pass| J[Verbatim answer plus citations plus trace hash]
    I -->|Fail| K[Honest empty or retry, never fabricated prose]
    J --> L[Hono API]
    L --> M[Next web, Expo native, MCP clients]
```

## One-sentence thesis

An evidence engine that turns any file or web search into verbatim,
citation-grade sentences with a replayable decision trace — exposed as one MCP
tool any agent can call.

We sell auditability, not chat. A Perplexity-style answer is prose that sounds
right; this product emits only spans that can be proved against source bytes.
Databricks owns the data plane, Perplexity owns the answer UX; this product owns
the narrow seam between them: proof that an answer came from somewhere.

## What "100% clean" means

It does **not** mean the model always picks the most relevant sentence. That is
not provable. It means two mechanically checkable properties:

- Every emitted span round-trips to the exact source bytes at its recorded
  pointer — byte offset, page, timecode, AST line range, or bounding box.
- Every accepted or rejected decision has a recorded reason in the trace.

A wrong-but-grounded sentence is a quality problem. An ungrounded sentence is a
product defect. Gates must make the second impossible.

## Two features, one pipeline

| Mode | Input | Output |
|---|---|---|
| FILES | Uploaded or connected artifact | Evidence units scoped to that artifact set |
| SEARCH | Web query and fetched pages | Evidence units scoped to fetched sources |
| Both | Question plus scope | Verbatim units with citations and a replayable trace |

SEARCH is not a separate product. It is an ingestion adapter that writes the
same unit shape into the same store. A customer can ask a question across their
own PDFs and a live web page in one request.

### Format contract

Every adapter has one job: turn a format into atomic units with lossless
pointers. No unit without a pointer.

| Input | Atomic unit | Pointer |
|---|---|---|
| PDF | Sentence | Page, character range, bounding box |
| JPG / PNG | OCR line or region | Bounding box |
| Audio | Transcript sentence | Start and end timecode |
| MP4 / video | Transcript sentence plus keyframe | Timecode plus frame ID |
| HTML | Text-node sentence | DOM path plus character offset |
| Code repo | Function or block via AST | File path, line range, blob hash |
| Text / Markdown | Sentence | Character offset |

Adapters live outside `@repo/core`. The core stays pure and format-agnostic;
that is what lets a new format be one adapter, not a rewrite.

## Evidence model

```mermaid
erDiagram
    SOURCE ||--o{ UNIT : contains
    QUERY ||--o{ SUBQUERY : decomposes_to
    SUBQUERY ||--o{ CANDIDATE : yields
    UNIT ||--o{ CANDIDATE : retrieved_as
    CANDIDATE ||--o| DECISION : selected_by
    DECISION ||--o{ GATE_RESULT : verified_by
```

State is immutable. Every step appends an event; the answer is a fold over
those events. That is why a decision can be replayed later without trusting the
model again.

## Request lifecycle

```mermaid
sequenceDiagram
    participant UI as Next web / Expo native / MCP client
    participant API as Hono API
    participant Core as @repo/core pipeline
    participant Idx as Hybrid index
    participant LLM as Constrained decoder
    participant Store as Evidence store
    UI->>API: POST /api/select with query and scope
    API->>Core: Validate with zod contract
    Core->>Idx: Retrieve candidates per subquestion
    Idx-->>Core: Ranked unit IDs
    Core->>LLM: Choose from the ID list only
    LLM-->>Core: One selected ID
    Core->>Core: Run gates G0 through G6
    Core->>Store: Append decision events and trace hash
    Core-->>API: Verbatim units, citations, trace hash
    API-->>UI: Typed response
```

Client states are a closed set and every transition is reversible:

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Loading: submit
    Loading --> Success: gates pass, rows exist
    Loading --> Empty: gates pass, no rows
    Loading --> Error: transport or validation failure
    Success --> Loading: new question
    Empty --> Loading: new question
    Error --> Loading: retry
```

## Determinism contract

```
manifest = hash(parser_version, tokenizer_version, index_config,
                model_id, model_revision, prompt_hash,
                temperature, seed, gate_set)

answer_id = hash(canonical_input_bytes, manifest, scope)
```

- Same input bytes plus same manifest produce the same answer ID.
- Cache invalidation is explicit through the manifest, never clock-based.
- `replay(answer_id)` recomputes gates from stored events and compares the trace
  hash. A mismatch marks the answer invalid; there is no prose fallback.
- Temperature zero, pinned model revision, and a frozen prompt are inputs to
  the manifest, not settings buried in a provider call.

This turns "deterministic" from a claim into a test the customer can run.

## How it works at scale

### The cheap-first ladder

Most questions should never reach the most expensive stage:

1. Lexical floor — inverted index, exact and BM25 matches. Already present as
   `lexical_floor` in this repo.
2. Dense vector — ANN over unit embeddings.
3. Rerank — cross-encoder over the top candidates.
4. Selection — constrained decoder returns one ID from the candidate set.
5. Verification — gates plus replay trace.

Escalate a subquestion only when the current stage cannot produce a grounded
candidate. The ladder is a policy, not five always-on services.

### Cost model before tuning

For K subquestions, R candidates each, and T tokens of packed context, prefill
work is roughly K·R·T while generation is about one token, because the model
emits only an ID. Investing in prefix caching and candidate packing beats
investing in decoding speed. Raschka's book covers KV caching and a FLOPs
analysis in chapter 4; both are verified from the official repository.

Ingest is a separate floor. For MP4 and audio, ASR and OCR throughput dominates;
the database is not the bottleneck. Shard ingest by content hash so workers are
idempotent on `(sourceHash, unitRange)`, then fan out with bounded concurrency —
the same pattern as the MapReduce assignment in MIT 6.033 week 4.

### Performance method

1. Instrument each stage with counters and latency histograms first.
2. Derive the theoretical floor from the machine and the data before coding.
3. Optimize exactly the dominant stage; revert non-wins in the same task.
4. Treat a gate-rejection spike as a signal about input quality, not something
   to silence.

MIT 6.033 frames this as controlling complexity with modularity and client-server
boundaries, then arguing for the design choices. That is the standard here:
measure, argue, then change.

### Reliability

- At-least-once ingest with idempotent unit IDs, so retries cannot duplicate
  evidence.
- Per-tenant scopes on the store; a cross-tenant citation is a hard failure.
- Backpressure on the decoder queue; an overloaded system returns a busy state,
  never a fabricated answer.

## MCP surface

MCP is an open standard connecting AI applications to external systems; its own
docs describe it as a USB-C port for AI applications and list Claude, ChatGPT,
VS Code, and Cursor among clients. One server reaches all of them.

| Tool | Input | Output |
|---|---|---|
| `ingest_source` | Bytes or URL plus format hint | Source ID and unit count |
| `select_sentences` | Question plus scope | Verbatim units, citations, trace hash |
| `verify_answer` | Answer ID | Per-gate pass or fail |
| `replay_decision` | Trace hash | Identical answer or mismatch |
| `search_web` | Query | Web sources normalized as units |

MCP resources expose individual evidence units with their pointers, so a client
can inspect the proof without re-running the pipeline.

## Frontend to backend

```mermaid
flowchart LR
    W[Next web] --> C[Typed HTTP client]
    N[Expo native] --> C
    M[MCP client] --> C
    C --> A[Hono API]
    A --> K["@repo/core pure pipeline"]
    K --> I[Hybrid index]
    K --> D[Constrained decoder]
    I --> S[Evidence store]
    D --> S
    S --> A
```

- `@repo/core` owns the pipeline and the zod contracts. No I/O, no provider SDKs.
- `apps/api` owns Hono, adapters, storage, and the MCP server.
- `@repo/ui` owns the evidence card, citation chip, status line, and the
  interaction constants. Both renderers consume the same primitives.
- `apps/web` owns page layout today; Expo native is the second renderer.

The current two-web-surface state is deliberate debt from the conservative
platform change. The direction for one product is: Next is the sole web target,
Expo stays native-only, and `@repo/ui` becomes the single owner of tokens and
page-level layout. That is a separate owner-gated change, not part of this
thesis.

## Example B2B use cases

| Buyer | Input | Question | Why they pay |
|---|---|---|---|
| Legal | Contract PDF set | Which clauses cover termination? | Exact clause plus page, usable in discovery |
| Pharma | Paper corpus | What supports this efficacy claim? | Verbatim sentence plus DOI for submission |
| Media | MP4 archive | What did the speaker say about X? | Timecoded transcript clip, no misquote |
| Enterprise support | Docs repository | How do we rotate keys? | Answer plus `file:line`, not a guess |
| Finance | Earnings audio | What was Q4 guidance? | Timecoded quote with the source recording |
| Audit | Policy PDFs | Which policy version covers X? | Exact clause and version provenance |

The wedge is one vertical where a wrong quote has a cost — legal or compliance
first. Land through the customer's existing agent via MCP, then expand from
FILES to SEARCH inside the same account.

## Owner gates and open questions

- Which vertical is the wedge: legal, compliance, pharma, or support?
- Which formats ship in the first release? MP4 and PDF are the expensive ones.
- Is Next the only web surface, with Expo native-only?
- Which model revision is pinned in the first manifest?
- Tenancy and pricing model for B2B.
- None of these are decided here. They are the next decision queue.

## Business shape — what a Fortune 500 buyer pays for

They are not paying for answers. They are paying for **defensible answers**: a
claim traceable to exact source bytes, reviewed in minutes, and replayed later.
Today that proof is assembled by people reading packs, contracts, and
transcripts, and the output is a paraphrase another person must re-verify. The
defect we remove is a fluent answer with no lossless pointer. Every other layer
— decomposition, ladder, gates — exists to make that defect impossible.

### Buyers and the minutes removed

| Buyer | Question | Manual work removed | Proof delivered |
|---|---|---|---|
| Board and company secretary | What did we commit to last quarter? | Reading a 300-page pack for exact language | Clause plus page and character range |
| General Counsel | Which clauses cover termination? | Associate review across the contract set | Verbatim clause plus source version |
| Compliance and regulatory | What supports this disclosure claim? | Analyst gathering quotes across filings | Sentence plus trace hash, replayable |
| Investor relations | What was said about guidance? | Scrubbing recordings and transcripts | Timecoded quote |
| Every employee | What does the policy actually say? | Wiki hunt plus a Slack question | Exact policy line plus link |
| Forward-deployed team | Any of the above inside their own agent | Re-keying the question into a separate tool | One MCP call in the client already used |

### Value model — put customer numbers in the blanks

```
M = manual minutes per question       (measure at the design partner)
V = minutes to verify one returned span against its pointer
Q = questions per week across all seats
C = loaded cost per hour

saved_hours_per_year  = Q × (M − V) × 52 / 60
saved_cost_per_year   = saved_hours_per_year × C
risk_avoided          = tracked separately, never guessed
```

Illustrative only, not measured: `M=30`, `V=2`, `Q=1,000/week`, `C=$80/hour`
gives about 24,300 hours and $1.94M per year. Replace every input with the
partner's baseline before using this in a pitch. The estimate is not the point
— the point is that `M` and `V` are measurable in a one-week trial.

The scaling property: the saving is per question, so value grows with adoption
rather than with headcount alone. A board member, a lawyer, and an intern call
the same evidence store through the same MCP tool.

### IP to own

The transformer, BM25, and embeddings are commodity. The durable IP is:

- The **universal evidence unit schema**: one atomic unit shape with a lossless
  pointer for PDF, image, audio, video, HTML, code, and text. A new format is
  one adapter, not a rewrite.
- The **determinism manifest and replay verifier**: an audit-grade contract the
  customer can run themselves.
- The **gate set**: membership, uniqueness, grounding, offsets, and the
  decision trace. This is the razor-sharp rulebook.
- The **MCP surface**: one tool reachable from Claude, ChatGPT, VS Code, and
  Cursor per the official MCP introduction, so distribution rides on the client
  the customer already uses.
- The **decision corpus**, with tenant consent: which routing level resolved
  which question, improving the cheap-first ladder over time.

The repository is `PRIVATE` on `origin` (verified with `gh repo view
--json visibility` on 2026-11-23), so the pushed core is not public. Keep the
pointer schema, gate set, and manifest in the private core; publish only
adapters and documentation.

### Startup shape

1. Land one high-cost-of-error function — General Counsel or compliance — with
   two or three design partners.
2. Embed forward-deployed engineers. Each customer format becomes an adapter in
   the core; each new gate rule becomes product, not a one-off.
3. Expand from that function to board packs, then all employees, through MCP in
   the agent they already use.
4. Price on platform licence plus ingest volume, not per seat alone: value
   scales with questions and artifacts, and a per-seat price punishes adoption.
5. Own the IP by keeping the core private and the interface open.

One counter to carry: a competitor can copy the selection algorithm in a week;
they cannot copy ten verified format adapters and a replayable decision history
built with customers. That is the moat to build deliberately.

## Fundable thesis — the proof layer

### One-liner

Every company is deploying agents that make claims. Almost none can prove those
claims. We turn any file or web source into verbatim, citable evidence with a
replayable decision trace, exposed as one MCP tool.

### The Google-shaped move

Google's move was to organize the world's information and make it universally
useful. The equivalent move here is to organize the world's **evidence** and
make it provable — first for institutions that answer to regulators and boards,
then for every agent. The shift is from answer engines to evidence engines:
search returns documents; this returns proof.

### Why now

Agents are reaching production faster than the controls around their claims.
The bottleneck moves from "can the model answer?" to "can the organization
defend the answer?" YC's Winter 2027 RFS says AI's bottlenecks are moving beyond
the models; Stanford measured a greater-than-17% hallucination rate in paid
legal research tools; Gartner calls AI governance an emerging market. Those are
external signals, not proof of a venture-scale market — the buyer test still
decides.

```mermaid
flowchart LR
    F[Files: PDF, MP4, audio, JPG, code, HTML] --> E[Evidence layer]
    W[Web search] --> E
    E --> B[Board pack question]
    E --> G[General Counsel clause question]
    E --> R[Regulatory filing evidence]
    E --> A[Agent via MCP]
    E --> U[Every employee via agent]
```

### Market shape

| Segment | Budget owner | Trigger | Wedge |
|---|---|---|---|
| Legal and M&A | General Counsel | Discovery deadlines, deal risk | Clause extraction with page cites |
| Regulated finance and pharma | Compliance | Filings, audits, submissions | Verbatim evidence with replay trace |
| Enterprise AI platform | Head of AI or CIO | Agents in production | MCP grounding tool for existing agents |
| Board and investor relations | Company secretary | Board packs, earnings calls | Exact language with pointer |
| Every employee | IT or Ops | Policy and how-to questions | One call from the agent in use |

Consumer is not the market. Nobody pays to verify a meme. The market is where
someone is already accountable for a wrong quote.

### Ubiquitous problems

- Where did that number come from?
- Did we actually promise that?
- Which policy version applied on that date?
- Show me the exact line, not a summary
- Is this agent answer true?
- Prove it to the auditor, the regulator, or the court

The same six questions appear in NYC legal and finance firms, SF agent teams,
and regulated operations worldwide. That is what makes the problem general
rather than vertical-specific; the vertical only decides who pays first.

### Why us

The repo already has the deterministic pipeline, the gate set, the zod
contracts, and the typed API. The content-addressed unit model, determinism
manifest, MCP surface, and modality adapters are designed here but not yet
built. That is a substrate with a head start, not a finished product.

### Honest boundary

The market is gated by accountability budgets, not by universal need. Most
companies accept a fluent answer until a regulator, court, or board asks for
proof. Sell to the ones already being asked.

One counter to carry: incumbents could bundle this into their agent stacks.
The defense is that they optimize for fluent answers and engagement while this
product optimizes for provability and audit — a different success metric.

## Free tier, students, and the general case

### Strongest version of the idea

Release the proof layer free, funded by ads, as a writing utility: paste a draft
or ask a question, get exact source sentences with pointers and a replay trace.
A student writing an essay and a professional writing a memo have the same
underlying need — every claim must be traceable. Distribution is where they
already write: browser extension, document add-in, and MCP in the agent they
use. Ads fund the free tier; the deterministic core stays private.

### Blind spots worth designing for

- **Stopping rule** — the hard part is deciding when there is enough evidence,
  not finding one quote. Encode coverage across subquestions as a gate.
- **Context collapse** — a verbatim sentence can be true in source and misleading
  alone. Store surrounding sentences and check negation or conditionals before
  accepting the span.
- **Temporal validity** — policies and contracts change. The pointer must carry
  source version and date, or a correct quote from an old version becomes a
  wrong answer.
- **Negative evidence** — "no such policy" is a claim too. Distinguish "scope
  searched, none found" from "search failed" with a coverage receipt.
- **Inverted pipeline** — students do not ask a question first; they write a
  draft and need claims checked. Run the engine backwards: draft → claims →
  evidence → unsupported-claim report.
- **Unit economics** — free plus ads means cost per answered query must stay
  below ad revenue per query. The cheap-first ladder is the business model, not
  just a performance trick.
- **Ad trust boundary** — never place an ad adjacent to a citation. A paid source
  and a cited source must be visibly different or the product loses the one
  thing it sells.
- **Distribution** — students will not open another app. The product must live
  in the editor and the agent, not behind a new login.

```mermaid
flowchart LR
    D[Draft or question] --> C[Claim decomposition]
    C --> E[Evidence engine]
    E --> S[Supported claims with citations]
    E --> U[Unsupported claims with coverage receipt]
    S --> R[Replay trace]
    U --> R
```

### How to build it, in order

1. Extend `@repo/core` with a universal evidence unit carrying pointer, source
   version, and timestamp. Contract tests first.
2. Add context and coverage gates; measure them on a golden set with known
   hallucination traps and publish the measured rate.
3. Build FILES adapters in order: PDF, text, HTML, then audio and video through
   transcripts. One adapter per format, offline fixtures, no live calls in tests.
4. Build the inverted claim-audit path: draft → claims → evidence → report.
   That is the student-facing feature.
5. Ship the free surface where writing happens: browser extension and MCP first,
   web app second. Ads only outside the evidence panel.
6. Add cost-per-answered-query as a metric and make the cheap-first ladder a
   hard gate. If an ad cannot cover the escalation, the escalation does not ship.

### Honest cost of this direction

A free ad-funded product optimizes reach; an auditable B2B product optimizes
proof. They share the engine but not the incentives. Serving both from one
roadmap is the risk to watch.

## External evidence (fetched 2026-11-23)

The harness `websearch` returned HTTP 401. DuckDuckGo Lite over `curl` worked,
and each page below was fetched directly. Exa was inspected but not called as
an API — no key exists in this session.

### YC Winter 2027 Requests for Startups

From <https://www.ycombinator.com/rfs>, Winter 2027 tab:

- "AI's biggest bottlenecks are moving beyond the models" — into specialized
  software that brings intelligence into the real economy.
- "The $15-an-Hour Expert": turn an ordinary worker into an expert wherever a
  credential is the bottleneck — benefits, taxes, insurance claims, medical
  billing, immigration paperwork.
- "Vertical Foundation Models": Jev gives developers "a typed decision and a
  probability instead of generated text"; YC asks for "verifiable rewards" and
  rights to the data.
- "Plaid for Government Benefits": "Verify once, apply everywhere"; "soon AI
  agents will handle enrollment, but only if they can trust the data."
- "AI for City Hall": checking drawings against the code and applications
  against zoning rules; 19,000 US cities still do this by hand.
- "AI for the Air-Gapped Economy": defense, banks, hospitals, nuclear plants —
  "the largest budgets and the most defensible companies."
- "Own Your Intelligence": regulated firms want models on their own data,
  turning workflows into evals and production failures into improvements.

Our architecture matches three of these directly: typed decisions instead of
generated text (ID selection), verifiable rewards (gates), and an evidence layer
for the credential-bottleneck jobs. This is the strongest external validation
found.

### The proof problem is measured

Stanford Law / RegLab, *Hallucination-Free? Assessing the Reliability of
Leading AI Legal Research Tools*, June 2025, 22 J. Empirical Legal Stud. 216:
the first preregistered evaluation of RAG-based legal AI tools found LexisNexis
and Thomson Reuters tools each hallucinating **more than 17%** of the time,
despite public claims of eliminating or avoiding hallucinations.
<https://law.stanford.edu/publications/hallucination-free-assessing-the-reliability-of-leading-ai-legal-research-tools/>

That is the wedge: incumbent tools are paid for and widely used, and the
failure rate is measured. We do not have to argue that hallucination exists.

### The market category exists but is early

Gartner, *Market Guide for AI Governance Platforms*, published 04 November
2025, describes AI governance platforms as "an emerging market" providing
central oversight and execution of controls.
<https://www.gartner.com/en/documents/7145930>
No dollar size is claimed — the abstract gives none.

### Counter: search is already a product

Exa sells a Search API, token-efficient contents with highlights, and grounded
citations to 900,000+ developers, with SOC 2 Type II, HIPAA, and zero data
retention. <https://exa.ai/>
The SEARCH half of our product is an adapter over a commodity, not the moat.
The defensible part is FILES, the pointer schema, the determinism manifest, and
the replay trace.

## Sources

Verified by direct fetch on 2026-11-23. Further sources are linked inline in
External evidence:

- MIT OCW 6.033 Computer System Engineering — course page and syllabus:
  <https://ocw.mit.edu/courses/6-033-computer-system-engineering-spring-2018/>
- Sebastian Raschka, *Build a Large Language Model (From Scratch)* — official
  repository and table of contents: <https://github.com/rasbt/LLMs-from-scratch>
- Model Context Protocol — official introduction:
  <https://modelcontextprotocol.io/docs/getting-started/intro>

Unverified, not used as cited fact:

- Chip Huyen, *AI Engineering* (2025) — official site returned 404.
- Chris Fregly, *AI Systems Performance Engineering* (2025) — publisher page
  returned 403.

The performance method above is derived from 6.033 and the repo's own measured
work, not attributed to those two books.
