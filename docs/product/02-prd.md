# TinyTable — Product Requirements Document (PRD)

> Doc: `docs/product/02-prd.md` · Version: v1.0 · Date: 2026-11-23 · Status: Approved-for-build
> Builds on: [01-market-research.md](01-market-research.md) (cited as §1–§6). Engineering ground truth this PRD must not contradict: `web/src/lib/domain/types.ts`, `safety.ts`, `agent.ts`, `stages.ts`, `allergens.ts`, `web/src/data/foods.ts` (64 foods), `web/src/data/recipes.ts` (15 recipes at PRD date).

---

## 1. Product Overview

### 1.1 Problem
Parents starting solids (6–24 months) face contradictory advice from Instagram, pediatricians, grandmothers, and Reddit, and they fail in two ways:

1. **Safety anxiety.** Honey before 12m, added salt, added sugar before 24m, choking shapes (whole grapes, raw carrot), Big-9 allergens, heavy metals in rice. No incumbent screens *each recommended meal* against these rules; parents self-audit every recipe (§2, §4).
2. **Daily decision fatigue.** "What do I feed her *today*?" at 6 a.m. Competitors are static: Solid Starts is a superb but US-centric database with a fixed progression; Annabel Karmel is a library with manual planners; Huckleberry doesn't personalize food at all (§2). None regenerates today's plan from what the baby ate, reacted to, or what's in the pantry.

### 1.2 Solution
**TinyTable** is a no-install, English-first web agent that plans a baby's meals for today. A **safety engine runs before the recommender and again as a guardrail on every final pick**; recommendations are deterministic and explainable (every pick carries a one-sentence "why"); an optional LLM layer may only rewrite words, never picks. Personalization: birth-date age in months, 4 feeding stages (6–24m+), feeding approach (puree/BLW/mixed), diet styles, likes/dislikes, allergen exposure tracking with reaction logging that adjusts future picks, and a "cook what you have" pantry mode. Dual units (US customary default, metric toggle) from day one; markets US → UK/EU/AU.

### 1.3 Positioning statement
For anxious first-time parents in English-speaking markets, **TinyTable is a guardrailed web agent that decides today's baby meals** — unlike Solid Starts (a static, US-centric database) or generic recipe apps, every pick is screened twice against AAP/NHS/FDA-sourced redlines, explains itself in one sentence, and adapts to reactions, preferences, and the contents of your pantry.

### 1.4 Target markets
US at launch; UK/EU and AU fast-follow (same codebase, locale packs — §5). English-first, dual units mandatory day one because "US-only units" is a recurring UK complaint against the category leader (§5).

### 1.5 Personas

| | **Anxious First-Timer Ava** | **BLW Believer Bella** | **Allergy-Alert Aaron** |
|---|---|---|---|
| Context | US, first baby, 6 mo, spoon-feeding purées | UK, second baby, 7.5 mo, baby-led weaning, metric | US, 11 mo, older sibling has egg + peanut allergy |
| Goals | Know each meal is safe; a plan she can follow without researching | Finger-food recipes with safe shapes; NHS-aligned guidance; grams not ounces | Never recommend egg or peanut; track the other 7 allergens; show the pediatrician what's been tried |
| Frustrations | Conflicting Google results; terror of choking and allergies; wasted batches of rejected purées | US-centric apps (units, foods, guidance); "BLW is dangerous" framing; no shape guidance per food | Apps that list allergens but still recommend them; no audit trail of introductions |
| JTBD | "When I'm deciding what to feed my baby today, help me pick something safe, age-appropriate and easy, so I can stop worrying and enjoy mealtime." | "When I plan this week's finger foods, give me BLW-safe shapes in metric units, so I can trust it without converting." | "When I feed my baby around known family allergies, screen every meal and log what's been introduced, so I can prove to the pediatrician what he's tolerated." |
| Willingness to pay | Moderate — ~$60–80/yr if trust is earned in week 1 (trial converts her) | Low–moderate — £4–5/mo ceiling (Karmel anchor, §3); converts on metric + NHS badges | High — $100+/yr without blinking; the pediatrician-summary export is his trigger |

---

## 2. Goals & Non-Goals

**v1 = launch scope; v2 = post-validation.**

### Goals (v1)
1. **G1 — Trustworthy daily plans.** A parent goes from landing page → first plan in **< 3 minutes**, and every pick passes the two-pass safety engine.
2. **G2 — Safety as the wedge.** Per-recipe verdicts with source badges (AAP/NHS/FDA/WHO/LEAP) on 100% of recipe surfaces; 0 unsafe escapes (test-enforced).
3. **G3 — Working freemium funnel.** Free tier delivers real value (1 plan/day, browsing, safety lookups); Pro at **$12.99/mo / $79.99/yr, 7-day trial** converts ≥ 8% of activated users to trial (§5).
4. **G4 — Reactive personalization.** Reaction logging changes the next plan; pantry mode changes today's plan; same inputs always yield the same plan (explainability + QA).
5. **G5 — Multi-market ready.** Dual units, UTC-safe date math, market-neutral food naming.

### Non-goals (v1)
- No native app, no push notifications, no email digests (v2).
- No server-side accounts; all state in **localStorage** (v2: accounts + sync, GDPR export).
- No real payment processing — **mock checkout** behind a Stripe-ready boundary (v1.1: Stripe).
- No growth/weight/sleep tracking, no medical diagnosis or advice, no telehealth.
- No community/UGC, no recipe authoring by users.
- No free-form AI chat; LLM narration is optional, env-gated, and pick-preserving.
- No non-English locales (v2).

---

## 3. Feature Requirements

Priorities: **P0** launch blocker · **P1** in v1 · **P2** roadmap. Routes: `/`, `/onboarding`, `/today`, `/recipes`, `/recipes/[id]`, `/allergens`, `/pantry`, `/pricing`, `/settings`.

| ID | Feature | Priority | Route(s) |
|---|---|---|---|
| FR-01 | Onboarding wizard & baby profile | P0 | /onboarding |
| FR-02 | Daily plan generation (agent + quota) | P0 | /today · POST /api/plan |
| FR-03 | Meal swap & regeneration | P0 | /today |
| FR-04 | Safety screening & source badges | P0 | /today, /recipes, /recipes/[id] |
| FR-05 | Allergen tracker & introduction scheduler | P0 | /allergens |
| FR-06 | Reaction logging & auto-exclusion | P0 | /allergens, /today |
| FR-07 | Pantry mode | P1 (Pro) | /pantry, /today |
| FR-08 | Recipe browsing, filtering & search | P0 | /, /recipes, /recipes/[id] |
| FR-09 | Freemium quota & mock checkout | P0 | /pricing, /today |
| FR-10 | Units toggle (US ⇄ metric) | P0 | /settings, everywhere |
| FR-11 | Consent & disclaimers | P0 | /onboarding, global |
| FR-12 | Share / print / pediatrician export | P2 (Pro, v1.1) | /today |

### FR-01 — Onboarding wizard & baby profile (P0, /onboarding)
A 6-step wizard: (1) consent & disclaimer, (2) baby name + birth date, (3) feeding approach, (4) diet style, (5) allergens to avoid, (6) units. Writes a `BabyProfile` (types.ts) to localStorage and routes to /today.
**Acceptance criteria**
- AC1: Completing the wizard persists profile fields exactly per `BabyProfile` and redirects to /today within one click of the last step; total median time < 2 min.
- AC2: Birth date in the future is rejected inline ("Birth date can't be in the future") and blocks Next until fixed.
- AC3: Age is computed in **completed months** (UTC-safe, per `ageInMonths`); the current stage (1–4) is displayed with its blurb.
- AC4: Baby **< 4 months** → wizard ends on an education screen (readiness signs, WHO/NHS links); plan generation is disabled; recipe browsing remains available.
- AC5: Baby **> 24 months** → plans continue in Stage 4 "Toddler Table" with a notice that TinyTable's curriculum targets 6–24m.
- AC6: Each step is skippable except birth date + consent; defaults are sensible (puree, no restrictions, US units).

### FR-02 — Daily plan generation (P0, /today via POST /api/plan)
Server route runs the deterministic agent (`generatePlan`): filter (slot, approach, diet style, safety) → score (iron, variety, taste, allergen priority, pantry, speed) → select (no recipe twice/day, ≤ 1 new allergen/day) → guardrail re-check.
**Acceptance criteria**
- AC1: Plan contains breakfast/lunch/dinner/snack; each pick shows recipe name, one-sentence reason, safety notes, and a "first X taste" badge when it introduces an allergen.
- AC2: While any allergen group is `observing` (2-day window), **no new allergen is introduced** in any slot; after a new allergen is introduced in a slot, remaining slots prefer already-tried groups.
- AC3: If no candidate passes safety for a slot, the slot renders **empty with a plain-English explanation** — never an unsafe fill.
- AC4: Identical (profile, date, history, exposures, pantry) always yields an identical plan — verified by a Vitest golden test.
- AC5: The day summary line states stage, iron-rich meal count, and any first-taste.
- AC6: Generation is rejected with HTTP 429 when the free quota (FR-09) is exhausted.

### FR-03 — Meal swap & regeneration (P0, /today)
**Acceptance criteria**
- AC1: Every filled slot has a Swap action; swapping re-runs the pipeline for that slot only, excluding the outgoing recipe (`swapSlot`).
- AC2: The new pick shows its own reason + safety notes; the old pick is never re-offered for that slot in that request.
- AC3: Free tier: 2 swaps per generated plan; Pro: unlimited. Exhausting swaps shows the paywall sheet, not a dead end.
- AC4: If no safe alternative exists for a slot, the UI says so explicitly and suggests which filter is binding (e.g., diet style), and never displays an unsafe option.

### FR-04 — Safety screening & source badges (P0, /today, /recipes, /recipes/[id])
**Acceptance criteria**
- AC1: Every recipe card and detail shows a verdict chip for *this baby*: **Safe** / **Warning** (e.g., first allergen taste, rice rotation) / **Not for [baby] yet** with the human-readable rule message and violation code.
- AC2: Every redline message carries a **source badge** — AAP, NHS Start4life, FDA, WHO, or LEAP/NIAID — each linking to the source hub (§4.3).
- AC3: Recipes containing rice/rice cereal for a baby < 24m always show the FDA Closer-to-Zero rotation warning.
- AC4: Choking-hazard foods display their exact `shapeRule` text (e.g., grapes quartered lengthwise) whenever the recipe texture isn't purée/mash.
- AC5: Safety lookups are **free forever** — a logged-out visitor on /recipes/[id] sees generic age-based screening; a profile adds personalization.
- AC6: The full verdict (codes + messages + warnings) is included in the /api/plan response for every pick.

### FR-05 — Allergen tracker & introduction scheduler (P0, /allergens)
**Acceptance criteria**
- AC1: A 9-tile board (milk, egg, peanut, tree nut, wheat, soy, sesame, fish, shellfish) shows each group's state: untried / observing / cleared / reacted / avoided, with a countdown during observation.
- AC2: The board recommends the **next to introduce** using the evidence priority peanut → egg → milk → wheat → soy → sesame → fish → tree nut → shellfish (`nextToIntroduce`), and links a spotlight "first taste" recipe when one exists.
- AC3: Marking a taste sets status `observing` with the first-tried date; after the window elapses without reaction the parent confirms `cleared`.
- AC4: The board is free; the **Pro scheduler** (multi-week introduction timeline with maintenance-exposure cadence, 2–3×/week per LEAP) is gated.
- AC5: "Avoided" groups (from profile) render distinctly and are excluded from recommendations everywhere.

### FR-06 — Reaction logging & auto-exclusion (P0, /allergens, /today)
**Acceptance criteria**
- AC1: During (or after) observation the parent can log a reaction with date + free-text note; status becomes `reacted`.
- AC2: A logged reaction **immediately** adds the group to the effective avoid set — current plan, recipe verdicts, pantry suggestions, and the scheduler all reflect it without a page reload beyond normal state refresh.
- AC3: Severe-symptom copy on the reaction form directs to emergency services; the form repeats the "educational, not medical advice" disclaimer.
- AC4: Existing plans regenerate to exclude the reacted group on the next generation; Pro users get one-click reaction-adjusted regeneration of the current plan.
- AC5: Reaction data is never deletable silently — a confirm dialog explains the safety implication of removing it.

### FR-07 — Pantry mode (P1, Pro, /pantry, /today)
**Acceptance criteria**
- AC1: Parents multi-select foods they have from the 64-food database (searchable, category-grouped); selection persists in localStorage.
- AC2: "Plan from my pantry" generates a plan where scoring rewards pantry coverage; each pick's reason mentions how many pantry items it uses (`uses 3 things you already have`).
- AC3: Each pick shows a "missing 1 item" gap list; a consolidated shopping-gap view exists on /pantry.
- AC4: Safety rules apply identically in pantry mode — pantry presence never overrides a redline.

### FR-08 — Recipe browsing, filtering & search (P0, /, /recipes, /recipes/[id])
**Acceptance criteria**
- AC1: /recipes lists all recipes with name, stage badge, texture, time, and the personal safety chip; filters: stage, texture, feeding approach, diet style, allergen (contains/avoids), ≤ 15 min, iron-rich, freezer-friendly.
- AC2: Free-text search matches recipe names and ingredient food names; results update in < 200 ms client-side.
- AC3: Recipe detail shows both unit strings for every ingredient (US primary by default, metric in parentheses), steps, BLW-shape tips, batch size, storage, nutrition per serving, source note, and the personal verdict.
- AC4: The landing page `/` carries the marketing pitch plus a "Can baby eat X?" lookup entry (SEO wedge, §8) that deep-links to /recipes/[id] or filtered /recipes.
- AC5: Empty filter combinations show helpful guidance ("No Stage-1 vegan dinners — try loosening texture"), not a blank page.

### FR-09 — Freemium quota & mock checkout (P0, /pricing, /today)
**Acceptance criteria**
- AC1: Free tier: **1 plan generation per UTC day**, 2 swaps per plan, unlimited recipe browsing, safety lookups, allergen tracking, reaction logging.
- AC2: Pro — **$12.99/mo or $79.99/yr, 7-day free trial** — unlocks unlimited generations/regenerations/swaps, the allergen scheduler, pantry mode, week view, printable plan + pediatrician summary, favorites.
- AC3: Quota state is visible on /today ("1 of 1 plan used today · resets 00:00 UTC") and enforced server-side in /api/plan (429 + `X-RateLimit-Reset`).
- AC4: /pricing shows the tier comparison (§5.1) and a mock checkout clearly labeled **Demo — no card charged**; the checkout boundary is a single adapter so Stripe can drop in without UI changes.
- AC5: Upgrading persists entitlement in localStorage (v1) and immediately un-gates Pro features; the trial records its start date and shows days remaining.

### FR-10 — Units toggle (P0, /settings, everywhere)
**Acceptance criteria**
- AC1: Units default to US customary; toggling to metric (in /settings or any recipe detail) swaps the **primary** amount everywhere instantly, with the other unit kept in parentheses.
- AC2: The preference persists per profile (`units: "us" | "metric"`) and applies to plan cards, recipe lists, and print output.
- AC3: Toggling mid-session does **not** trigger regeneration and does not alter picks — units are presentation-only.

### FR-11 — Consent & disclaimers (P0, /onboarding, global)
**Acceptance criteria**
- AC1: Onboarding step 1 shows the parental-consent notice and requires explicit acknowledgment before profile creation (checkbox, not a passive link).
- AC2: The persistent footer carries: "TinyTable offers educational information, not medical advice. Always consult your pediatrician." on every page.
- AC3: No third-party trackers or analytics cookies ship in v1; first-party event counters only.
- AC4: /settings offers "clear all my data" (localStorage wipe) with confirmation, and states plainly that data never leaves the device in v1.

### FR-12 — Share / print / pediatrician export (P2, Pro, v1.1 — /today)
**Acceptance criteria**
- AC1: Print stylesheet renders the day plan (meals, reasons, safety notes, allergen badges) legibly on one A4/Letter page.
- AC2: "Pediatrician summary" exports baby profile, exposure board (with dates/statuses), logged reactions, and avoided groups as a printable/PDF view.
- AC3: Shareable read-only plan cards are v2; v1.1 ships print/PDF only.

---

## 4. Safety & Compliance Requirements (the trust wedge)

### 4.1 Hard redlines (enforced in code, not just data — `safety.ts`)
| Violation code | Rule | Source badge |
|---|---|---|
| `honey_under_12m` | No honey before 12 months (infant botulism) | FDA / AAP |
| `added_salt_under_12m` | No added salt (< 12m) incl. soy sauce, stock, bacon, ham, sausage, deli meat | NHS / AAP |
| `added_sugar_under_24m` | No added sugar before 24 months | AAP |
| `caffeine` | No caffeine (tea, coffee, chocolate, matcha) through 24m | AAP / FDA |
| `juice_under_12m` | No juice before 12 months | AAP |
| `always_forbidden` | Never: alcohol (incl. cooking wine, vanilla extract), high-mercury fish (shark, swordfish, king mackerel, tilefish, bigeye tuna, orange roughy, marlin), raw fish/egg, unpasteurized milk/cheese, raw sprouts | FDA |
| `recipe_age_out_of_range` | Recipe outside baby's age window | TinyTable curriculum |
| `food_under_min_age` | Ingredient below its minimum age | AAP / NHS |
| `allergen_match` | Ingredient in a confirmed/suspected avoid group | TinyTable engine |
| `choking_needs_processing` | Hazard food (raw carrot, whole peas, nuts) in a non-puréed texture | NHS / AAP |
| `choking_shape_rule` | Shape-ruled food (grapes, cherry tomatoes) without its safe cut | NHS |
| `unknown_ingredient` | Ingredient missing from the database — blocked pending review | TinyTable engine |

Warn-level (non-blocking): first allergen taste ("start small, ½ tsp, early in the day"), rice rotation (FDA Closer-to-Zero arsenic advice < 24m), and active-reaction reminders.

### 4.2 Two-pass enforcement
Pass 1 filters the candidate pool **before** scoring; Pass 2 re-checks every final pick (guardrail). If a pick fails Pass 2 it is replaced or the slot is left empty — never filled unsafely. Both passes are covered by the Vitest suite; **0 unsafe escapes is a launch gate**.

### 4.3 Source badge system
Each badge = label + one-line claim + outbound link: **AAP** (aap.org), **NHS Start4life** (nhs.uk/start4life), **FDA** (fda.gov — Closer to Zero pages for metals), **WHO** (who.int — complementary feeding ~6 months), **LEAP/NIAID** (early peanut introduction). Rules: every redline message cites ≥ 1 badge; badges render on recipe details, plan safety notes, and education screens; the LLM narration layer may **never** remove or alter a badge or safety message.

### 4.4 Disclaimers & consent copy
- Consent (onboarding step 1): *"I'm the parent or legal guardian of this child and consent to TinyTable storing this profile on my device to personalize educational meal ideas."*
- Footer (all pages): *"Educational information — not medical advice. Always check with your pediatrician, especially for allergies and feeding concerns."*
- Reaction form: *"If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now."*
- Under-4-months education screen cites WHO/NHS "around 6 months" readiness signs.

### 4.5 Data & privacy (COPPA/GDPR-aware)
v1 stores everything in localStorage on the parent's device; no accounts, no third-party trackers, no ad SDKs (§5 research). The product is parent-operated, but child-related fields are treated as sensitive: minimal PII (first name only, optional), explicit consent at onboarding, one-click local wipe in /settings. Server-side accounts + GDPR export/delete arrive in v2 with the same consent posture.

---

## 5. Monetization & Pricing

### 5.1 Tiers (price cluster validated in §3)
| | **Free** | **Pro — $12.99/mo · $79.99/yr · 7-day trial** |
|---|---|---|
| Onboarding + profile | ✓ | ✓ |
| Daily plan | 1 generation/day, 2 swaps/plan | Unlimited generations, regenerations, swaps |
| Recipes + safety lookups | Unlimited | Unlimited |
| Allergen tracker + reaction logging | ✓ (safety is never paywalled) | ✓ |
| Introduction scheduler (timeline) | — | ✓ |
| Reaction-adjusted instant regeneration | next-day | one-click |
| Pantry mode | — | ✓ |
| Week view | — | ✓ |
| Print / export / pediatrician summary | — | ✓ (v1.1) |
| Favorites | — | ✓ |

### 5.2 Conversion funnel hypotheses
1. **Visit → onboarding start ≥ 40%** — driven by the "Can baby eat X?" SEO entry and a plan-preview hero.
2. **Onboarding start → first plan ≥ 80%** — wizard ≤ 6 steps, no signup (device-local).
3. **First-week actives → trial ≥ 8%** — paywall hits at the moment of proven value: second plan attempt, swap #3, or scheduler peek; 7-day trial is the category norm (§3).
4. **Trial → paid ≥ 40%** — the pediatrician summary + pantry mode are the retention hooks that justify $79.99/yr ("one replaced delivery meal per month pays for the year" — §3 anchor).
5. **Annual : monthly mix ≥ 60 : 40** — annual framed first with savings callout.

### 5.3 Packaging roadmap
Gift subscriptions (v1.1, a proven Solid Starts channel, §3); family/multiples profiles (v2); team/clinic licensing (explore post-v2).

---

## 6. UX Principles & Design System

**Principles:** (1) *Safety first, and visibly* — verdict chips above the fold on every food surface; (2) *Calm, not clinical* — a warm editorial voice, never fear-based; (3) *Explain every pick* — one-sentence reasons, always; (4) *Fast at 6 a.m.* — one-handed mobile use, < 2.5 s LCP, offline-tolerant plan view; (5) *Honest paywall* — free tier is genuinely useful, Pro gates convenience; (6) *No dead ends* — every empty state teaches or upsells.

**Design system — "warm editorial":** **Fraunces** for display headings; **Karla** for body/UI. Palette: cream background `#FAF3E7`, forest-green primary `#2F5D46`, clay/terracotta accent `#C96F4A`, soft ink `#2B2622`. Generous radii (16–24 px cards, pill chips), playful sticker-style badges for allergens/stages (slight rotation, sticker border), 1px warm hairlines instead of shadows. Desktop: 3-column day plan + sticky sidebar; mobile: stacked cards, bottom tab bar. Motion: staggered card reveals (60–120 ms offsets), gentle hover lifts (2 px), 200 ms easing — no layout-shifting animation, all wrapped in `prefers-reduced-motion` guards.

---

## 7. Success Metrics

| Metric | Definition | v1 target |
|---|---|---|
| Activation | % of onboarding starters with a generated plan; TTFP | ≥ 80%; median < 3 min |
| **W4 (north star)** | Weekly active planners: generated **and** logged ≥ 1 served meal on ≥ 4 distinct days in a week | ≥ 15% of week-1 actives |
| Free → trial | % of activated users starting trial within 14 days | ≥ 8% |
| Trial → paid | % of trials converting before/at day 7 | ≥ 40% |
| Retention | D30 / D90 return-visit rate | ≥ 25% / ≥ 15% |
| Safety KPIs | Unsafe-escape count (must be **0**, test-enforced); safety-block rate regression (≤ 5% relative per release); disclaimer footer coverage 100% of page views; reaction → exclusion latency < 1 s | 0 / ≤5% / 100% / < 1 s |
| Performance | LCP p75 < 2.5 s on /today; plan generation p95 < 800 ms server time | ✓ |

W4 caveat: with device-local v1 data, retention/W4 are measured via first-party, non-identifying counters; absolute numbers are directional until v2 accounts.

---

## 8. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Medical liability (missed risk, allergic reaction) | Severe — trust + legal | Two-pass engine with code-level backstops independent of data entries; 0-escape test gate; conservative copy ("educational, not medical advice"); emergency copy on reaction flows; pediatrician-review board as v1.1 roadmap item (§6 implications) |
| Content depth (15 recipes today) | Plans repeat; churn | Launch gate: ≥ 30 recipes, every stage ≥ 5, every meal slot ≥ 3 per stage; variety penalty already in scorer; "empty slot teaches" UX |
| LLM misuse / hallucinated safety claims | Severe | LLM is narration-only behind an adapter (env-gated); type boundary returns words, not picks; e2e test asserts picks + badges unchanged with LLM on/off; badges are template-rendered, never model-generated |
| Incumbent response (Solid Starts adds reactive planning) | Medium | Speed + wedge focus: web-first SEO ("can baby eat X"), dual units day one, pantry economics vs $3.59–6.49/meal D2C (§2–§3); our moat is the guardrail engine, not content volume |
| SEO strategy execution | Medium | Programmatic food-safety pages from the 64-food database; shareable plan cards (v1.1) for r/BabyLedWeaning-class communities; structured data (FAQ/HowTo) on recipe pages |
| Regulatory drift (FDA levels, AAP updates) | Medium | Versioned rules file with source URLs + "last reviewed" dates; quarterly compliance review on the calendar at launch |

---

## 9. Technical Architecture Summary

- **Next.js 16 App Router** full-stack (SSR landing/recipes for SEO; client app for /today).
- **Pure-TS domain engine** (`web/src/lib/domain/*`) with zero framework imports: types, safety, stages, allergens, agent — all unit-testable, deterministic (date-seeded variety hash).
- **Server route `POST /api/plan`** runs the agent + enforces free quota (429 + reset header); client persists plans/history/exposures in **localStorage (v1)**.
- **LLM adapter optional via env** (`LLM_ENABLED`): receives the finished `AgentOutput` and may rewrite `reason`/`summary` strings only — the interface makes it structurally unable to change `recipeId` picks, safety notes, or badges.
- **Vitest suite**: safety golden tests (every redline code), determinism tests, agent constraint tests (≤ 1 new allergen/day), quota e2e.
- **Deploy: Vercel** (edge CDN, zero-config); no database in v1.

## 10. Release Plan — v1.0 Launch Checklist

**Content:** ☐ ≥ 30 recipes, stage coverage ≥ 5 per stage, ≥ 3 per slot per stage · ☐ 64-food database reviewed against FDA/AAP/NHS sources with "last reviewed" dates · ☐ every redline message mapped to a badge + link.
**Safety:** ☐ Vitest 100% green incl. 0-unsafe-escape suite · ☐ manual audit of 50 random plans across 4 personas (Ava/Bella/Aaron + vegan profile).
**Compliance:** ☐ consent + disclaimer copy legal-reviewed · ☐ no third-party network calls verified in build bundle · ☐ under-4m and > 24m flows tested.
**Product:** ☐ onboarding → plan in < 3 min (usability test, n ≥ 5) · ☐ quota, trial, mock checkout e2e · ☐ units toggle verified across all surfaces · ☐ print stylesheet on Letter + A4.
**Performance/QA:** ☐ Lighthouse ≥ 90 perf / ≥ 95 a11y on /, /today, /recipes · ☐ LCP p75 < 2.5 s · ☐ Safari + Chrome, iOS + Android + desktop matrix.
**Growth instrumentation:** ☐ first-party event parity (activation, W4 inputs, paywall views, trial starts) · ☐ rollback = previous Vercel deployment pin.
