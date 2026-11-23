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

## Known limitations (documented, by design in v1)
- Server quota counter is in-memory (per-process); client-side usage is the primary meter, server is the backstop
- Checkout is simulated (Stripe-ready boundary in /api/checkout)
- 4–5-month-olds get sparse plans (early-allergen recipes only) — matches early-introduction guidance rather than full weaning
- LLM narration layer is env-gated (TINYTABLE_LLM_KEY) and can never change picks or safety notes