# TinyTable — v1.0 Test Report

> Date: 2026-11-23 · Scope: web/ (the TinyTable app) · All results from this session's runs.

## Summary

| Layer | Suite | Result |
|---|---|---|
| Domain unit tests | web/src/lib/domain/*.test.ts (safety, agent, stages/billing/allergens) | PASS 42/42 |
| Data integrity | web/src/lib/domain/data.test.ts (live DB invariants + golden-path engine runs) | PASS 16/16 |
| Component tests | meal-card, source-badge (Testing Library) | PASS 6/6 |
| Type safety | tsc --noEmit (strict) | PASS 0 errors |
| Production build | next build — landing/app pages + 57 SSG recipe pages (69 total) | PASS |
| E2E (Playwright, prod build) | desktop funnel + mobile + API contracts | PASS 22/22 |

**Total: 64/64 automated tests + 22/22 E2E checks green.**

## Key invariants enforced by tests

### Safety engine (safety.test.ts)
- Honey blocked under 12m **even when the data row is mis-entered** (code-level backstop)
- Added salt under 12m; added sugar under 24m; caffeine (tea/coffee/chocolate) in range
- High-mercury fish (FDA avoid list) blocked at any age with cited message
- Juice under 12m; unknown ingredient ids block rather than guess
- Confirmed allergens hard-blocked by group; first-taste allergens warn, not block
- Choking: needs_processing foods only in purée/mash; age_shape_rule foods require the shape-safe-prep tag
- Rice rotation (arsenic/FDA) warning fires
- Id matching tolerates database variants (choc ~ chocolate) with an explicit exemption list (sugar snap peas are not added sugar)

### Recommendation agent (agent.test.ts)
- All 4 slots filled, no recipe twice in one day
- At most ONE brand-new allergen per day; ZERO new allergens while one is under observation (hard pool filter)
- Avoided allergens never appear in any pick; vegan/vegetarian/pescatarian/halal/kosher/gluten-free respected
- Variety: yesterday's same-slot recipe loses; rejected recipes get a 10-day cooldown
- Pantry coverage scoring; deterministic output (explainability + QA)
- Empty-slot fallback: if only same-day repeats remain, a repeat is served rather than an empty meal

### Live database (data.test.ts) — permanent content gate
- Unique food/recipe ids; every ingredient references an existing food
- **Every recipe passes the safety engine at both its min and max age** (no dead content ships)
- Stage field consistency; launch gate: at least 30 recipes, 5+ per stage, 9 allergen spotlights (actual: 57 recipes, 119 foods)
- Golden path: full-day plans for 6/9/12/18/24-month-olds and all 6 diet styles — no empty slots, no guardrail notes
- Week simulation: within-day uniqueness for 7 consecutive days; at least 9 distinct recipes

### E2E (web/scripts/e2e-walk.ts.mjs, production build)
- Funnel: landing → onboarding (all 5 steps, metric toggle) → plan generation → 4 meal cards → swap → allergen tracker (9 tiles) → recipe library → detail (live safety verdict) → pantry (Pro gate → unlocked after checkout) → mock checkout → Pro active
- Mobile 390×844: bottom nav visible, desktop nav hidden
- API contracts: under-4-month profile refused with 422 (US-04); free quota 402 after 1 plan; swaps never count against quota; Big-9-avoiding baby still gets a plan with zero allergen picks; checkout returns the simulated entitlement contract
- Zero console page errors

## v1.1 — Lunar Kitchen redesign verification

The full UI/UX was rebuilt (dark mission-control design system: Instrument
Serif + Geist Mono, aurora field, timeline Today rail, Big-9 orbit map,
agent terminal on landing). All suites re-run green after the redesign:
64/64 unit + component tests, tsc clean, production build, **22/22 E2E**
(same funnel + API contracts, updated selectors). Domain engine, data,
routes and safety behavior untouched — the redesign is purely presentational
plus interaction layout.

## v1.2 — Sunlit Nursery redesign verification

The Lunar Kitchen dark theme was replaced by a warm maternal design system
(Sunlit Nursery): oat/peach/sage/honey palette, Quicksand + Nunito type,
breathing motion, tactile buttons, allergen garden metaphor. All suites
re-run green: 64/64 unit + component tests, tsc clean, production build,
**22/22 E2E**. Domain engine, data, API and safety behavior untouched.

## v1.3 — User-story polish pass (US-01..39 audit)

Every story was re-checked against the live build; gaps were implemented and
verified in a real browser (not just by assertion):

**Implemented in this pass**
- US-10/13 — empty slots now carry a plain-English reason from the agent
  (`slotNotes`): the binding filter is found by relaxing constraints one at a
  time (approach → diet → safety → observation). Swap with no alternative
  keeps the original pick and explains why.
- US-11 — "Rejected" button per meal + Undo; rejection persists per plan day
  and feeds the 10-day cooldown.
- US-22 — observation window elapsed → banner asks for a verdict (cleared /
  reaction).
- US-23/24 — reaction log with a parent note + emergency-symptom copy; note
  shown on the tile and in the pediatrician summary; reacted groups are
  hard-blocked everywhere (existing engine behavior, now surfaced).
- US-15/19 — diet-style blocks shown distinctly from safety blocks with the
  exact reason ("it contains pork"); verbatim `shapeRule` sentences on recipe
  detail.
- US-18 — free "Can baby eat…?" lookup on the landing page (age band, allergen
  group, choking cut, note) — works without a profile.
- US-26 — Pro two-week scheduler (one new allergen every other day + cleared
  groups in maintenance rotation); free tier sees a blurred preview.
- US-29/30 — "Plan with these" CTA from pantry; consolidated, deduplicated
  shopping-gap list in the chosen unit system.
- US-33/34 — `Amount` renders preferred unit first and flips live; one-tap
  unit switcher on every recipe (no reload).
- US-35/36 — always-visible free quota chip; server returns **429** with
  `X-RateLimit-Reset` + `resetAt`; the upsell sheet names the reset time.
- US-37 — trial start stored; "N trial days left" in Settings.
- US-38 — "♥ Saved" filter on the library.
- US-39 — Print plan (one page, meals + reasons + safety notes) and
  pediatrician summary (profile, exposure history with dates/statuses/notes,
  avoided groups) as print-friendly windows.

**Bugs found by the audit and fixed**
- `/api/plan` date validation regex was missing `\d` escapes (never matched).
- Agent could call `scoreCandidates` with an empty pool when only same-day
  repeats remained (crash path) — now uses the non-empty fallback pool.
- Meal-card heading level h3 under h1 (heading-order skip) → h2.

**Accessibility / Web Interface Guidelines audit** (real browser, 15
page-viewport combos: 10 desktop + 5 mobile) — all clean:
- Palette retuned to WCAG AA: peach-deep 2.5→4.6:1, honey-deep, sage-deep,
  sky-deep, rose, ink-faint all ≥ 4.5:1 on their backgrounds; no
  white-on-light-peach text remains.
- Touch targets ≥ 36–40px: nav pills, Go Pro, filter pills, pantry chips,
  heart buttons, recipe title links, settings avatar.
- 13× `transition: all` → explicit property lists; `autoFocus` removed from
  modals (kept on the onboarding primary input); skip link added; dialog
  `overscroll-behavior`; `touch-action: manipulation`;
  `text-wrap: balance/pretty`; `tabular-nums` on amounts; inputs get
  `name`/`autoComplete`/`spellCheck`; `themeColor` metadata.
- Smallest text raised to 12px (labels) / 11px (source badges).
- No horizontal document scroll at 390px on any page.

**Results:** 71/71 unit + component tests · **27/27 E2E** (incl. lookup,
reject/undo, unit toggle, print window, 429 mapping) · tsc clean · build clean.

## Known limitations (documented, by design in v1)
- Server quota counter is in-memory (per-process); client-side usage is the primary meter, server is the backstop
- Checkout is simulated (Stripe-ready boundary in /api/checkout)
- 4–5-month-olds get sparse plans (early-allergen recipes only) — matches early-introduction guidance rather than full weaning
- LLM narration layer is env-gated (TINYTABLE_LLM_KEY) and can never change picks or safety notes