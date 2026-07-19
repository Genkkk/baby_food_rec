# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

An AI baby-food recommendation web app for Chinese parents of 6–24-month babies. The full product design lives in `docs/superpowers/specs/2026-07-05-baby-food-rec-design.md` (in Chinese). Per-phase implementation plans are in `docs/superpowers/plans/`.

Monorepo: **`backend/`** (Python/FastAPI) + **`frontend/`** (Next.js), orchestrated by root `docker-compose.yml` (`db` + `backend` + `web`). No root README.

## Commands

### Backend (Python 3.11+, use the conda `py311` env — system python3 is 3.9 and will fail)

```bash
conda activate py311
cd backend

# Postgres (China network: use docker, not a local install)
docker compose up -d db            # from repo root

alembic upgrade head               # run migrations (the Docker image does this on every boot)
python -m app.seed                 # load seed recipes/ingredients into the DB
uvicorn app.main:app --reload      # dev server on :8000

pytest                             # default: skips @pytest.mark.live (real DeepSeek API calls)
pytest -m live                     # opt-in live tests that cost real LLM tokens
pytest tests/rules/test_redlines_honey.py -k honey_under_12   # single test
pytest tests/recommend/            # single directory
```

`backend/.env` (gitignored) holds `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL`. The app boots without them — only the recommend endpoints degrade.

### Frontend (Next.js 16 — see the warning in `frontend/AGENTS.md`)

```bash
cd frontend
npm run dev        # dev server on :3000
npm run build      # production build (output: "standalone" for Docker)
npm test           # vitest run (one-shot)
npm run test:watch
npx vitest run lib/auth       # single file / dir
npx vitest run -t "token"     # by test name
```

Backend URL is baked into the client at build time via `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`).

### Full stack via Docker

```bash
docker compose up --build        # db + backend + web, migrations auto-run
```

`docker-compose.override.yml` is **gitignored and local-only** — it injects China PyPI/npm mirrors so builds work without a VPN. Don't commit it.

## Architecture

### Recommendation engine — the heart of the app

Hybrid pipeline (design §4): **rule filter → scoring → LLM rerank → rule guardrail → DB cache**. Two parallel entry points in `backend/app/recommend/`:

- **`pipeline.py` → `recommend_today`**: deterministic, rule-only (no LLM). Used as the no-key fallback and produces cached daily plans.
- **`ai_pipeline.py` → `recommend_today_ai` / `recommend_swap_ai` / `recommend_by_ingredients_ai`**: LLM-augmented. **Out-of-range babies (<6mo or >24mo) short-circuit with a canned explanation *without* calling the LLM** — so no quota is charged for a guaranteed-empty result. Preserve this when editing.

Safety is enforced by **code, never by the LLM**: the LLM only picks *from* candidates the rule engine already allowed, and a `guardrail` re-validates LLM output before it's used.

### Rules engine (`backend/app/rules/`)

Hard safety redlines, pure and fully unit-tested (no DB, no network): honey/salt/sugar min-ages, caffeine + forbidden ingredients (heavy metals/alcohol), choking hazards, allergen matching (by ingredient name **and** allergen group), recipe age-range. Thresholds are in `redlines.py` as a code-level backstop even if seed data is wrong. The engine operates on `BabyContext` / `ResolvedRecipe` / `Violation` value objects in `context.py`.

### LLM service (`backend/app/llm/`)

`openai_adapter.py` is an OpenAI-compatible client (default base URL → DeepSeek). `ScriptedLLM` returns canned responses for deterministic tests. `MeteredLLM` (in `usage_recorder.py`) wraps a real adapter and records token usage per call; `recorder.py` + `usage_recorder.py` track it. Any new LLM integration must go through `LLMService` — routes get it via `get_llm_service()` in `routers/recommend.py`.

### Membership, credits & quota (`backend/app/billing/`, `app/credits.py`)

Billing v2 (mock payment; real WeChat Pay/Alipay = drop-in later). Two tiers: **free** (`daily_free_calls=3`) and **vip** (`vip_daily_calls=50`), stored on `users.tier` + `users.membership_expires_at`. `effective_tier(user)` (`billing/membership.py`) is **read-time only** — VIP drops to free automatically on expiry, no background job. **Tier is read from the DB each request, never the JWT** (a just-paid user sees VIP immediately, no re-login).

**Quota source of truth = `daily_quota_usage` counter table** (NOT `credit_ledger`). `reserve_quota_slot(session, user_id, cap)` (`billing/quota.py`) is an atomic single-row UPSERT with `WHERE call_count < cap … RETURNING` — the row lock serializes same-user concurrency and closes the TOCTOU that the old `acquire_quota_lock` advisory lock used to handle (advisory lock is now dead code, retained for its test). Degrade (no real LLM) calls `refund_quota_slot` so "不成功不扣" holds. The 4 recommend endpoints (today/regenerate/swap/by-ingredients) check the per-tier cap; over-quota → **402**. **by-ingredients is VIP-gated**: a free user gets **403** (preview-free, generate-VIP).

`credit_ledger` is now **audit only** (tokens per call; kept as the future per-token billing base) — it no longer drives quota. It's still written in a **separate session** so ledger failures can't roll back a recommendation.

**Payment**: `billing/plans.py` (月卡 ¥18/30d, 年卡 ¥128/365d — `amount_fen` BigInteger, price server-side only), `billing/orders.py` (`create_order` snapshots price+period; `handle_paid_callback` is the idempotent activation path — mock self-service pay AND future real webhooks both call it), `billing/gateway.py` (`PaymentGateway` Protocol + `MockPaymentGateway`). Router: `/api/membership/*` (status/orders/pay/history). Money is fen, never float. Known follow-up: real-provider parallel-webhook idempotency needs `SELECT FOR UPDATE`. See spec `docs/superpowers/specs/2026-07-18-membership-payment-design.md`.

### Timezone correctness — non-obvious, do not break it

The user-facing "resets at 0:00" means **China midnight, not UTC**. Two things pin this:
1. `db/session.py` runs `SET TIME ZONE 'Asia/Shanghai'` on every Postgres connection so `CURRENT_DATE` / `func.date(created_at)` resolve in China date.
2. The container runs with `TZ=Asia/Shanghai` so Python's `date.today()` (used for `daily_plans`) agrees with the DB.

Both must agree, or daily-plan caching drifts. SQLite (tests) skips the listener.

### Caching & freshness

Daily plans (`DailyPlan`) are cached in the DB per `(baby_id, date)`. Profile edits (birth_date / allergens / preferences) **invalidate today's cached plan** (`recommend/cache.py`) so the next request regenerates. There's a "regenerate today" button that forces a fresh AI plan. See `docs/superpowers/plans/2026-07-11-recommend-freshness.md`.

### Data model & seed

SQLAlchemy 2.0 models in `app/models/` (`account`, `profile`, `food`, `plan`, `credit`, `enums`). Alembic migrations in `backend/alembic/versions/`. Seed JSON (`app/seed/data/{recipes,ingredients}.json`) is loaded by `python -m app.seed` and **validated against the rule engine** (`rules/seed_validate.py`) — recipes that violate a redline are rejected at seed time, not silently.

### API surface

All routers except auth are prefixed `/api/...`: `/api/baby`, `/api/ingredients`, `/api/recommend`, `/api/membership`, `/api/credits`, `/api/feedback` (+ `/api/health` at root). **Note the asymmetry: the auth router is mounted at `/auth`, not `/api/auth`.** Auth is phone + SMS code → JWT (HS256, `app/auth.py`); the frontend stores the JWT in `localStorage` under `"token"`.

### Frontend structure

Next.js App Router with two route groups under `frontend/app/`: **`(auth)/`** (login) and **`(app)/`** (today's plan `/`, profile `/profile`, by-ingredients `/by-ingredients`). Must be first-class on **both desktop and mobile**: desktop top-nav (`components/nav/top-header.tsx`) + mobile bottom-nav (`components/nav/bottom-nav.tsx`), centered max-width + responsive grids. Client state via React Context (`lib/auth.tsx`, `lib/baby-context.tsx`, `lib/quota-context.tsx`); API access through the `apiFetch` wrapper in `lib/api.ts` (throws `ApiError` with `.status`). UI primitives in `components/ui/` (shadcn-style, built on `@base-ui/react` + Tailwind v4).

## Conventions

- **Backend deps** live in `pyproject.toml` `[project].dependencies` (no `requirements.txt`). `httpx` is a *runtime* dep — the LLM adapter imports it — not a dev extra.
- **Subagents in this repo run on the strongest model (opus), not the cheapest tier.**
- **Don't bake secrets into the Docker image.** `LLM_*` env vars are injected at runtime from the gitignored `backend/.env` via `env_file` in compose.
- Chinese-language UI copy is intentional (target users are Chinese parents). Keep user-facing strings Chinese; keep code identifiers English.
- **Next.js 16 has breaking changes** vs. prior training — before writing frontend code, read the relevant guide in `frontend/node_modules/next/dist/docs/` (per `frontend/AGENTS.md`).
