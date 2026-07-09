# Billing v1: Daily 3-Call Quota + 402 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Use `frontend-design` skill for UI. Steps use checkbox (`- [ ]`) tracking. **All subagents: opus** (user directive).

**Goal:** Give each user 3 free LLM calls/day; over-quota recommend requests return 402 (no LLM, no charge); the today page shows 「今日剩余 N 次」 and a dedicated exhausted state.

**Architecture:** A `today_call_count(session, user_id)` helper counts the user's `credit_ledger` rows dated today (DB-side `CURRENT_DATE`, so it's robust to the `freeze_today` test fixture). Each of the 3 recommend endpoints checks it before calling the LLM → `HTTPException(402)` if `>= settings.daily_free_calls`; otherwise proceeds and returns `remaining_free_calls` in the response. The frontend surfaces remaining in the today header and shows a 402-specific exhausted state/toast on each surface.

**Tech Stack:** Backend Python 3.11 (`/opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python`) / FastAPI / SQLAlchemy / pytest. Frontend Next 16 / React 19 / Tailwind v4 CSS-first / Vitest+RTL.

## Global Constraints

- **All subagents: opus.**
- **Quota = 3 LLM calls/day** (`settings.daily_free_calls = 3`); counted as today's `credit_ledger` rows for the user (cache hits don't count — no ledger row). Local-midnight reset via DB `CURRENT_DATE`.
- **Enforcement = hard 402** before the LLM call: do NOT call the LLM, do NOT write a ledger row when blocked.
- **`remaining_free_calls: int`** added to all 3 recommend responses (after this call).
- The token-based `credits` column stays (future billing data) but is **not** used for the quota.
- **DeepSeek key safety:** key ONLY in `backend/.env` (gitignored); never in any commit.
- **Commits local only.** DO NOT push.
- `next build`/npm network: `ALL_PROXY` unset.

---

## File Structure

**Backend — modify:**
- `backend/app/config.py` — add `daily_free_calls: int = 3`.
- `backend/app/credits.py` — add `today_call_count(session, user_id) -> int`.
- `backend/app/routers/recommend.py` — pre-check + 402 + `remaining_free_calls` in all 3 endpoints.
- `backend/tests/test_credits.py` (or a new `test_quota.py`) — `today_call_count` unit test.
- `backend/tests/routers/test_recommend_routes.py` — under-quota (remaining) + over-quota (402, no LLM, no new row) tests.

**Frontend — modify:**
- `frontend/lib/types.ts` — `remaining_free_calls: number` on `RecommendResponse` + `ByIngredientsResponse`.
- `frontend/app/(app)/page.tsx` — today header indicator + 402 exhausted state.
- swap handler (in page.tsx MealCard swap) — 402 toast.
- `frontend/app/(app)/by-ingredients/page.tsx` — 402 result-area message.

---

## Task 1: Backend — daily quota check + 402 + remaining

**Goal:** Enforce 3 calls/day on all 3 recommend endpoints; return `remaining_free_calls`.

**Files:** `app/config.py`, `app/credits.py`, `app/routers/recommend.py`, `tests/test_credits.py`, `tests/routers/test_recommend_routes.py`.

**Interfaces:**
- Produces: `today_call_count(session, user_id) -> int` (DB-side CURRENT_DATE); recommend responses gain `remaining_free_calls: int`; over-quota → `HTTPException(402, "<n> 次免费推荐已用完,明日 0:00 重置")`.
- Consumes: `settings.daily_free_calls`; `CreditLedger`; existing `_record_usage` (separate-session ledger write).

- [ ] **Step 1: Add config**

In `backend/app/config.py` `Settings`, add (near the existing `credit_input_weight`/`credit_output_weight`):
```python
    # 每日免费 LLM 调用次数(3 个推荐端点共享;本地 0 点按 DB CURRENT_DATE 重置)
    daily_free_calls: int = 3
```

- [ ] **Step 2: Write `today_call_count` test (RED)**

Append to `backend/tests/test_credits.py`:
```python
from datetime import datetime, timedelta

from app.credits import today_call_count
from app.models.account import User
from app.models.credit import CreditLedger


def test_today_call_count_counts_only_today(db_session):
    db_session.add(User(id=1, phone="13900000000"))
    db_session.flush()
    # 2 rows today (created_at server-default = now), 1 row yesterday
    for _ in range(2):
        db_session.add(CreditLedger(
            user_id=1, scenario="today", model="deepseek-chat",
            prompt_tokens=10, completion_tokens=5, total_tokens=15, credits=25,
        ))
    db_session.add(CreditLedger(
        user_id=1, scenario="today", model="deepseek-chat",
        prompt_tokens=10, completion_tokens=5, total_tokens=15, credits=25,
        created_at=datetime.utcnow() - timedelta(days=1),
    ))
    db_session.flush()
    assert today_call_count(db_session, 1) == 2
```
Run: `cd backend && unset ALL_PROXY all_proxy; /opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python -m pytest tests/test_credits.py::test_today_call_count_counts_only_today -v` → FAIL (import error).

- [ ] **Step 3: Implement `today_call_count` (GREEN)**

In `backend/app/credits.py`, add imports + function:
```python
from sqlalchemy import func, select
# (Session, settings, LLMUsage, CreditLedger already imported)

def today_call_count(session: Session, user_id: int) -> int:
    """The user's successful LLM calls today (= today's credit_ledger rows).

    Uses DB-side CURRENT_DATE (not a Python date) so it's robust to the
    frozen-date test fixture and consistent with created_at's server default.
    """
    return session.execute(
        select(func.count()).select_from(CreditLedger).where(
            CreditLedger.user_id == user_id,
            func.date(CreditLedger.created_at) == func.current_date(),
        )
    ).scalar_one()
```
Run the test → PASS.

- [ ] **Step 4: Wire pre-check + remaining into the 3 endpoints**

In `backend/app/routers/recommend.py`:
- import: `from app.credits import record_credit_deduction, today_call_count` (add `today_call_count`).
- In each of `get_today`, `swap`, `by_ingredients`, add the pre-check BEFORE `metered = MeteredLLM(llm)` and the `remaining_free_calls` in the return. Pattern (shown for `get_today`):
```python
@router.get("/today")
def get_today(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user_id)
    if today_call_count(session, user_id) >= settings.daily_free_calls:
        raise HTTPException(
            status_code=402,
            detail=f"今日 {settings.daily_free_calls} 次免费推荐已用完,明日 0:00 重置",
        )
    metered = MeteredLLM(llm)
    plan = recommend_today_ai(session, baby.id, date.today(), metered)
    _record_usage(metered, user_id=user_id, baby_id=baby.id, scenario="today")
    remaining = max(0, settings.daily_free_calls - today_call_count(session, user_id))
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "remaining_free_calls": remaining,
    }
```
Apply the same pre-check (after `_get_baby_or_404`, before `MeteredLLM`) + `remaining_free_calls` to `swap` and `by_ingredients`. `by_ingredients` keeps its `missing` field. (`HTTPException` is already imported in the router.)

- [ ] **Step 5: Route tests (under-quota + over-quota)**

In `backend/tests/routers/test_recommend_routes.py` add (using the existing `_seed`/`_auth` helpers + `replay_llm` fixture; `CreditLedger` + `settings` imports):
```python
from app.config import settings
from app.models.credit import CreditLedger


def test_today_under_quota_returns_remaining(client, db_session, seed_data, replay_llm):
    _seed(client, db_session, replay_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    # this call used 1 of the daily quota
    assert resp.json()["remaining_free_calls"] == settings.daily_free_calls - 1


def test_today_over_quota_returns_402_no_llm_no_charge(client, db_session, seed_data):
    from app.llm.scripted import ScriptedLLM
    mock = ScriptedLLM([])  # would raise if called; we assert it isn't
    _seed(client, db_session, mock)
    for _ in range(settings.daily_free_calls):
        db_session.add(CreditLedger(
            user_id=1, scenario="today", model="deepseek-chat",
            prompt_tokens=1, completion_tokens=1, total_tokens=2, credits=4,
        ))
    db_session.flush()
    before = db_session.query(CreditLedger).count()
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 402
    assert "已用完" in resp.json()["detail"]
    assert db_session.query(CreditLedger).count() == before  # no new ledger row
    assert len(mock.calls) == 0  # LLM never called
```
Run: `pytest tests/routers/test_recommend_routes.py -v` → PASS.

- [ ] **Step 6: Full suite + commit**

Run: `cd backend && unset ALL_PROXY all_proxy; /opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python -m pytest` → green (217 + 3 new). Note: existing route tests that call /today now also get `remaining_free_calls` (additive, no break). The `_seed` helper seeds `user_id=1`; confirm `today_call_count` sees the seeded rows via the shared test engine.
```bash
git add backend/app/credits.py backend/app/config.py backend/app/routers/recommend.py backend/tests
git commit -m "feat(billing): daily 3-call quota + 402 + remaining_free_calls"
```

---

## Task 2: Frontend — remaining indicator + 402 states

**Goal:** Show 「今日剩余 N 次」 on today; show a 402 exhausted state on today + toasts/result messages on swap/by-ingredients.

**Files:** `frontend/lib/types.ts`, `frontend/app/(app)/page.tsx`, swap handler, `frontend/app/(app)/by-ingredients/page.tsx`.

**Interfaces:**
- Produces: `RecommendResponse.remaining_free_calls`; today header indicator; 402 handling on 3 surfaces.
- Consumes: `ApiError.status === 402` + `error.message`.

- [ ] **Step 1: Types**

In `frontend/lib/types.ts`, add `remaining_free_calls: number` to both `RecommendResponse` and `ByIngredientsResponse`.

- [ ] **Step 2: Today header indicator (frontend-design)**

In `frontend/app/(app)/page.tsx` ready state, show a small indicator in the header: 「今日剩余 **N** 次」 where `N = data.remaining_free_calls`. N=0 → warmer/muted color (next action 402s). Small, non-intrusive, on-brand (match the header vocabulary).

- [ ] **Step 3: Today 402 exhausted state**

In the today page fetch error handling: when the caught error is `ApiError` with `status === 402`, render a dedicated 「**今日免费额度已用完**」 state (copy from `error.message`, no retry button — retrying won't help); other errors keep the existing 加载失败+重试. (Adds a `quota-exhausted` branch to the state machine.)

- [ ] **Step 4: Swap 402 toast**

In the swap handler (page.tsx MealCard swap): on `ApiError status === 402` → toast「今日额度已用完,明日再试」+ leave the card unchanged (same as the existing swap-error path, but 402-specific copy).

- [ ] **Step 5: By-ingredients 402 result message**

In `frontend/app/(app)/by-ingredients/page.tsx`: on `ApiError status === 402` → result area shows「今日额度已用完,明日再试」(distinct from the generic 查找失败).

- [ ] **Step 6: Tests + verify + commit**

- Today: mock `getToday` resolving with `remaining_free_calls: 2` → assert indicator renders; mock rejecting with `ApiError(402, "...已用完...")` → assert exhausted state + no retry.
- Swap: mock `swap` rejecting 402 → assert toast + card unchanged.
- By-ingredients: mock `byIngredients` rejecting 402 → assert 「额度已用完」 result message.
Run: `cd frontend && unset ALL_PROXY all_proxy && npm test && unset ALL_PROXY all_proxy && npm run build` → green + clean.
```bash
git add frontend
git commit -m "feat(frontend): remaining-calls indicator + 402 exhausted states"
```

---

## Task 3: Final review + live E2E + finish

- [ ] **Step 1: Final whole-branch review** (opus) over `<base>..HEAD`; fix Critical/Important; triage Minors.

- [ ] **Step 2: Live E2E** — backend + frontend running. Use the test user (or a fresh one); trigger 3 LLM calls (e.g. today load + 2 swaps, or today + by-ingredients + swap) → today header shows remaining decrementing 2→1→0 → 4th call returns 402 → today shows 「今日免费额度已用完」 + swap/by-ingredients show their 402 messages. (Reset: optionally verify yesterday's rows don't count via the unit test.)

- [ ] **Step 3: Finish branch** — `superpowers:finishing-a-development-branch` (default local merge to main). Confirm no `sk-` in any commit.

---

## Definition of Done

- Backend: `daily_free_calls=3` config; `today_call_count` (DB-side CURRENT_DATE); 3 endpoints pre-check + 402 (no LLM, no ledger row when blocked) + `remaining_free_calls` in responses; `pytest` green.
- Frontend: today 「今日剩余 N 次」 indicator; today/swap/by-ingredients 402 exhausted states; `npm run build` clean; Vitest green.
- Live E2E: 3 calls succeed → 4th 402 with correct UI; remaining decrements.
- DeepSeek key stays only in `backend/.env`; no key in any commit.
