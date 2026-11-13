# Empty History — design answer

Charter: deliverable = this answer + `mock.html`/`shot.png`; production moves only after the owner's yes. A zero-state for the saved-runs list; never fabricates a run.

**Verdict.** Calm editorial zero-state on the repo's Carbon-White roles — no centered hero, no illustration page. Left-set column at the 20pt gutter, optically centered, ink-on-paper, hairlines only, one accent spent once. Linear's restraint, Stripe's honesty, the product's own mechanism as the teaching device.

**Layout** (390×844). 48pt masthead, back chevron only. Column top→bottom: glyph (104pt) → kicker → headline → sub → hairline-ruled PREVIEW ghost row → fixed bottom action. Whitespace groups; no cards or shadows. Ghost row `accessibilityElementsHidden` — teaching, never tappable.

**Type** (house tokens, no new family). Kicker `SAVED RUNS`: mono 10pt, +1.6, muted. Headline `Nothing kept yet.`: sans 24/29, 600, −0.2, #000000. Sub: 14/21, #6B6B6B. Ghost title: 14/20 #6B6B6B (5.7:1). Ghost meta/labels: mono 10pt. Action: 14/600, sentence case (drops caps; invariant unchanged).

**Color** — existing tokens only: paper #FFFFFF, ink #000000, muted #6B6B6B, line #D8D8D8, wash #F2F2F2 (press), blue #0F62FE. One accent, one use: the kept-sentence dash. Grey does the rest. Squint and grey-swap hold.

**Spacing** — 4/8/12/16/20/28/32: glyph→kicker 20; kicker→headline 10; headline→sub 8; sub→PREVIEW 28; label→row 8; preview note 6; action bar 12/16/28.

**States.** Empty (this). Loading: three 64pt skeletons mirroring real rows (spec). Error: 3pt #DA1E28 rule, `Couldn't load past threads`, 48pt Retry (spec). Ready: list. Reduced-motion: dash static. Pressed: #F2F2F2 within 70ms. Focus-visible: 2pt #0F62FE ring, 2pt offset.

**Copy.** Headline `Nothing kept yet.` Sub `Kept sentences collect here — each one with its source, exact offsets, and the moment you kept it.` Preview caption `PREVIEW` / `This is what a saved run looks like.` CTA `New thread`. No invented counts or latency; the preview row (`What vitamin does pomegranate include the most?` / `2 SELECTED · 1 SOURCE`) is the README's illustrative run, labeled PREVIEW — never rendered as real.

**CTA.** Exactly one action, fixed above the safe area (hard spec: reachable with an empty list): full-width ink, 48pt, radius 2, paper text `New thread`. No second in-body button — the bar is the action. Light haptic on press.

**Motion.** One moment: the kept-sentence dash sweeps left→right, 520ms `cubic-bezier(0.2,0,0,1)`, after 220ms settle. Reduced motion → static. Nothing loops; nothing else animates.

**Icons.** Zero dependencies: one drawn glyph — 1.25pt document outline, two grey candidate lines, one 3.5pt blue kept-sentence dash. The glyph teaches the run's anatomy, not decoration; it stays or goes by R9.

**A11y.** VoiceOver: `History, empty. Nothing kept yet. New thread button.` Ink 21:1, muted 5.7:1, paper-on-ink 21:1. Ghost row hidden from AT; focus order follows visual order.

**Rejected paths.** Centered hero + two CTAs; celebratory illustration (R9); body-level primary button (duplicates the mandated bar); unlabeled sample row (R7); second accent, dark re-skin (R11).

**Undo.** Delete `docs/mocks/2026-11-13-history-empty/`.
