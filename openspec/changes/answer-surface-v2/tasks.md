## 1. Foundation & flags

- [x] 1.1 Done — `apps/app/lib/flags.ts` exports `ANSWER_SURFACE_V2` build-time constant, default `false`; flip is the owner's device-review gate (D11). Delta: legacy branch itself arrives with the 3.x/4.x/5.x work behind the flag.
- [x] 1.2 Done, with delta — `react-native-webview@14.0.1` + `katex@0.19.1` added; KaTeX CSS+fonts+JS ship as a generated, committed TS module (`apps/app/lib/katex-generated.ts`, script `apps/app/scripts/vendor-katex.mjs`, ~662KB) instead of `apps/app/assets/katex/`: a WebView `source={{html}}` cannot reach metro assets. Fonts inlined as base64 data URIs (~260K raw, 20 woff2); untouched `katex.min.js`. No runtime CDN; re-run script after any katex bump (hard-fails on dist-layout drift or a payload script/style tag).
- [x] 1.3 Done, with deltas — `<MathFragment>` (`components/math-fragment.tsx`, web sibling `math-fragment.web.tsx`); one measured fragment; inline HTML template (`lib/math-fragment-html.ts`); `fontScale` from `PixelRatio.getFontScale()` capped at 1.5× (D1); WebView-level `onError` AND page-reported `error` postMessage (katex `throwOnError`) both swap in the mono plain-TeX row with accessible label = raw TeX (D1). Deltas vs the letter: (a) measurement is one mechanism for iOS+Android — the page posts rendered height over the JS bridge after render (`size:<px>`, re-posted on window resize); `onContentSizeChange` is Android-only and absent from the public d.ts. (b) Web has no react-native-webview target; the web build renders the mono fallback row. (c) Fonts capped at 1.5× via code, not metro config — the 200% Dynamic Type device pass remains 6.3.
- [x] 1.4 Done, with delta — pure-TS vitest on the HTML builder (`lib/math-fragment-html.test.ts`, 8 assertions: JSON embedding, `</script>` breakout escape, displayMode flag, fontScale cap/bounds, no `url()`/`@import`/`<link`/network refs, `throwOnError` + postMessage contract, cappedFontScale guards). Delta vs the letter: no component tests — the repo has no RNTL (pure-TS vitest only), so the WebView component path is exercised only on device (6.x); stated here, not hidden.

## 2. Server — source blocks endpoint

- [x] 2.1 `apps/api/src/sanitize.ts` — `sanitize-html` with the allowlist from design D3 + payload-corpus tests (`<script>`, event handlers, iframes removed; `a[href]`/`img[src]` http/https only; relative rejected)
- [x] 2.2 `apps/api/src/blocks.ts` — derivation from raw markup to `{ paragraph | list | table | figure | heading }` blocks; stable ids `bN`; per-block char ranges carried
- [x] 2.3 `GET /api/sources/:id/blocks` (/api prefix convention; 404 honest miss) — Response with blocks + offset ranges; ETag; cache headers keyed `sourceId + sha(raw)`; tests incl. script-payload neutralization
- [x] 2.4 Append `## Amendment — 2026-11-14: additive blocks endpoint (GET /api/sources/:id/blocks)` to `proposal.md` (additive; existing `/sources` untouched)

## 3. Adaptive answer surface

- [x] 3.1 Done, behind the flag — `components/answer/sections.tsx`: one labeled section per decomposed sub-question in `results[]` (decompose) order; label = the sub-question verbatim (header role); sec-meta `<selected>/<candidates>` mono; sentence renders byte-identical (`{row.sentence}` raw into `<Text>`, never normalized); chip at sentence end. A sub-question whose candidates all failed renders an honest `Not in your sources.` stub (helper style) — v1 wording, owner sees it at the device review. Logic extracted to pure `lib/answer-sections.ts` (`sectionRows`, `densityOf`, `isNotFound`) — vitest pins order, byte-identity, absent→complex.
- [x] 3.2 Done, with delta — `components/answer/therefore-line.tsx`: ∴ line rendered only from `derived[].solution` (never empty — no solution → no line). Container carries `accessibilityLabel="therefore, <raw-TeX value>"` (raw TeX is the truthful value string; no LaTeX-to-speech exists app-side); ∴ glyph `accessibilityElementsHidden` + `importantForAccessibility="no-hide-descendants"`. Numbered steps: `derived-block.tsx` (complex → numbers `1..N` mono, `displayMode` KaTeX fragments; glyph hidden from AT). Delta vs the letter: no component tests — no RNTL in repo; render path device-gated (6.x).
- [x] 3.3 Done — density from `meta.mathComplexity` (added to `SelectResponse.meta`, optional `none|simple|complex`, additive); **absent → `complex`** (full 01A skeleton); `simple` → inline math, no numbering, no section chrome; `none` → quiet layout, nothing dropped. Server never emits the hint yet (`math_complexity` origin is a pending owner decision — v1 renders complex for every math answer, which is the D8 default). `sectionRows`/`densityOf` unit-tested.
- [x] 3.4 Done, with delta — `derived[]` consumed by `components/answer/derived-block.tsx`: checked → green check + accessible name `checked step`; failed → red error mark + `failed step` + the engine's short reason rendered under the step when the payload carries one (`DerivedStep.detail`, additive, ≤200 chars — engine now emits `detail` on solve/integrate back-check steps and on verified claims at claim level); unchecked → hollow-ring mark + `unchecked step`. COMPUTED blocks render under the verbatim label `COMPUTED — DERIVED, NOT FROM YOUR SOURCES` (mono, first element in reading order, `header` role) inside a separated layer-colored panel — no citation chrome anywhere in it, VoiceOver reads the label verbatim first. Verified blocks get hairline rule + `Steps` + mono `N/M CHECKED` meta. Citation chips are visually/semantically distinct from all engine marks (D10). `DerivedBlock.solution` (additive) feeds the ∴ line. Delta: UNVERIFIED has no rendered label of its own in v1 — the engine-degraded path ships the answer with no labels (design behavior); unchecked affordances carry the distinction.
- [ ] 3.5 Partially done, honestly — pure-TS vitest: section ordering, byte-identity, density absent→complex + explicit hints, not-found derivation, both complexity paths at the view-model level, flag-off branch untouched (no snapshot infra in repo). NOT done: component render tests (no RNTL) — steps render, ∴ label, density chrome, and flag-off rendering are verified only on device (6.x). Stays unticked until the device pass lands.

## 4. Evidence states

- [ ] 4.1 07A not-found state: header `Nothing in your sources answers this.` + up to 3 closest sources unselected, refs never auto-selected; retry affordance; zero synthesized sentences
- [ ] 4.2 08A subjective state: `FOR` / `AGAINST` tagged groups with per-side citation chips; missing side renders `no rebuttal in your sources`; no verdict pill rendered anywhere
- [ ] 4.3 a11y audit: computed chrome exposes no citation roles; not-found state passes VoiceOver order (header → rows → retry)

## 5. Source page

- [ ] 5.1 09A header anatomy: title, host, date, license, type; literal `unknown` for absent slots; order fixed
- [ ] 5.2 Native rendering of blocks from `/sources/:id/blocks`; in-memory cache keyed `sourceId + sha`; ETag revalidation
- [ ] 5.3 10B anchored scroll: offset→block map; chip tap scrolls in place; flash rule on target block; single-block fallback on split failure; 10A flag (default off)
- [ ] 5.4 11A navigator: `<position> of <count>`; prev/next over cited blocks only; wrap announced (first/last); not rendered for <2 citations
- [ ] 5.5 04C figure mirror: source page renders figure blocks from endpoint; answer figure chip lands on the figure block; 05A mono caption (number, license, host); `license unknown` when absent; 06C press-to-reveal derived tag with VoiceOver announcement
- [ ] 5.6 VoiceOver traversal = block order; link targets http/https open externally; blocks announced with roles (paragraph/heading/table/figure)

## 6. Verification & gates

- [ ] 6.1 vitest fixtures: response with and without `derived[]`; block-split failures; offset drift corpus
- [ ] 6.2 Screenshot review against `docs/mocks/2026-11-14-answer-structure/shot.png` and `docs/mocks/2026-11-14-math-figures-sources/shot.png` (documented diff; production never imports mocks)
- [ ] 6.3 VoiceOver + Dynamic Type 200% device pass (blocked: disk full — owner)
- [ ] 6.4 Maestro flows for answer surface + source page navigation/scroll (requires owner yes on the `.maestro` anchored-match fix)
- [ ] 6.5 Archive change after owner sign-off (`openspec archive answer-surface-v2`)
