import json
from datetime import date, datetime, timedelta, timezone
from app.auth import create_access_token
from app.billing.quota import reserve_quota_slot
from app.config import settings
from app.llm.scripted import ScriptedLLM
from app.models.account import User, Baby
from app.models.credit import CreditLedger
from app.models.food import Recipe
from app.routers.recommend import get_llm_service


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def _seed(client, db_session, mock_llm):
    """Override get_llm_service + seed user/baby."""
    from app.routers.recommend import get_llm_service
    client.app.dependency_overrides[get_llm_service] = lambda: mock_llm
    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()


def _make_vip(db_session, user_id=1):
    """Upgrade the seeded user to VIP (membership active for 5 days).
    Used by tests that exercise VIP-only endpoints (by-ingredients) or
    VIP-tier quota cap."""
    user = db_session.query(User).filter_by(id=user_id).one()
    user.tier = "vip"
    user.membership_expires_at = datetime.now(timezone.utc) + timedelta(days=5)
    db_session.flush()


def _exhaust_free_quota(db_session, user_id=1):
    """Pre-fill the daily_quota_usage counter to the free-tier cap so the
    next reserve_quota_slot() fails → 402. Uses the production quota function
    (CURRENT_DATE) so the seed matches what the route reads."""
    for _ in range(settings.daily_free_calls):
        reserve_quota_slot(db_session, user_id, settings.daily_free_calls)
    db_session.flush()


def _rid(db_session, name):
    return db_session.query(Recipe).filter_by(name=name).one().id


def test_get_today_returns_meals(client, db_session, seed_data, replay_llm):
    # Replay of recorded real DeepSeek response. LLM picks real recipes;
    # summary fields (name etc.) are attached by the router.
    _seed(client, db_session, replay_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    meals = body["meals"]
    assert set(meals.keys()) == {"breakfast", "lunch", "dinner", "snack"}
    # llm_explanation non-empty => the LLM actually answered (not rule degrade).
    # If the replay fixture is missing, RecorderLLMService raises LLMError,
    # the pipeline degrades (explanation None), and this assertion fails —
    # surfacing "fixture missing" instead of silently passing via degrade.
    assert isinstance(body["llm_explanation"], str) and body["llm_explanation"]
    # At least one populated meal from real DeepSeek; each carries summary fields.
    populated = [v for v in meals.values() if v]
    assert populated, "expected at least one populated meal"
    for meal in populated:
        assert isinstance(meal["name"], str) and meal["name"]
        assert "recipe_id" in meal
        assert "texture" in meal
        assert "prep_min" in meal
        assert "cook_min" in meal
        assert "tags" in meal


def test_swap_changes_meal(client, db_session, seed_data, replay_llm):
    # first get today's plan (replay); swap uses a second recorded response.
    _seed(client, db_session, replay_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.json()["llm_explanation"]  # LLM answered, not degraded
    bf_id = resp.json()["meals"]["breakfast"]["recipe_id"]
    # swap breakfast
    resp2 = client.post("/api/recommend/swap", json={
        "meal": "breakfast", "exclude_recipe_id": bf_id
    }, headers=_auth())
    assert resp2.status_code == 200
    assert resp2.json()["llm_explanation"]  # swap LLM call also answered
    new_bf = resp2.json()["meals"]["breakfast"]["recipe_id"]
    assert new_bf != bf_id
    # swap response also carries the summary
    assert resp2.json()["meals"]["breakfast"]["name"]


def test_by_ingredients_returns_missing(client, db_session, seed_data, replay_llm):
    # by-ingredients is VIP-only (FREE → 403); upgrade for the positive case.
    _seed(client, db_session, replay_llm)
    _make_vip(db_session)
    resp = client.post("/api/recommend/by-ingredients", json={
        "meal": "lunch", "ingredients": ["牛肉"]
    }, headers=_auth())
    assert resp.status_code == 200
    data = resp.json()
    assert "meals" in data
    assert "missing" in data
    assert isinstance(data["missing"], list)
    assert data["llm_explanation"]  # LLM answered, not degraded


def test_no_token_rejected(client):
    resp = client.get("/api/recommend/today")
    assert resp.status_code == 401


def _today_choices(db_session):
    return {
        "breakfast": {"recipe_id": _rid(db_session, "米粉糊"), "reason": "补铁"},
        "lunch": {"recipe_id": _rid(db_session, "西兰花牛肉泥"), "reason": "蔬菜蛋白"},
        "dinner": {"recipe_id": _rid(db_session, "胡萝卜南瓜泥"), "reason": "维A"},
        "snack": {"recipe_id": _rid(db_session, "苹果泥"), "reason": "水果"},
    }


def test_today_records_credit_on_llm_success(client, db_session, seed_data):
    # Stays on ScriptedLLM with exact-token usage so the credit-math assertion
    # (50*1 + 20*3 == 110) is deterministic; replay usage would be non-fixed.
    ch = _today_choices(db_session)
    body = json.dumps({"choices": ch, "summary": "今天补铁"})
    mock_llm = ScriptedLLM([{
        "content": body,
        "usage": {"prompt_tokens": 50, "completion_tokens": 20, "total_tokens": 70},
    }])
    _seed(client, db_session, mock_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    rows = db_session.query(CreditLedger).all()
    assert len(rows) == 1
    row = rows[0]
    assert row.scenario == "today"
    assert row.prompt_tokens == 50
    assert row.completion_tokens == 20
    assert row.total_tokens == 70
    # credits = 50*1 + 20*3 = 110 (input weight 1, output weight 3)
    assert row.credits == 110
    assert row.user_id == 1


def test_today_degrade_writes_no_credit(client, db_session, seed_data):
    # ScriptedLLM([]) -> LLMError on every call -> rule degrade, usage None.
    # Retained on ScriptedLLM to exercise the rule-based fallback path that
    # replay (real LLM) does not cover.
    mock_llm = ScriptedLLM([])
    _seed(client, db_session, mock_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    assert db_session.query(CreditLedger).count() == 0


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
    # Quota source of truth is the daily_quota_usage counter (T3); ledger rows
    # no longer gate the cap. Pre-fill the counter to the free-tier cap.
    _exhaust_free_quota(db_session)
    before = db_session.query(CreditLedger).count()
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 402
    assert "已用完" in resp.json()["detail"]
    assert db_session.query(CreditLedger).count() == before  # no new ledger row
    assert len(mock.calls) == 0  # LLM never called


def test_today_view_only_when_quota_exhausted_with_cached_plan(client, db_session, seed_data):
    # Quota exhausted BUT today's DailyPlan is cached -> 200 with cached meals
    # + explanation + remaining=0. Pure read: no LLM call, no new ledger row.
    # This is the view-only path: users who spent their 3 calls can still
    # VIEW the plan they already generated by reloading /today.
    from app.models.plan import DailyPlan
    mock = ScriptedLLM([])  # would raise if called; we assert it isn't
    _seed(client, db_session, mock)
    # Exhaust quota via the counter table (quota source of truth post-T3).
    _exhaust_free_quota(db_session)
    # Seed a cached DailyPlan for today (FROZEN_TODAY = 2026-07-05, pinned by
    # the autouse freeze_today fixture in routers/conftest.py).
    baby = db_session.query(Baby).filter_by(user_id=1).one()
    bf_id = _rid(db_session, "米粉糊")
    db_session.add(DailyPlan(
        baby_id=baby.id,
        date=date(2026, 7, 5),
        meals={"breakfast": {"recipe_id": bf_id}, "lunch": None, "dinner": None, "snack": None},
        llm_explanation="cached explanation text",
    ))
    db_session.flush()
    before = db_session.query(CreditLedger).count()
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    assert body["meals"]["breakfast"]["recipe_id"] == bf_id
    assert body["meals"]["breakfast"]["name"]  # summary attached by router
    assert body["meals"]["lunch"] is None      # null meals preserved
    assert body["llm_explanation"] == "cached explanation text"
    assert body["remaining_today"] == 0
    assert body["remaining_free_calls"] == 0  # back-compat alias
    assert len(mock.calls) == 0                 # LLM never called (pure read)
    assert db_session.query(CreditLedger).count() == before  # no new ledger row


# --- Out-of-range (B): <6mo / >24mo -> canned plan, no LLM call, no charge ---

# FROZEN_TODAY = 2026-07-05 (from routers/conftest.py). birth_date picks that
# land just outside the 6-24mo window:
#   2026-02-05 -> 5 completed months (<6)
#   2024-04-05 -> 27 completed months (>24)

def test_today_under_6mo_returns_canned_no_charge(client, db_session, seed_data):
    from app.recommend.ai_pipeline import _UNDER_6_MSG
    mock = ScriptedLLM([])  # would raise if called; we assert it isn't
    client.app.dependency_overrides[get_llm_service] = lambda: mock
    db_session.add(User(phone="13800000000", id=1))
    # 2026-07-05 - 2026-02-05 = 5 completed months (<6).
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2026, 2, 5)))
    db_session.flush()
    before_ledger = db_session.query(CreditLedger).count()
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    meals = body["meals"]
    assert set(meals.keys()) == {"breakfast", "lunch", "dinner", "snack"}
    assert all(v is None for v in meals.values())  # all-null plan
    assert body["llm_explanation"] == _UNDER_6_MSG
    # Quota untouched: remaining == full daily allowance.
    assert body["remaining_free_calls"] == settings.daily_free_calls
    # LLM never called.
    assert len(mock.calls) == 0
    # No new ledger row -> no charge.
    assert db_session.query(CreditLedger).count() == before_ledger


def test_today_over_24mo_returns_canned_no_charge(client, db_session, seed_data):
    from app.recommend.ai_pipeline import _OVER_24_MSG
    mock = ScriptedLLM([])  # would raise if called; we assert it isn't
    client.app.dependency_overrides[get_llm_service] = lambda: mock
    db_session.add(User(phone="13800000000", id=1))
    # 2026-07-05 - 2024-04-05 = 27 completed months (>24).
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2024, 4, 5)))
    db_session.flush()
    before_ledger = db_session.query(CreditLedger).count()
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    meals = body["meals"]
    assert set(meals.keys()) == {"breakfast", "lunch", "dinner", "snack"}
    assert all(v is None for v in meals.values())  # all-null plan
    assert body["llm_explanation"] == _OVER_24_MSG
    assert body["remaining_free_calls"] == settings.daily_free_calls
    assert len(mock.calls) == 0
    assert db_session.query(CreditLedger).count() == before_ledger


def test_today_under_6mo_caches_canned_plan_for_free_reload(client, db_session, seed_data):
    # First GET writes the canned plan; a second GET (even quota-exhausted)
    # hits the view-only path and returns the SAME canned plan — no LLM, no
    # new ledger row. This proves the guard caches (not just returns).
    from app.models.plan import DailyPlan
    mock = ScriptedLLM([])
    client.app.dependency_overrides[get_llm_service] = lambda: mock
    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2026, 2, 5)))
    db_session.flush()
    # First call -> canned plan written.
    resp1 = client.get("/api/recommend/today", headers=_auth())
    assert resp1.status_code == 200
    # The canned plan IS cached for today.
    baby = db_session.query(Baby).filter_by(user_id=1).one()
    cached = db_session.query(DailyPlan).filter_by(
        baby_id=baby.id, date=date(2026, 7, 5)
    ).one()
    assert cached.llm_explanation is not None  # canned text
    assert all(v is None for v in cached.meals.values())
    # Exhaust quota via counter table, then reload — view-only path serves the
    # canned cache.
    _exhaust_free_quota(db_session)
    before = db_session.query(CreditLedger).count()
    resp2 = client.get("/api/recommend/today", headers=_auth())
    assert resp2.status_code == 200
    assert resp2.json()["llm_explanation"] == resp1.json()["llm_explanation"]
    assert resp2.json()["remaining_today"] == 0  # view-only, no charge
    assert resp2.json()["remaining_free_calls"] == 0  # alias
    assert len(mock.calls) == 0
    assert db_session.query(CreditLedger).count() == before


# --- POST /today/regenerate (C): force fresh plan, quota-gated, invalidate-first ---

def test_regenerate_in_range_returns_fresh_plan_and_charges(client, db_session, seed_data, replay_llm):
    _seed(client, db_session, replay_llm)
    # First, GET /today to cache a plan + spend 1 quota call.
    resp1 = client.get("/api/recommend/today", headers=_auth())
    assert resp1.status_code == 200
    first_meals = resp1.json()["meals"]
    first_explanation = resp1.json()["llm_explanation"]
    assert resp1.json()["remaining_free_calls"] == settings.daily_free_calls - 1
    # Regenerate -> 200, fresh plan, quota -1 again.
    resp2 = client.post("/api/recommend/today/regenerate", headers=_auth())
    assert resp2.status_code == 200
    body = resp2.json()
    assert set(body["meals"].keys()) == {"breakfast", "lunch", "dinner", "snack"}
    assert isinstance(body["llm_explanation"], str) and body["llm_explanation"]
    assert body["remaining_free_calls"] == settings.daily_free_calls - 2
    # Cached plan for today was replaced (DailyPlan row still singular).
    from app.models.plan import DailyPlan
    baby = db_session.query(Baby).filter_by(user_id=1).one()
    plans = db_session.query(DailyPlan).filter_by(
        baby_id=baby.id, date=date(2026, 7, 5)
    ).all()
    assert len(plans) == 1
    # And ledger now has 2 rows (GET + regenerate).
    assert db_session.query(CreditLedger).filter_by(scenario="today").count() == 2


def test_regenerate_exhausted_returns_402(client, db_session, seed_data):
    mock = ScriptedLLM([])  # would raise if called; we assert it isn't
    _seed(client, db_session, mock)
    # Exhaust the free-tier quota via the counter table (new in T3).
    _exhaust_free_quota(db_session)
    before = db_session.query(CreditLedger).count()
    resp = client.post("/api/recommend/today/regenerate", headers=_auth())
    assert resp.status_code == 402
    assert "已用完" in resp.json()["detail"]
    assert len(mock.calls) == 0
    assert db_session.query(CreditLedger).count() == before  # no new row


def test_regenerate_out_of_range_returns_canned_no_charge(client, db_session, seed_data):
    from app.recommend.ai_pipeline import _OVER_24_MSG
    mock = ScriptedLLM([])  # would raise if called; we assert it isn't
    client.app.dependency_overrides[get_llm_service] = lambda: mock
    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2024, 4, 5)))  # 27mo
    db_session.flush()
    before_ledger = db_session.query(CreditLedger).count()
    resp = client.post("/api/recommend/today/regenerate", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    assert all(v is None for v in body["meals"].values())
    assert body["llm_explanation"] == _OVER_24_MSG
    # Out-of-range -> (B) guard fires -> llm untouched -> no charge.
    assert body["remaining_free_calls"] == settings.daily_free_calls
    assert len(mock.calls) == 0
    assert db_session.query(CreditLedger).count() == before_ledger


def test_regenerate_drops_cached_plan_and_generates_fresh(client, db_session, seed_data):
    # Seed a cached DailyPlan for today with non-None llm_explanation; that
    # cache would short-circuit GET /today (and recommend_today_ai).
    # regenerate MUST invalidate_first -> drop it -> generate a fresh plan.
    # We prove invalidate-first by checking the response carries the FRESH
    # LLM summary, NOT the stale cache's text, AND that the all-null stale
    # meals were replaced with populated picks from the LLM.
    from app.models.plan import DailyPlan
    ch = _today_choices(db_session)
    fresh_body = json.dumps({"choices": ch, "summary": "fresh from regenerate"})
    mock_llm = ScriptedLLM([{
        "content": fresh_body,
        "usage": {"prompt_tokens": 50, "completion_tokens": 20, "total_tokens": 70},
    }])
    _seed(client, db_session, mock_llm)
    baby = db_session.query(Baby).filter_by(user_id=1).one()
    db_session.add(DailyPlan(
        baby_id=baby.id,
        date=date(2026, 7, 5),
        meals={"breakfast": None, "lunch": None, "dinner": None, "snack": None},
        llm_explanation="STALE CACHE — should be dropped",
    ))
    db_session.flush()
    resp = client.post("/api/recommend/today/regenerate", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    # Stale cache was invalidated; new plan carries the fresh LLM summary.
    assert body["llm_explanation"] == "fresh from regenerate"
    assert body["llm_explanation"] != "STALE CACHE — should be dropped"
    # Stale meals were all-null; regenerated meals are now populated by LLM.
    populated = [v for v in body["meals"].values() if v]
    assert populated, "regenerate should have produced populated meals, not the stale all-null cache"
    assert body["remaining_free_calls"] == settings.daily_free_calls - 1
    assert len(mock_llm.calls) == 1  # LLM called exactly once for the fresh plan

