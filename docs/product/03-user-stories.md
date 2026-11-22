# TinyTable — User Stories & Acceptance Criteria

> Doc: `docs/product/03-user-stories.md` · Version: v1.0 · Date: 2026-11-23
> Traces to [02-prd.md](02-prd.md) (FR-01..FR-12) and the route map. Priorities: P0/P1/P2 mirror the PRD. Pro = requires a Pro entitlement (trial or paid).

---

## Epics

| Epic | Name | Goal | Success criterion |
|---|---|---|---|
| E1 | Onboarding & Profile | Get a safe, complete baby profile in under 2 minutes | ≥ 80% of wizard starters finish with a profile and land on /today |
| E2 | Daily Planning | A trustworthy, explainable plan for today in under 30 seconds | Median time-to-first-plan < 3 min from landing; every pick passes the guardrail |
| E3 | Safety & Trust | Make the screening visible and citable on every food surface | 0 unsafe escapes in tests; 100% of recipe views show a verdict + source badge |
| E4 | Allergen Management | Deliberate early introduction with airtight reaction handling | A logged reaction excludes the group everywhere in < 1 s, permanently until undone |
| E5 | Pantry Mode | Plan meals from what the family already has | Pro pantry plan uses ≥ 2 pantry items on ≥ 2 slots with reasons that say so |
| E6 | Recipes & Discovery | A browsable, filterable, safety-checked library (free) | Every recipe card shows this-baby verdict; search → detail < 15 s median |
| E7 | Monetization & Account | An honest paywall that converts after proven value | ≥ 8% of activated users start a trial within 14 days |

---

## E1 · Onboarding & Profile

### US-01 — Create a baby profile
**As a** parent new to solids, **I want** to enter my baby's name, birth date, feeding approach, diet style, allergens to avoid, and units, **so that** every recommendation fits my baby exactly.
Priority: P0 · FR-01 · Route: /onboarding
- [ ] **Given** I open TinyTable with no saved profile, **when** I complete all 6 wizard steps, **then** a `BabyProfile` persists to localStorage and I land on /today within one click of the last step.
- [ ] **Given** I set feeding approach to BLW, **when** a plan generates, **then** only recipes whose `approach` includes `blw` appear.
- [ ] **Given** I set diet style to vegan, **when** a plan generates, **then** no recipe containing meat, fish, dairy, egg, or honey is picked.
- [ ] **Given** I reload the app mid-wizard, **then** previously entered steps are retained (draft persisted per step).

### US-02 — Acknowledge consent & disclaimer
**As a** parent, **I want** to see and acknowledge the guardian-consent and "educational, not medical advice" notices before the app stores anything, **so that** I know exactly what TinyTable is and isn't.
Priority: P0 · FR-11 · Route: /onboarding (step 1) + global footer
- [ ] **Given** the first wizard step, **when** the consent checkbox is unchecked, **then** Next is disabled.
- [ ] **Given** consent is acknowledged, **when** any page renders, **then** the footer disclaimer is present.
- [ ] **Given** I open /settings, **then** I can clear all locally stored data with a confirm dialog that names what is deleted.

### US-03 — Future birth date is rejected
**As a** parent, **I want** inline validation on the birth-date field, **so that** a typo can't produce nonsense ages.
Priority: P1 · FR-01 · Route: /onboarding
- [ ] **Given** I type a birth date after today, **when** I leave the field, **then** an inline error "Birth date can't be in the future" appears and Next stays disabled.
- [ ] **Given** I correct it to a valid past date, **then** the error clears and my age-in-months badge updates immediately.

### US-04 — Baby under 4 months: education, no plans
**As a** parent of a 2-month-old, **I want** a readiness-education screen instead of meal plans, **so that** I'm guided to wait until around 6 months per WHO/NHS.
Priority: P0 · FR-01 · Route: /onboarding (terminal step)
- [ ] **Given** birth date yields < 4 completed months, **when** the wizard finishes, **then** I see the education screen (readiness signs + WHO/NHS links) and am **not** routed to plan generation.
- [ ] **Given** an under-4-month profile exists, **when** I attempt /today or POST /api/plan directly, **then** generation is refused with the education message.
- [ ] **Given** the same profile, **when** I visit /recipes, **then** browsing works and every recipe shows "Not for [baby] yet — starts at N months" where applicable.

### US-05 — Baby over 24 months: toddler mode
**As a** parent of a 26-month-old, **I want** TinyTable to keep working past 24 months, **so that** I'm not cut off abruptly.
Priority: P2 · FR-01 · Route: /onboarding, /today
- [ ] **Given** birth date yields > 24 completed months, **when** plans generate, **then** Stage 4 "Toddler Table" is used with a notice that the curriculum targets 6–24m.
- [ ] **Given** toddler mode, **then** recipes whose `maxAgeMonths` is < the baby's age are excluded with their standard reason shown on the card.

### US-06 — Choose units during onboarding
**As a** UK parent, **I want** to pick metric at onboarding, **so that** I never see ounces as the primary unit.
Priority: P0 · FR-10 · Route: /onboarding (step 6)
- [ ] **Given** the units step, **when** I select metric and finish, **then** all ingredient amounts across /recipes and /today show metric primary, US in parentheses.

---

## E2 · Daily Planning

### US-07 — Generate my first daily plan
**As a** time-poor parent, **I want** a four-meal plan for today with reasons, **so that** I don't have to decide at 6 a.m.
Priority: P0 · FR-02 · Route: /today
- [ ] **Given** a complete profile (6-month baby, puree), **when** I tap "Plan today's meals", **then** breakfast, lunch, dinner, and snack each show a recipe with a reason and safety notes within 3 minutes of first landing.
- [ ] **Given** identical profile, date, history, exposures, and pantry, **when** generation runs twice, **then** the plans are identical (determinism).
- [ ] **Given** the plan renders, **then** the summary line states stage, iron-rich meal count, and any first allergen taste.

### US-08 — See why each meal was picked
**As a** skeptical parent, **I want** a one-sentence reason per meal, **so that** I can trust (or override) the agent.
Priority: P0 · FR-02, FR-04 · Route: /today
- [ ] **Given** a pick introducing peanut, **then** the reason starts "First peanut taste — start with a small amount early in the day…".
- [ ] **Given** an iron-rich pick (≥ 1.5 mg or iron-rich tag), **then** the reason names the iron content and source food.
- [ ] **Given** any pick, **when** I expand its card, **then** safety notes and the full verdict are visible without leaving /today.

### US-09 — Swap a meal I don't like
**As a** parent, **I want** to swap any planned meal, **so that** the plan fits my shopping and my baby's mood.
Priority: P0 · FR-03 · Route: /today
- [ ] **Given** a generated plan, **when** I tap Swap on dinner, **then** only that slot regenerates, excluding the outgoing recipe, and the new pick shows its own reason.
- [ ] **Given** I'm on the free tier, **when** I attempt a third swap on the same plan, **then** the paywall sheet appears (Pro = unlimited swaps) and the plan stays intact.

### US-10 — Swap with no safe alternative
**As a** parent with strict filters, **I want** an honest "no safe swap" message, **so that** I know the constraint — not the app — is the limit.
Priority: P1 · FR-03 · Route: /today
- [ ] **Given** a vegan + gluten-free profile where every alternative dinner fails filtering, **when** I swap dinner, **then** I see "No safe swap for this slot with your current filters" plus which filter binds, and the original pick is retained.
- [ ] **Then** no blocked recipe is ever offered as a swap, verified by the guardrail returning zero blocked candidates in the response.

### US-11 — Log what was actually served
**As a** parent, **I want** to mark meals served or rejected, **so that** future plans avoid repeats and recently rejected food.
Priority: P1 · FR-02 · Route: /today
- [ ] **Given** I mark a meal "rejected", **when** the next plan generates, **then** that recipe is heavily penalized for ~10 days and the day summary reflects variety.
- [ ] **Given** I mark meals "served" on ≥ 4 distinct days in a week, **then** I count as a W4 weekly active planner in first-party metrics.

### US-12 — Regenerate the whole day (Pro)
**As a** Pro parent, **I want** unlimited full-day regenerations, **so that** a bad day never repeats.
Priority: P1 (Pro) · FR-02, FR-09 · Route: /today
- [ ] **Given** Pro entitlement, **when** I tap "Regenerate day" repeatedly, **then** each run succeeds with fresh variety (date/slot-seeded jitter) while respecting history penalties.
- [ ] **Given** the free tier, **when** I've used the daily generation, **then** regeneration offers the paywall, not a 429 dead end.

### US-13 — Empty slot explanation
**As a** parent, **I want** to know why a slot is empty, **so that** I trust the agent's silence.
Priority: P2 · FR-02 · Route: /today
- [ ] **Given** no candidate passes for snack, **when** the plan renders, **then** the snack card shows the guardrail note in plain English (e.g., "no safe candidate at 8 months with your filters").

### US-14 — Fast, offline-tolerant plan view
**As a** parent in a kitchen with flaky Wi-Fi, **I want** today's plan to render instantly from local state, **so that** mealtime never waits on the network.
Priority: P1 · FR-02 · Route: /today
- [ ] **Given** a previously generated plan for today, **when** I reload /today offline, **then** the plan renders from localStorage within LCP 2.5 s with no error state.
- [ ] **Given** the network is unavailable, **when** I attempt a new generation, **then** I see a friendly retry message — never a crash.

---

## E3 · Safety & Trust

### US-15 — Per-recipe verdict for MY baby
**As a** parent, **I want** every recipe screened against my baby's age, avoid list, and exposures, **so that** I never cook something unsafe.
Priority: P0 · FR-04 · Route: /recipes/[id]
- [ ] **Given** a 7-month profile and a recipe containing honey, **when** I open its detail, **then** the verdict is "Not for [baby] yet" with `honey_under_12m` copy and the FDA/AAP badge.
- [ ] **Given** an 11-month profile and a vegan diet, **when** I open a stage-3 turkey recipe, **then** it shows blocked-for-diet guidance distinct from safety blocks.

### US-16 — Source badges on every claim
**As an** evidence-minded parent, **I want** each safety rule to cite AAP/NHS/FDA/WHO/LEAP, **so that** I can verify and show my partner.
Priority: P0 · FR-04 · Route: /recipes/[id], /today
- [ ] **Given** any redline message, **when** it renders, **then** at least one source badge appears and links out to the source hub.
- [ ] **Given** the LLM narration layer is enabled, **when** a reason is rewritten, **then** badges and safety text are byte-identical to the non-LLM output (e2e test).

### US-17 — Rice rotation warning
**As a** US parent using rice cereal, **I want** the arsenic-rotation warning, **so that** I vary grains per FDA advice.
Priority: P1 · FR-04 · Route: /today, /recipes/[id]
- [ ] **Given** a < 24m baby and a pick containing white rice or rice cereal, **when** the plan renders, **then** the safety note "vary grains across the day (FDA advice)" shows on that card.

### US-18 — Free "can baby eat X?" lookup
**As a** Googling parent, **I want** a free instant answer with the safe serving shape, **so that** I can check a food before serving it.
Priority: P0 · FR-04, FR-08 · Route: / → /recipes/[id]
- [ ] **Given** I search "grape" from the landing lookup, **when** results render, **then** I reach the grape guidance showing the exact quartered-lengthwise shape rule and choking badge.
- [ ] **Given** no profile exists, **then** the lookup still works with generic age bands.

### US-19 — Choking shape guidance
**As a** BLW-curious parent, **I want** exact cuts per food, **so that** finger food feels safe.
Priority: P0 · FR-04 · Route: /recipes/[id]
- [ ] **Given** a recipe with an `age_shape_rule` food in a non-purée texture, **when** I view it, **then** the full `shapeRule` sentence renders verbatim (e.g., carrot steamed batons from 9 months).

---

## E4 · Allergen Management

### US-20 — See the allergen board
**As a** parent mid-weaning, **I want** one screen showing all 9 groups and their status, **so that** I always know where we stand.
Priority: P0 · FR-05 · Route: /allergens
- [ ] **Given** exposures exist (peanut cleared, egg observing), **when** I open /allergens, **then** tiles show cleared / observing with a countdown, and untried groups show "not yet".
- [ ] **Given** peanut is marked avoided in the profile, **then** its tile renders distinctly as "avoided" and is excluded from recommendations.

### US-21 — Get the next-to-introduce recommendation
**As an** uncertain parent, **I want** TinyTable to tell me which allergen to introduce next, **so that** I follow the evidence order.
Priority: P0 · FR-05 · Route: /allergens
- [ ] **Given** nothing tried and nothing observing, **when** I view the board, **then** the recommendation is peanut (priority order), linking to the peanut spotlight recipe.
- [ ] **Given** peanut is cleared, **then** the recommendation becomes egg.

### US-22 — Observation window countdown
**As a** parent, **I want** a clear "watch" window after each first taste, **so that** I don't stack two new allergens in one day.
Priority: P1 · FR-05 · Route: /allergens, /today
- [ ] **Given** egg was first tasted today (observing), **when** a plan generates, **then** no slot introduces a new allergen and the board shows the remaining days.
- [ ] **Given** the window elapses with no reaction logged, **when** I return, **then** I'm prompted to confirm "cleared".

### US-23 — Log a reaction
**As a** parent who saw a rash after egg, **I want** to log it with a note, **so that** TinyTable remembers forever and tells the pediatrician story.
Priority: P0 · FR-06 · Route: /allergens, /today
- [ ] **Given** egg is observing, **when** I tap "Log a reaction" and save date + note, **then** egg's status becomes `reacted` and the emergency-symptom copy was shown on the form.
- [ ] **Given** a reacted group exists, **when** any plan generates, **then** the active-reaction warning reminder appears in safety notes.

### US-24 — Reaction excludes the allergen everywhere instantly
**As a** parent, **I want** a logged reaction to remove that allergen from every surface immediately, **so that** there is zero chance of re-exposure through the app.
Priority: P0 · FR-06 · Route: /allergens, /recipes, /today
- [ ] **Given** I just logged a reaction to egg, **when** /today re-renders (< 1 s), **then** any egg-containing pick is flagged/replaced and recipe verdicts across /recipes show egg recipes as blocked.
- [ ] **Given** the reacted group, **when** any future generation runs (free or Pro), **then** `allergen_match` filtering excludes every egg ingredient.

### US-25 — Both egg and peanut confirmed at signup
**As a** parent with a sibling allergy history, **I want** to mark egg AND peanut as avoid during onboarding, **so that** no plan or recipe ever includes them.
Priority: P0 · FR-01, FR-06 · Route: /onboarding
- [ ] **Given** I select egg + peanut in step 5, **when** any plan generates across all stages, **then** zero picks contain either group (verifiable via API verdicts).
- [ ] **Given** this profile, **when** I view /allergens, **then** both tiles show "avoided" and the next-to-introduce recommendation skips them (milk).

### US-26 — Pro introduction scheduler
**As a** Pro parent, **I want** a week-by-week introduction timeline with maintenance cadence, **so that** I keep tolerance with 2–3×/week servings.
Priority: P1 (Pro) · FR-05 · Route: /allergens
- [ ] **Given** Pro entitlement, **when** I open the scheduler tab, **then** I see a multi-week plan: one new group per non-observing day in priority order plus maintenance servings for cleared groups.
- [ ] **Given** the free tier, **then** the scheduler shows a preview and paywall; tracking itself stays free.

### US-27 — First-taste warning on the plan
**As a** parent starting allergens, **I want** a loud-but-calm warning on a first-taste meal, **so that** I dose small and watch.
Priority: P0 · FR-04, FR-05 · Route: /today
- [ ] **Given** a pick introduces wheat for the first time, **when** the card renders, **then** the "first wheat taste" badge and the start-small warning appear on the card and in safety notes.

---

## E5 · Pantry Mode

### US-28 — Stock my pantry
**As a** budget-conscious parent, **I want** to check off foods I already have, **so that** plans use them up.
Priority: P1 (Pro) · FR-07 · Route: /pantry
- [ ] **Given** /pantry, **when** I search "sweet potato" and check it, **then** the selection persists and the pantry count updates in the header.
- [ ] **Given** pantry items, **when** safety rules evaluate any recipe, **then** pantry presence never overrides a redline (a pantry stocked with honey still blocks honey < 12m).

### US-29 — Plan from my pantry
**As a** parent who hates food waste, **I want** a plan built around my pantry, **so that** I shop less.
Priority: P1 (Pro) · FR-07 · Route: /today (from /pantry)
- [ ] **Given** 6 pantry items, **when** I generate in pantry mode, **then** ≥ 2 slots use at least 2 pantry items and those picks' reasons say "uses N things you already have".
- [ ] **Given** the free tier, **when** I open /pantry, **then** I see the paywall preview instead of the selection UI.

### US-30 — Shopping gap list
**As a** parent, **I want** to see the missing items per plan, **so that** one store run covers the week.
Priority: P2 (Pro) · FR-07 · Route: /pantry
- [ ] **Given** a pantry-mode plan, **when** I view gaps, **then** each pick lists non-pantry ingredients and /pantry shows a consolidated, deduplicated list in my chosen units.

---

## E6 · Recipes & Discovery

### US-31 — Browse and filter recipes
**As a** parent, **I want** to filter by stage, texture, approach, diet, time, and allergens, **so that** I find a suitable recipe fast.
Priority: P0 · FR-08 · Route: /recipes
- [ ] **Given** /recipes, **when** I filter Stage 1 + puree + iron-rich, **then** only matching recipes list, each with stage badge and personal safety chip.
- [ ] **Given** filters that match nothing, **then** a helpful empty state suggests loosening a filter (no blank page).

### US-32 — Search recipes and ingredients
**As a** parent with salmon in the fridge, **I want** to search "salmon", **so that** I see every salmon recipe with my baby's verdict.
Priority: P1 · FR-08 · Route: /recipes
- [ ] **Given** the search box, **when** I type "salmon", **then** name and ingredient matches return in < 200 ms, each showing the safety chip for my profile.

### US-33 — Recipe detail with dual units
**As a** parent, **I want** both unit systems on every ingredient, **so that** my US measuring cups and my partner's kitchen scale both work.
Priority: P0 · FR-08, FR-10 · Route: /recipes/[id]
- [ ] **Given** US units, **when** I open a recipe, **then** amounts show "1/2 cup (60 ml)" style — US primary, metric in parentheses.
- [ ] **Given** the same recipe with metric units, **then** the order flips with no reload.

### US-34 — Toggle units mid-session
**As a** dual-culture household, **I want** to flip units anywhere without disturbing my plan, **so that** whoever cooks can read it.
Priority: P1 · FR-10 · Route: /settings + all surfaces
- [ ] **Given** a rendered plan and open recipe, **when** I toggle units, **then** both update instantly, no regeneration occurs, and the preference persists.

---

## E7 · Monetization & Account

### US-35 — See my free quota
**As a** free user, **I want** to always know how many plans I have left today, **so that** the limit never surprises me.
Priority: P0 · FR-09 · Route: /today, /pricing
- [ ] **Given** the free tier, **when** I view /today, **then** the header shows "1 of 1 plan used today · resets 00:00 UTC" (or "0 of 1").
- [ ] **Given** quota remains, **when** I generate, **then** the counter updates; the server (not the client) is the enforcement point.

### US-36 — Quota exhausted mid-flow
**As a** free user who already planned today, **I want** a graceful upsell when I try again, **so that** I can choose Pro with context instead of hitting a wall.
Priority: P0 · FR-09 · Route: /today
- [ ] **Given** quota exhausted, **when** I tap "Plan today's meals" (or a 3rd swap), **then** the paywall sheet explains Pro benefits with a Start-trial CTA, and today's existing plan remains fully usable.
- [ ] **Given** the same state, **when** POST /api/plan fires, **then** it returns 429 with `X-RateLimit-Reset` and the UI maps it to the same sheet.

### US-37 — Start a trial via mock checkout
**As a** convinced parent, **I want** a 7-day trial checkout in seconds, **so that** I unlock Pro risk-free.
Priority: P0 · FR-09 · Route: /pricing
- [ ] **Given** /pricing, **when** I choose monthly or annual and complete mock checkout, **then** entitlement activates immediately, the trial start date is stored, and "N days left" shows in /settings.
- [ ] **Given** checkout is mock, **then** the page is visibly labeled "Demo — no card charged" and the payment call goes through the single adapter boundary.
- [ ] **Given** Pro active, **when** I revisit /today and /allergens, **then** unlimited generation, scheduler, and pantry mode are unlocked with no reload beyond normal navigation.

### US-38 — Save favorite recipes (Pro)
**As a** Pro parent, **I want** to favorite recipes, **so that** our winners are one tap away.
Priority: P2 (Pro) · FR-09 · Route: /recipes, /recipes/[id]
- [ ] **Given** Pro, **when** I heart a recipe, **then** it appears in a Favorites filter on /recipes and persists locally.

### US-39 — Print plan & pediatrician summary (v1.1, Pro)
**As a** parent preparing for the 12-month checkup, **I want** a printable plan and allergen history, **so that** the visit is productive.
Priority: P2 (Pro) · FR-12 · Route: /today
- [ ] **Given** Pro, **when** I tap Print on /today, **then** a one-page plan prints (meals, reasons, safety notes, badges) on Letter and A4.
- [ ] **Given** the pediatrician summary export, **then** it includes profile, exposure board with dates/statuses, logged reactions, and avoided groups.

---

## Traceability Matrix

| Story | FR | Route(s) | Story | FR | Route(s) |
|---|---|---|---|---|---|
| US-01 | FR-01 | /onboarding | US-21 | FR-05 | /allergens |
| US-02 | FR-11 | /onboarding, footer | US-22 | FR-05 | /allergens, /today |
| US-03 | FR-01 | /onboarding | US-23 | FR-06 | /allergens, /today |
| US-04 | FR-01 | /onboarding, /recipes | US-24 | FR-06 | /allergens, /recipes, /today |
| US-05 | FR-01 | /onboarding, /today | US-25 | FR-01, FR-06 | /onboarding, /allergens |
| US-06 | FR-10 | /onboarding | US-26 | FR-05 | /allergens |
| US-07 | FR-02 | /today, /api/plan | US-27 | FR-04, FR-05 | /today |
| US-08 | FR-02, FR-04 | /today | US-28 | FR-07 | /pantry |
| US-09 | FR-03, FR-09 | /today | US-29 | FR-07 | /pantry, /today |
| US-10 | FR-03 | /today | US-30 | FR-07, FR-10 | /pantry |
| US-11 | FR-02 | /today | US-31 | FR-08 | /recipes |
| US-12 | FR-02, FR-09 | /today | US-32 | FR-08 | /recipes |
| US-13 | FR-02 | /today | US-33 | FR-08, FR-10 | /recipes/[id] |
| US-14 | FR-02 | /today | US-34 | FR-10 | /settings, global |
| US-15 | FR-04 | /recipes/[id] | US-35 | FR-09 | /today, /pricing |
| US-16 | FR-04 | /recipes/[id], /today | US-36 | FR-09 | /today, /pricing |
| US-17 | FR-04 | /today, /recipes/[id] | US-37 | FR-09 | /pricing |
| US-18 | FR-04, FR-08 | /, /recipes/[id] | US-38 | FR-09 | /recipes |
| US-19 | FR-04 | /recipes/[id] | US-39 | FR-12 | /today |
| US-20 | FR-05 | /allergens | | | |

**Coverage check:** every FR-01..FR-12 maps to ≥ 1 story; every epic E1–E7 has ≥ 3 stories; every route in the v1 map appears at least once.
