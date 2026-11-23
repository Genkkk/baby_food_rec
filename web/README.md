# TinyTable 🥣

**Daily meal plans for your baby's first foods — safety-screened by an agent, grounded in pediatric guidance.**

TinyTable is the overseas rebuild of the original Chinese-market 辅食推荐 app
(`frontend/` + `backend/`, kept for reference): a complete web product for
US / UK / EU / AU families, rebuilt from scratch end-to-end — market research,
PRD, user stories, product, and tests. Product docs live in
[`docs/product/`](../docs/product/).

## Design language

Warm and professional, like a well-made parenting book. Warm off-white paper,
terracotta as the single accent, soft sage for "safe", amber for attention.
Nunito Sans throughout (humanist, round but not childish), IBM Plex Mono for
numbers. 14px cards. No emoji-as-icons, no uppercase eyebrow labels, no
gradient text, no em dashes. Every page passed a real-browser audit for
WCAG AA contrast, 36px+ touch targets, heading order and horizontal overflow.

## The AI: conversational adjustment, guarded

TinyTable uses a language model in exactly one place: understanding what a
parent asks for. The contract is strict and tested:

```
parent sentence  ->  DeepSeek parses INTENT ONLY (structured JSON)
                 ->  rules engine filters a safe candidate pool
                 ->  deterministic selection inside that pool
                 ->  DeepSeek may narrate the result
```

The model never names a recipe, never bypasses a redline, and cannot
introduce a second new allergen in a day. Asking for honey at 6 months, or
salmon for a fish-allergic baby, is refused by the engine with a plain
reason. Without a key a keyword parser yields the same intent shape.

Set in `web/.env.local`:
```
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

## Why it can win (see the research)

- **Rules run first, AI runs second.** A hard-coded pediatric safety engine
  (honey <12m, no added salt/sugar, choking shapes, FDA high-mercury list,
  Big-9 allergens incl. sesame, arsenic-aware rice rotation) screens every
  recipe *before* the recommendation agent, and again as a final guardrail.
  Every block cites its source (AAP / NHS / FDA / WHO / LEAP badges inline).
- **A reactive daily agent, not static content.** Plans adapt to what baby
  ate, logged reactions, the allergen introduction schedule, your pantry and
  your family's food rules — deterministic and explainable by design.
- **Pantry-first economics.** One replaced delivered baby meal ($3.50–6.50)
  pays for a month of Pro ($12.99/mo, $79.99/yr, 7-day free trial).

## Architecture

- **Next.js 16 (App Router) + React 19 + Tailwind CSS 4**, full-stack:
  static marketing + SSG recipe pages (SEO for "can baby eat X"), dynamic
  API routes for the agent and checkout.
- **Pure-TypeScript domain core** in `src/lib/domain/` — zero framework
  imports, fully unit-tested:
  - `safety.ts` — the redline engine (runs before + after planning)
  - `agent.ts` — slot-based planner: filtering → scoring (iron, variety,
    preferences, allergen priority, pantry) → day-level constraints → guardrail
  - `allergens.ts` — Big-9 introduction scheduler + observation windows
  - `billing.ts` — freemium quota + plans
  - `llm.ts` — optional narration layer (env-gated; can never change picks
    or safety notes)
- **Data** in `src/data/` — foods & recipes with US customary + metric
  amounts, choking-shape rules, allergen groups, USDA-style nutrition.
- **Privacy-first v1:** all baby data stays in the browser (localStorage);
  the server sees only plan requests. No trackers. COPPA/GDPR-aware copy.
- **Payments:** `/api/checkout` is a Stripe-ready boundary (v1 simulates
  payment; swap in Stripe Checkout + webhook touches one file).

## Run it

```bash
cd web
npm install
npm run dev        # http://localhost:3000
npm test           # vitest domain suite
npm run build      # production build
```

Optional: set `TINYTABLE_LLM_KEY` (+ `TINYTABLE_LLM_BASE_URL`,
`TINYTABLE_LLM_MODEL`) to enable LLM narration on top of the deterministic
agent. Without it, everything works with template narration.

## Test coverage

- `safety.test.ts` — every redline (honey/salt/sugar/caffeine/mercury/juice),
  age gating, allergen blocking, choking shape rules, unknown-ingredient
  defense, warnings (first allergen taste, arsenic rotation)
- `agent.test.ts` — slot filling, ≤1 new allergen/day, allergen exclusion,
  diet styles, variety vs history, rejected-recipe cooldown, pantry scoring,
  observation-day hard filter, swap, determinism
- `domain.test.ts` — age math, stage mapping, pricing, quota, scheduler
