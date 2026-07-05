import json
from datetime import date

from app.models.food import Recipe
from app.models.plan import DailyPlan
from app.llm.mock import MockLLMService
from app.llm.service import LLMError
from app.recommend.ai_pipeline import recommend_today_ai
from tests.recommend.conftest import make_baby


def _rid(db_session, name):
    return db_session.query(Recipe).filter_by(name=name).one().id


def _choices(db_session):
    return {
        "breakfast": {"recipe_id": _rid(db_session, "米粉糊"), "reason": "补铁"},
        "lunch": {"recipe_id": _rid(db_session, "西兰花牛肉泥"), "reason": "蔬菜蛋白"},
        "dinner": {"recipe_id": _rid(db_session, "胡萝卜南瓜泥"), "reason": "维A"},
        "snack": {"recipe_id": _rid(db_session, "苹果泥"), "reason": "水果"},
    }


def test_normal_uses_ai_picks_and_summary(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))   # 8m
    ch = _choices(db_session)
    mock = MockLLMService([json.dumps({"choices": ch, "summary": "今天补铁为主"})])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.meals["breakfast"]["recipe_id"] == ch["breakfast"]["recipe_id"]
    assert plan.meals["lunch"]["recipe_id"] == ch["lunch"]["recipe_id"]
    assert plan.llm_explanation == "今天补铁为主"


def test_llm_fail_twice_degrades(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    mock = MockLLMService([LLMError("boom"), LLMError("boom2")])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    # degraded: each meal = a valid recipe (sort top-1), explanation None
    for meal, v in plan.meals.items():
        assert v is None or isinstance(v["recipe_id"], int)
    assert plan.llm_explanation is None


def test_retry_then_succeed(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    ch = _choices(db_session)
    mock = MockLLMService([
        LLMError("transient"),
        json.dumps({"choices": ch, "summary": "ok"}),
    ])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.meals["breakfast"]["recipe_id"] == ch["breakfast"]["recipe_id"]
    assert plan.llm_explanation == "ok"
    assert len(mock.calls) == 2


def test_parse_fail_then_succeed(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    ch = _choices(db_session)
    mock = MockLLMService([
        "not json at all",
        json.dumps({"choices": ch, "summary": "ok"}),
    ])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.llm_explanation == "ok"
    assert len(mock.calls) == 2


def test_guardrail_degrades_out_of_pool_pick(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    # breakfast pick is a DINNER recipe id -> not in breakfast pool -> degrade
    bad_id = _rid(db_session, "胡萝卜南瓜泥")  # dinner recipe
    choices = {
        "breakfast": {"recipe_id": bad_id, "reason": "x"},
        "lunch": {"recipe_id": _rid(db_session, "西兰花牛肉泥"), "reason": "y"},
        "dinner": {"recipe_id": _rid(db_session, "胡萝卜南瓜泥"), "reason": "z"},
        "snack": {"recipe_id": _rid(db_session, "苹果泥"), "reason": "w"},
    }
    mock = MockLLMService([json.dumps({"choices": choices, "summary": "s"})])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    # breakfast degraded: not the bad dinner id; must be a breakfast seed recipe
    bf = plan.meals["breakfast"]["recipe_id"]
    assert bf != bad_id
    assert db_session.get(Recipe, bf).meal_type == "breakfast"


def test_cache_hit_returns_existing_no_llm_call(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(DailyPlan(baby_id=baby.id, date=date(2026, 7, 5), meals={}, llm_explanation="cached"))
    db_session.flush()
    mock = MockLLMService(["should-not-be-used"])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.llm_explanation == "cached"
    assert len(mock.calls) == 0


def test_cache_upgrades_rule_only_row(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(DailyPlan(baby_id=baby.id, date=date(2026, 7, 5), meals={}, llm_explanation=None))
    db_session.flush()
    ch = _choices(db_session)
    mock = MockLLMService([json.dumps({"choices": ch, "summary": "upgraded"})])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.llm_explanation == "upgraded"
    assert db_session.query(DailyPlan).filter_by(baby_id=baby.id).count() == 1
