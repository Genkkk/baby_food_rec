# TinyTable 🥣 (v3 — the agentic rebuild)

**Pip sets the table: today's baby meals, how to make them, and how eating went — planned by an agent, guarded by pediatric rules.**

TinyTable is the overseas rebuild of the original Chinese-market 辅食推荐 app
(`frontend/` + `backend/`, kept for reference): a complete web product for
US / UK / EU / AU families. Product docs live in
[`docs/product/`](../docs/product/) — start with
[`05-agentic-ux-brief.md`](../docs/product/05-agentic-ux-brief.md), the v3
design brief this app is built against.

## The three jobs

1. **Know today's menu** — `/today`: four meals on a soft timeline, each with
   Pip's one-line "why", a first-taste sticker, and a one-tap
   **How did it go** (loved it · tried some · not today).
2. **Know how to make it** — `/cook/[id]`: focused cook mode with an
   ingredient checklist, big step cards, per-step timers, and the safety
   section (engine verdict verbatim, source badges).
3. **Know how eating's been going** — `/journal`: a week of stamped faces,
   Pip's insights, the allergen map, and a printable pediatrician summary.

## The agent (Pip)

A round chick that plans, watches the clock and the allergen calendar,
nudges (at most one note at a time), and takes requests in the chat:

```
parent sentence  ->  DeepSeek parses INTENT ONLY (strict JSON)
                 ->  rules engine filters a safe candidate pool
                 ->  deterministic selection inside that pool
                 ->  DeepSeek may narrate the result
```

The model never names a recipe, never bypasses a redline, and cannot log a
reaction without the parent confirming. Without a key, a keyword parser
yields the same intent shape. Swaps re-run the planner; logs and reactions
reshape tomorrow's plan; everything is undoable.

## Design language — "Tiny Table"

Soft, round, sticker-book: cream paper with a faint dot grid, cocoa ink, a
peach primary, butter/mint/sky/berry/lilac accents, Baloo 2 + Nunito,
28px cards, offset shadows, gentle stamp/bob/confetti motion (all behind
`prefers-reduced-motion`). Pip the chick (7 moods) and every food illustration
are hand-built inline SVG — zero image assets. Safety strings stay verbatim
and are never cute-ified.

## Architecture

- **Next.js 16 (App Router) + React 19 + Tailwind CSS 4**, full-stack:
  static marketing + SSG pages, dynamic API routes for the agent and checkout.
- **Pure-TypeScript domain core** in `src/lib/domain/` — zero framework
  imports, fully unit-tested:
  - `safety.ts` — the redline engine (runs before + after planning)
  - `agent.ts` — slot-based planner: filter → score → day constraints → guardrail
  - `agent_intents.ts` — Pip's intent parsing + deterministic resolver
  - `nudges.ts` — the 7-priority proactive note builder
  - `allergens.ts` — Big-9 introduction scheduler + observation windows
  - `tracking.ts` — the Journal maths (week strip, streaks, insights, learning)
  - `adjust.ts` / `billing.ts` / `llm.ts` — plan adjustment, tiers, narration
- **Client state v2** (`src/lib/app-state.tsx`): one localStorage document —
  profile, plan, meal logs, exposures, pantry, entitlement — with a v1
  migration path. Baby data never leaves the device; the server sees only
  plan/agent requests.
- **Art** (`src/components/pip`, `src/components/food-art`): Pip, PipBubble,
  Logo, FoodArt (bespoke art for every ingredient id), MealArt, MealSlotIcon,
  LogFace.
- **Payments:** `/api/checkout` is a Stripe-ready boundary (v3 simulates
  payment; swap in Stripe touches one file).

## Run it

```bash
cd web
npm install
npm run dev        # http://localhost:3000
npm test           # 208 tests: domain, tracking, components
npm run build      # production build
```

Optional: set `DEEPSEEK_API_KEY` (+ `DEEPSEEK_BASE_URL`, `DEEPSEEK_MODEL`) in
`web/.env.local` to let the model parse intents and narrate replies. Without
a key everything works with the keyword fallback.

## Test coverage

- `safety.test.ts` — every redline, age gating, allergen blocking, choking
  shapes, unknown-ingredient defense, warnings
- `agent.test.ts` / `adjust.test.ts` — slot filling, ≤1 new allergen/day,
  diet styles, variety, cooldowns, pantry scoring, swaps, determinism
- `agent_intents.test.ts` — all 16 intents, confirmation gating for
  reactions, can-eat answers from the real engine
- `nudges.test.ts` — priority ordering, quiet-when-quiet, quota gating
- `tracking.test.ts` — 73 tests: week maths across time zones, slot states,
  streaks, insights, learning thresholds
- component suites — onboarding consent gating, paywall checkout, meal card
  logging, log sheet fields, explore lookup, journal flows
