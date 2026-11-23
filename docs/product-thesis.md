# Product thesis — deterministic evidence infrastructure

Role: product direction and handoff. This is the single home for what we are
building, why, and what remains an owner decision. `docs/architecture.md` owns
code structure; `docs/journal.md` owns dated history. `IDEA.md`, `RESEARCH.md`,
`IDEA2.md`, and `IDEA3.md` are owner-kept and untouched.

## 1. The idea

**One sentence:** an evidence engine that turns any file or web search into
verbatim, citation-grade sentences with a replayable decision trace, exposed as
one MCP tool any agent can call.

Google organized the world's information for humans. We organize the world's
evidence so an institution can defend a claim. Search returns documents; this
returns proof. The model emits IDs, never prose.

```mermaid
flowchart TD
    A[FILES or SEARCH] --> B[Normalize to Evidence Units]
    B --> C{Every unit has a pointer?}
    C -->|No| X[Reject: no citation, no answer]
    C -->|Yes| D[Content-addressed Evidence Store]
    D --> E[Hybrid index: lexical, vector, structural]
    F[Question or draft] --> G[Decompose into subquestions]
    G --> H[Retrieve candidate unit IDs]
    E --> H
    H --> I[Constrained decoder returns one ID]
    I --> J[Gates: membership, uniqueness, grounding, offsets, context]
    J -->|Pass| K[Verbatim answer plus citations plus trace hash]
    J -->|Fail| L[Honest empty or coverage receipt]
    K --> M[Hono API]
    M --> N[Next web, Expo native, MCP clients]
```

## 2. Product shape

**FILES** ingests a private artifact. **SEARCH** ingests fetched web pages.
Both write the same unit shape to the same store, so one question can span a
contract set and a live page. The next feature is the inverted path: a student
pastes a draft, and the engine returns unsupported claims with suggested exact
sources.

| Input | Atomic unit | Lossless pointer |
|---|---|---|
| PDF | Sentence | Page, character range, bounding box |
| JPG / PNG | OCR line or region | Bounding box |
| Audio | Transcript sentence | Start and end timecode |
| MP4 / video | Transcript sentence plus keyframe | Timecode plus frame ID |
| HTML | Text-node sentence | DOM path plus character offset |
| Code repo | Function or block via AST | File path, line range, blob hash |
| Text / Markdown | Sentence | Character offset |

No unit without a pointer. No pointer, no citation, no answer. Adapters live
outside `@repo/core`, so a new format is one adapter, not a rewrite.

## 3. The guarantee

"100% clean" means two checkable properties, not relevance perfection:

- Every emitted span round-trips to exact source bytes at its recorded pointer.
- Every accepted or rejected decision has a recorded reason in the trace.

A wrong-but-grounded sentence is a quality problem. An ungrounded sentence is a
product defect. Gates must make the second impossible.

```
manifest = hash(parser_version, tokenizer_version, index_config,
                model_id, model_revision, prompt_hash,
                temperature, seed, gate_set)
answer_id = hash(canonical_input_bytes, manifest, scope)
```

`replay(answer_id)` recomputes gates from stored events and compares the trace
hash. A mismatch invalidates the answer; there is no prose fallback. Cache
invalidation is explicit through the manifest, never clock-based.

## 4. System design

```mermaid
erDiagram
    SOURCE ||--o{ UNIT : contains
    QUERY ||--o{ SUBQUERY : decomposes_to
    SUBQUERY ||--o{ CANDIDATE : yields
    UNIT ||--o{ CANDIDATE : retrieved_as
    CANDIDATE ||--o| DECISION : selected_by
    DECISION ||--o{ GATE_RESULT : verified_by
```

State is immutable; each step appends an event and the answer is a fold over
those events. That is why a decision can be replayed without trusting the model
again.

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
    Core->>Core: Run gates
    Core->>Store: Append decision events and trace hash
    Core-->>API: Verbatim units, citations, trace hash
    API-->>UI: Typed response
```

**Scale algorithm.** Cheap-first ladder: lexical floor → dense vector → rerank →
ID selection → verification, escalating only on failure. For K subquestions, R
candidates, and T tokens, prefill work is about K·R·T while generation is one
token, so cache the prefix and pack candidates rather than tuning decoding.
Ingest has a separate floor: ASR and OCR dominate for MP4 and audio. Shard by
content hash; workers are idempotent on `(sourceHash, unitRange)`. Instrument
each stage, derive the floor, optimize only the dominant stage, revert non-wins.

**MCP surface.** `ingest_source`, `select_sentences`, `verify_answer`,
`replay_decision`, `search_web`, plus evidence units as readable resources with
their pointers.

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

`@repo/core` owns the pipeline and zod contracts with no I/O. `apps/api` owns
Hono, adapters, storage, and the MCP server. `@repo/ui` owns the evidence card,
citation chip, status line, and interaction constants.

## 5. Evidence from the outside

Fetched 2026-11-23 through DuckDuckGo Lite over `curl`; the built-in
`websearch` returned HTTP 401 and no Exa tool is wired.

**YC Winter 2027 Requests for Startups** (<https://www.ycombinator.com/rfs>):
AI's bottlenecks are "moving beyond the models"; it asks for the "$15-an-Hour
Expert" where a credential is the bottleneck (benefits, taxes, insurance claims,
medical billing, immigration), "a typed decision and a probability instead of
generated text", "verifiable rewards", "verify once, apply everywhere", the
air-gapped economy with "the largest budgets and the most defensible companies",
and "Own Your Intelligence" for regulated firms. Our architecture matches three
directly: typed decisions (ID selection), verifiable rewards (gates), and an
evidence layer for credential-bottleneck work.

**Stanford RegLab**, *Hallucination-Free?*, June 2025, 22 J. Empirical Legal
Stud. 216: the first preregistered evaluation found LexisNexis and Thomson
Reuters legal AI tools each hallucinating **more than 17%** of the time despite
"hallucination-free" claims. The problem is measured, not argued.

**Gartner**, *Market Guide for AI Governance Platforms*, 04 Nov 2025:
"an emerging market"; no size given, so none claimed here.

**Exa** (<https://exa.ai>): grounded search with citations is already sold to
900,000+ developers. SEARCH is an adapter over a commodity; FILES, the pointer
schema, the determinism manifest, and the replay trace are the moat.

## 6. Business

Buyers pay for defensible answers, not prose: company secretary for board packs,
General Counsel for clauses, compliance for filings, investor relations for
transcript quotes, every employee for policy lines.

```
M = manual minutes per question        (measure at the partner)
V = minutes to verify one returned span against its pointer
Q = questions per week across all seats
C = loaded cost per hour

saved_hours_per_year = Q × (M − V) × 52 / 60
saved_cost_per_year  = saved_hours_per_year × C
risk_avoided         = tracked separately, never guessed
```

Illustrative only, not measured: `M=30`, `V=2`, `Q=1,000/week`, `C=$80/h` gives
about 24,300 hours and $1.94M per year. The saving is per question, so value
grows with adoption, not headcount.

**IP to own:** the universal evidence unit schema, the determinism manifest and
replay verifier, the gate set, the MCP surface, and the decision corpus with
tenant consent. Transformer, BM25, and embeddings are commodity. The repository
is `PRIVATE` on `origin` (verified with `gh repo view --json visibility`).

**Startup shape:** land one high-cost-of-error function with two or three design
partners, embed forward-deployed engineers, expand through MCP, price platform
plus ingest rather than per seat. One counter to carry: incumbents could bundle
this; they optimize for fluent answers while this optimizes for provability.

## 7. Free tier and the general case

**Strongest version:** give it away, fund it with ads, distribute as a proof
utility inside the document — paste a draft, get exact source sentences with
pointers and a replay trace. Students writing essays and professionals writing
memos have the same need.

**Blind spots worth designing for:**

- **Stopping rule** — deciding when there is enough evidence, not finding a quote.
- **Context collapse** — a verbatim sentence can mislead alone; store neighbors
  and check negation or conditionals.
- **Temporal validity** — carry source version and date in the pointer.
- **Negative evidence** — "no such policy" needs a coverage receipt, distinct
  from a failed search.
- **Inverted pipeline** — draft → claims → evidence → unsupported-claim report.
- **Unit economics** — cost per answered query must stay below ad revenue per
  query; the cheap-first ladder is the business model.
- **Ad trust boundary** — never place an ad adjacent to a citation.
- **Distribution** — live in the editor and the agent, not behind a new login.

**Build order:** universal unit with version and timestamp → context and
coverage gates on a golden set with published hallucination rate → FILES
adapters (PDF, text, HTML, then audio/video via transcripts) → claim-audit path
→ browser extension and MCP with ads outside the evidence panel → cost-per-query
gate. Ad-funded reach and auditable proof share the engine but not the
incentives; that is the risk to watch.

## 8. Credentials by modality

The deterministic core needs no keys. Only adapters and delivery need them.
What is already declared in `.env.example`: `LLM_API_KEY`, `GROQ_API_KEY`,
`NVIDIA_NIM_API_KEY`, `EXA_API_KEY`, `TAVILY_API_KEY`, `TURSO_DATABASE_URL`,
`TURSO_AUTH_TOKEN`. README also names `GEMINI_API_KEY`, but `.env.example` omits
it — a drift to fix when that path is used.

| Capability | Local, no key | Paid service and key |
|---|---|---|
| PDF text | `pdfjs-dist` / `unpdf` | Cloud OCR only for scanned PDFs |
| JPG / PNG OCR | Tesseract | Google Cloud Vision service account, AWS Textract keys, Azure Computer Vision key |
| Audio ASR | faster-whisper / whisper.cpp | `OPENAI_API_KEY`, `DEEPGRAM_API_KEY`, `ASSEMBLYAI_API_KEY` |
| Video MP4 | `ffmpeg` plus the ASR above | Same ASR; diarization via Deepgram or AssemblyAI |
| Web search | Direct fetch for known URLs | `EXA_API_KEY` or `TAVILY_API_KEY` (already declared); Brave Search key as alternative |
| Code repos | Local clone for public repos | GitHub PAT or GitLab token for private repos |
| Embeddings | Local model | `OPENAI_API_KEY`, `VOYAGE_API_KEY`, `COHERE_API_KEY` |
| LLM selection | Deterministic mock already in repo | Existing `LLM_API_KEY` / `GROQ_API_KEY` / `NVIDIA_NIM_API_KEY` / `GEMINI_API_KEY` |
| Storage | Local libSQL file | `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` (already declared) |
| Original artifacts | Local disk | S3 / R2 credentials for tenant object storage |
| B2B SSO | None | WorkOS, Clerk, or Auth0 keys when SSO and SCIM are needed |
| Free tier ads | None | Ad publisher account ID; never injected near a citation |
| Trial email | None | Resend or SendGrid key, optional |

Order of work: make every modality work locally first, add the paid adapter
only where local quality fails a golden-set test, and keep all keys server-side
in `apps/api`. No key enters `apps/web` or `apps/app`.

## 9. Owner decisions still open

- Wedge: legal/compliance or the "$15-an-Hour Expert" credential jobs.
- Free tier now, or B2B first with the free tier as a funnel.
- First formats: PDF and text, or PDF plus audio plus MP4.
- Is Next the sole web target, with Expo native-only?
- Which model revision is pinned in the first manifest?
- Tenancy, pricing, and which design partners measure `M` and `V`.

## 10. Sources

- MIT OCW 6.033 Computer System Engineering:
  <https://ocw.mit.edu/courses/6-033-computer-system-engineering-spring-2018/>
- Raschka, *Build a Large Language Model (From Scratch)*:
  <https://github.com/rasbt/LLMs-from-scratch>
- Model Context Protocol introduction:
  <https://modelcontextprotocol.io/docs/getting-started/intro>
- YC Requests for Startups, Winter 2027: <https://www.ycombinator.com/rfs>
- Stanford RegLab study:
  <https://law.stanford.edu/publications/hallucination-free-assessing-the-reliability-of-leading-ai-legal-research-tools/>
- Gartner Market Guide for AI Governance Platforms:
  <https://www.gartner.com/en/documents/7145930>
- Exa: <https://exa.ai/>

Unverified, not used as cited fact: Chip Huyen, *AI Engineering* (2025) and
Chris Fregly, *AI Systems Performance Engineering* (2025) — official pages
returned 404 and 403.
