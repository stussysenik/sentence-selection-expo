# Productization — from engine to revenue

Role: the commercial plan. `docs/product-thesis.md` owns the idea and the
market evidence; this file owns who buys, what they buy, what it costs, and
what must be true before the first invoice. Date: 2026-11-25.

## 1. What we sell

One sentence: **proof that a sentence came from a document, replayable later,
for any agent or human.**

Buyers do not pay for answers. They pay for the artifact they can hand to a
regulator, an auditor, or a board: the exact span, its pointer, and the reason
the engine accepted or rejected every candidate.

The product is the receipt. The answer is the demo.

## 2. The thesis claim

If this were a PhD, the defensible contribution is:

> Constraining the decoder to ID selection over a candidate set, plus a gate
> set that rejects anything without a lossless pointer, drives ungrounded
> output to zero on a published benchmark — while commercial legal research
> tools hallucinate more than 17% of the time despite "hallucination-free"
> claims (Stanford RegLab, *Hallucination-Free?*, June 2025, 22 J. Empirical
> Legal Stud. 216).

Supporting claims:

- **Replayability.** Every decision recomputes from stored events and a
  determinism manifest; a mismatch invalidates the answer. No prose fallback.
- **Pointer completeness.** No unit without a pointer. No pointer, no
  citation, no answer.
- **Measured, not asserted.** The golden set publishes a hallucination rate,
  a replay match rate, and a cost per answered query.

What would falsify it: a published benchmark where gate-constrained selection
produces the same or worse grounded-answer quality than prose generation at
equal cost. Run that benchmark before claiming the moat.

## 3. Who buys

Fortune 500 is a real market for this, but not as "better search." The buyer
is whoever signs off on a claim they cannot currently prove.

| Department | Pain | Artifact they need | Why they pay |
|---|---|---|---|
| General Counsel | Clause answers must survive litigation | Span plus page, offset, version | Discovery cost and sanctions risk |
| Compliance | "What does the policy say" across 40k documents | Policy line plus source version and date | Regulatory response deadlines |
| Corporate Secretary | Board packs quote the wrong line | Verbatim quote plus exact pointer | Board and audit exposure |
| Investor Relations | Earnings-call quotes get paraphrased | Transcript sentence plus timecode | Disclosure accuracy |
| Internal Audit | Sampling is manual and slow | Coverage receipt: what was checked, what was not | Audit opinion support |
| Procurement / Legal Ops | Contract review throughput | Clause plus bounding box | Cycle time and outside-counsel spend |

**Honest constraint:** a Fortune 500 does not buy v0.1 from a two-person team.
Procurement requires SOC 2 Type II, SSO and SCIM, a DPA, data residency, and a
pen test — six to twelve months of gate work. The realistic first revenue is
mid-market and boutique firms (200–2,000 employees, regulated, one department
with a named owner), and the Fortune 500 logo arrives later on the same
artifact.

## 4. The wedge

Land one function where a wrong sentence costs money, in one department, with
two or three design partners. Do not sell a platform.

Candidate wedges, ranked by how fast a pilot can prove value:

1. **Clause lookup inside a contract set.** Measurable in one week: manual
   minutes versus pointer-verified minutes.
2. **Policy Q&A across a compliance library.** Same measurement, larger corpus.
3. **Earnings transcript quotes for IR.** Small corpus, fast setup, visible to
   executives.
4. **Draft audit for internal memos.** The inverted path; strongest demo,
   weakest budget owner.

Pick one. The others are expansion, not the pitch.

## 5. Pilot offer

Ninety days, one department, one corpus, one function.

Deliverables:

- Ingest of the partner's corpus into evidence units with pointers.
- The workbench, pointed at their documents, with honest empty and rejection
  states.
- A measured before/after on `M` (manual minutes per question) and `V`
  (minutes to verify one returned span), using the formula at
  `docs/product-thesis.md:181`.
- A replay report: N answers recomputed, match rate, mismatches explained.
- A written cost per answered query.

Price: **$2,000–5,000 per month** for the pilot (estimate, not measured).
The pilot exists to produce the ROI number, not revenue.

Exit criteria: the partner can state a dollar figure for saved hours and will
name the department that pays for year two.

## 6. Pricing after the pilot

Platform fee plus metered verification, not per seat.

- **Platform:** $2,000–4,000 per month per tenant (estimate).
- **Verification:** metered per 1,000 pointer-verified citations, with a
  committed floor.
- **Ingest:** metered per 1,000 pages or per transcript hour, because ASR and
  OCR dominate cost (`docs/product-thesis.md:114`).
- **Enterprise:** SSO, residency, dedicated tenancy, audit export — quoted.

Target ACV: **$50,000–150,000** (estimate). Five to ten logos is a business;
virality is not the plan, because the buyer is an institution.

Why not per seat: value scales with questions answered, not headcount. Per-seat
pricing punishes the exact behavior the product rewards.

## 7. First ten logos

Categories, not commitments — naming real companies as pipeline would be
fiction.

1. AmLaw 100 firm, knowledge-management partner (clause lookup).
2. AmLaw 200 firm, litigation support (discovery quotes).
3. Boutique regulatory practice (policy lines).
4. Mid-market insurer, claims legal (policy wording).
5. Specialty pharma, regulatory affairs (label and filing quotes).
6. Medical-device maker, quality and regulatory (procedure lines).
7. Regional bank, compliance (policy Q&A).
8. Energy utility, regulatory filings (testimony quotes).
9. Big Four audit practice, evidence sampling (coverage receipts).
10. Public company IR team (transcript quotes).

Each is one department, one corpus, one measurable function. Expansion is a
second department, never a second product.

## 8. What must be true before the first invoice

In order:

1. **Golden set with a published hallucination rate.** Without a number there
   is no claim, only a demo.
2. **Replay verifier green on the golden set.** This is the artifact risk and
   compliance sign.
3. **One adapter family with pointers (PDF plus text).** No pointer, no
   citation, no sale. Audio and video follow only after PDF passes.
4. **Tenancy and SSO.** A one-way door; needs an owner decision and a vendor
   (WorkOS, Clerk, or Auth0 per `docs/product-thesis.md:250`).
5. **Cost per answered query, measured.** The margin story lives here.
6. **A launchable web surface with real upload.** Today the upload is a
   fixture (`apps/web/components/upload-client.tsx`); nothing can be ingested.

## 9. Competitive counter

Harvey, Hebbia, Lexis+AI, and Thomson Reuters sell grounded answers to the
same buyers. They optimize for fluent output; this optimizes for provability.
That difference lands with risk and compliance, not with the partner who wants
speed — so the first meeting is with the person who owns the downside, not the
person who owns the deadline.

The second counter: incumbents can bundle. The defense is the replay artifact
and the decision corpus with tenant consent, not model quality.

## 10. Ninety-day plan

| Window | Work | Evidence it landed |
|---|---|---|
| Days 1–14 | Golden set, gate suite, published rate | A number in the README |
| Days 15–30 | Replay verifier over the golden set | Match rate, mismatches explained |
| Days 31–45 | Real upload: PDF and text adapters, pointers | A file ingested end to end |
| Days 46–60 | Launchable web surface, public URL | A stranger completes a query |
| Days 61–75 | Two design-partner pilots signed | Signed pilot agreements |
| Days 76–90 | Measure `M`, `V`, cost per query | A dollar figure per partner |

## Open owner decisions

- Wedge: clause lookup, policy Q&A, or IR quotes.
- First formats: PDF plus text, or PDF plus audio.
- Tenancy and SSO vendor, and when to pay for SOC 2.
- Whether the free tier ships before the first paying pilot.
- Which model revision is pinned in the first manifest.
