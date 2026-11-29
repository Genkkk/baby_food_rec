# v6: free, rules-only TinyTable (contract for the refactor)

Decision (product owner, 2026-11-29):
1. **No AI.** No LLM calls, no chat assistant, no "agent". Recommendations = the safety rules engine filters recipes for the baby's age and food rules, then picks **at random** among what's allowed.
2. **Free product.** No Pro tier, no paywall, no trial, no checkout, no quota. Every feature is available to everyone.
3. **Measure usage.** Anonymous, first-party usage and activity tracking plus an owner-only dashboard, so the owner can see how many people use it and which features matter before deciding on a paid version.

Design system and screens stay v5 "Daylight" (`09-design-v5-daylight.md`). Safety rules and their copy are unchanged.

## 1. Recommendation (core)

* `generatePlan(input)` keeps its signature and return type (`DayPlan`). Algorithm:
  1. Candidate recipes for the slot = recipes whose age range contains the baby's age, that pass `safety.ts` (age redlines, allergens on the avoid list, choking shapes), the diet style, and that contain no disliked food. Pantry mode (when `pantryFoodIds` is passed) additionally keeps only recipes fully covered by the pantry, falling back to all candidates if none.
  2. Pick uniformly at random (injectable `random: () => number` for tests, default `Math.random`), avoiding the same recipe twice in one day and, when possible, anything served in the last 2 days.
  3. Guardrail re-check of every pick (unchanged).
  4. `reason` per pick = a short, factual rule-based line (e.g. "Suited to 9 months", "Soft finger food", "First taste of egg"), never "Pip thinks".
* Keep rule-based niceties that are not AI: first-taste flag when a recipe introduces an allergen group not yet tried, slot notes when a slot has no candidate, learned dislikes (refused twice) as an exclusion.
* Planning runs **on the device** (`usePlanner` calls `generatePlan` directly). No `/api/plan`, no quota, no offline mode distinction. `usePlanner()` API: `generate({date?})`, `swap(slot, excludeCurrent?, date?)` (random other safe recipe), `regenerate()`, `loading`, `swappingSlot`, `error`, `clearErrors`. Removed: `quotaHit`, `quotaResetAt`, `offline`.
* Deleted: `lib/domain/llm.ts`, `agent_intents.ts`, `adjust.ts` (+ tests), `lib/use-agent.ts`, `lib/pip-bus.ts`, `/api/agent`, `/api/adjust`, `/api/plan`, `components/agent/pip-chat.tsx` (+ test).
* Nudges (`nudges.ts`) stay rule-based but copy no longer speaks as "Pip". **The name "Pip" is retired everywhere** (no persona). Tips are plain, e.g. "Egg is next on the allergen list".

## 2. Free (core + every UI scope)

* Deleted: `lib/domain/billing.ts`, `lib/server/entitlements.ts`, `lib/server/stripe-signature.ts`, `/api/checkout`, `/api/entitlement`, `/api/stripe/webhook`, `components/pricing/**`, `journal/paywall-sheet.tsx`, `profile/pro-card.tsx`, `/pricing` page (becomes a redirect to `/`).
* `useApp()` removes: `isPro`, `grantEntitlement`, `downgrade`, `trialDaysLeft`, `usageLeftToday`, `usageLeftFor`, `incrementUsage`. State fields `entitlement`, `usage`, `trialStartedAt` are dropped (old saved documents still load; unknown keys are ignored).
* Every previously Pro-gated feature is simply available: full week planning, re-plan, batch cook, pantry plan, favourites, print, allergen scheduler, pediatrician summary.
* No "Pro", "trial", "upgrade", "$" copy anywhere. Landing says it is free.

## 3. Tracking (analytics)

Anonymous: random per-device id, no name, birthday, foods or free text. Stored first-party (`/api/events`; Redis on Vercel, `.data/` locally) plus Vercel Web Analytics page views.

Canonical events (call `track(name, props)` from `@/lib/track`; props are short strings/numbers/booleans only):

| Event | When | Props |
|---|---|---|
| `app_open` | automatically, once per browser session (analytics beacon) | `route`, `standalone` (PWA), `returning` |
| `onboarding_started` / `onboarding_completed` | onboarding | `age_months` (completed) |
| `plan_generated` | a day plan is created | `kind`: today/tomorrow/week, `meals` |
| `meal_swapped` | a slot swap | `slot` |
| `meal_logged` | a meal is logged (exists) | `slot`, `amount` |
| `recipe_viewed` | recipe page opens | none |
| `cook_started` / `cook_finished` | cook mode enters steps / reaches the end | none |
| `food_lookup` | a "can my baby eat" answer is shown (rename of `lookup`) | `verdict` |
| `allergen_introduced` / `reaction_marked` | allergen flows | `group` |
| `week_planned`, `shopping_copied`, `pantry_planned`, `favourite_added`, `print`, `share_created`, `share_viewed`, `pediatrician_summary_opened`, `backup_saved`, `install_accepted` | feature use | short props |

Owner dashboard: `/admin?key=<TINYTABLE_ADMIN_KEY>` (server-rendered, `noindex`, 404/forbidden without the key): total devices, new devices per day, DAU / WAU / MAU, stickiness (DAU/MAU), D1 / D7 / D30 retention by install cohort, onboarding conversion, feature adoption (% of active devices using each feature in the last 30 days), event counts by day (last 30 days), PWA installs. A "paid-version signals" block lists adoption of the features that used to be Pro.

## 4. Ownership for this refactor

| Owner | Scope |
|---|---|
| core | `src/lib/**` (except `track.ts`), `src/app/api/**` (except `events`), `components/week/week-planner.ts`, domain tests |
| analytics | `src/lib/track.ts`, `src/app/api/events/**`, `src/app/admin/**`, `src/lib/server/analytics*.ts`, `src/components/analytics/**`, mounting the beacon in `src/app/layout.tsx`, `.env.example` |
| lead | `components/shell/**`, `components/ds/**`, `app/(app)/layout.tsx`, `next.config.ts` |
| today / foods / progress / week / growth / account | their v5 scopes: remove AI, Pip, paywall and Pro gating; add the canonical `track` calls listed above that belong to their screens |
