# baby_food_rec → TinyTable

This repo originally hosted a Chinese-market 辅食推荐 (baby food
recommendation) mobile web app (FastAPI + Next.js). **It has been rebuilt
from scratch for overseas markets as TinyTable** — a guardrailed,
safety-first meal-planning web agent for US/UK/EU/AU families.

## What's where

| Path | What |
|---|---|
| **web/** | **TinyTable v3** — the agentic rebuild (Next.js 16 full-stack): Pip the chick plans today, cook mode, journal + agent chat. Start here: [web/README.md](web/README.md) |
| docs/product/ | End-to-end product docs: [market research](docs/product/01-market-research.md) · [PRD](docs/product/02-prd.md) · [user stories](docs/product/03-user-stories.md) · [test report](docs/product/04-test-report.md) |
| frontend/, backend/ | The original Chinese-market app (kept for reference; its domain knowledge was ported: safety redlines → web/src/lib/domain/safety.ts, guardrailed agent pipeline → web/src/lib/domain/agent.ts) |

## TinyTable in one minute

**First foods, minus the fear.** A no-install web agent plans today's meals
for 6–24-month-olds:

0. **Pip, the agent** — today's menu, cook mode and the journal are one loop: the agent plans, the parent logs (one tap), the agent learns and nudges (at most one note at a time). See the v3 brief: [docs/product/05-agentic-ux-brief.md](docs/product/05-agentic-ux-brief.md).
1. **Rules run first, AI runs second** — a hard-coded pediatric safety engine
   (honey <12m, no added salt/sugar, choking shapes, FDA mercury list, Big-9
   allergens, arsenic-aware rice rotation) screens every recipe before the
   recommender, and again as a final guardrail. Every claim carries an inline
   AAP/NHS/FDA/WHO/LEAP source badge.
2. **A reactive daily agent** — plans adapt to served/rejected meals, logged
   reactions, the allergen introduction schedule, diet styles and your
   pantry. Deterministic + explainable: every pick says why.
3. **Honest freemium** — free: 1 plan/day + full library + tracker.
   Pro $12.99/mo · $79.99/yr (7-day trial): unlimited plans, pantry matcher,
   printable menus. Safety is never paywalled.

## Quick start

```bash
cd web
npm install
npm run dev     # http://localhost:3000
npm test        # 64 tests: domain, data integrity, components
npm run build   # production build
```

Optional env: TINYTABLE_LLM_KEY (+ TINYTABLE_LLM_BASE_URL,
TINYTABLE_LLM_MODEL) enables LLM narration on top of the deterministic
agent — it can never change picks or safety notes.