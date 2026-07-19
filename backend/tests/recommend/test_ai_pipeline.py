import json
from datetime import date

from app.models.food import Recipe
from app.models.plan import DailyPlan
from app.llm.scripted import ScriptedLLM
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
    mock = ScriptedLLM([json.dumps({"choices": ch, "summary": "今天补铁为主"})])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.meals["breakfast"]["recipe_id"] == ch["breakfast"]["recipe_id"]
    assert plan.meals["lunch"]["recipe_id"] == ch["lunch"]["recipe_id"]
    assert plan.llm_explanation == "今天补铁为主"


def test_llm_fail_twice_degrades(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    mock = ScriptedLLM([LLMError("boom"), LLMError("boom2")])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    # degraded: each meal = a valid recipe (sort top-1), explanation None
    for meal, v in plan.meals.items():
        assert v is None or isinstance(v["recipe_id"], int)
    assert plan.llm_explanation is None


def test_retry_then_succeed(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    ch = _choices(db_session)
    mock = ScriptedLLM([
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
    mock = ScriptedLLM([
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
    mock = ScriptedLLM([json.dumps({"choices": choices, "summary": "s"})])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    # breakfast degraded: not the bad dinner id; must be a breakfast seed recipe
    bf = plan.meals["breakfast"]["recipe_id"]
    assert bf != bad_id
    assert db_session.get(Recipe, bf).meal_type == "breakfast"


def test_cache_hit_returns_existing_no_llm_call(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(DailyPlan(baby_id=baby.id, date=date(2026, 7, 5), meals={}, llm_explanation="cached"))
    db_session.flush()
    mock = ScriptedLLM(["should-not-be-used"])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.llm_explanation == "cached"
    assert len(mock.calls) == 0


def test_cache_upgrades_rule_only_row(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(DailyPlan(baby_id=baby.id, date=date(2026, 7, 5), meals={}, llm_explanation=None))
    db_session.flush()
    ch = _choices(db_session)
    mock = ScriptedLLM([json.dumps({"choices": ch, "summary": "upgraded"})])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.llm_explanation == "upgraded"
    assert db_session.query(DailyPlan).filter_by(baby_id=baby.id).count() == 1


def test_swap_writes_a_different_recipe(seed_data, db_session):
    from app.recommend.ai_pipeline import recommend_swap_ai
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    bf_id = _rid(db_session, "米粉糊")
    plan = DailyPlan(baby_id=baby.id, date=date(2026, 7, 5),
                     meals={"breakfast": {"recipe_id": bf_id}}, llm_explanation="x")
    db_session.add(plan); db_session.flush()
    # mock returns 花生酱米糊 (id=11) — which is sort position 2, NOT top-1 (蛋黄强化铁米粉, id=5).
    # If the bug (degrade to top-1) existed, result would be id=5; correct behavior = id=11.
    new_id = _rid(db_session, "花生酱米糊")
    mock = ScriptedLLM([json.dumps({"choices": {"breakfast": {"recipe_id": new_id, "reason": "换口味"}},
                                        "summary": "换"})])
    out = recommend_swap_ai(db_session, baby.id, date(2026, 7, 5), "breakfast", mock, exclude_recipe_id=bf_id)
    assert out.meals["breakfast"]["recipe_id"] == new_id   # LLM pick honored, not degraded


def test_swap_no_change_when_pool_empty_after_exclude(seed_data, db_session):
    from app.recommend.ai_pipeline import recommend_swap_ai
    from app.models.enums import AllergenType
    from app.models.profile import BabyAllergen
    # 6-9mo dinner candidates after T3 enrichment: 胡萝卜南瓜泥(无过敏原),
    # 鳕鱼胡萝卜泥(鱼), 三文鱼山药泥(鱼), 菠菜蛋黄米糊(蛋). A baby confirmed-allergic
    # to 蛋+鱼 has exactly ONE allowed candidate (胡萝卜南瓜泥). Excluding it -> empty
    # pool -> plan unchanged, LLM not called.
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group="蛋", type=AllergenType.confirmed))
    db_session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group="鱼", type=AllergenType.confirmed))
    db_session.flush()
    dinner_id = _rid(db_session, "胡萝卜南瓜泥")
    plan = DailyPlan(baby_id=baby.id, date=date(2026, 7, 5),
                     meals={"dinner": {"recipe_id": dinner_id}}, llm_explanation="x")
    db_session.add(plan); db_session.flush()
    mock = ScriptedLLM(["unused"])
    out = recommend_swap_ai(db_session, baby.id, date(2026, 7, 5), "dinner", mock, exclude_recipe_id=dinner_id)
    assert out.meals["dinner"]["recipe_id"] == dinner_id   # unchanged
    assert len(mock.calls) == 0                           # LLM not called (early return)


def test_swap_generates_plan_if_missing(seed_data, db_session):
    from app.recommend.ai_pipeline import recommend_swap_ai
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    # no pre-existing plan -> swap first calls recommend_today_ai, then swaps
    ch = _choices(db_session)
    gen = json.dumps({"choices": ch, "summary": "init"})
    swap_id = _rid(db_session, "蛋黄强化铁米粉")
    sw = json.dumps({"choices": {"breakfast": {"recipe_id": swap_id, "reason": "r"}}, "summary": "s"})
    mock = ScriptedLLM([gen, sw])
    out = recommend_swap_ai(db_session, baby.id, date(2026, 7, 5), "breakfast", mock, exclude_recipe_id=ch["breakfast"]["recipe_id"])
    assert out.meals["breakfast"]["recipe_id"] == swap_id


def test_swap_llm_fail_degrades_to_top1(seed_data, db_session):
    from app.recommend.ai_pipeline import recommend_swap_ai
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    bf_id = _rid(db_session, "米粉糊")
    plan = DailyPlan(baby_id=baby.id, date=date(2026, 7, 5),
                     meals={"breakfast": {"recipe_id": bf_id}}, llm_explanation="x")
    db_session.add(plan); db_session.flush()
    mock = ScriptedLLM([LLMError("x"), LLMError("y")])
    out = recommend_swap_ai(db_session, baby.id, date(2026, 7, 5), "breakfast", mock, exclude_recipe_id=bf_id)
    assert out.meals["breakfast"]["recipe_id"] != bf_id    # degraded to a different candidate
    assert len(mock.calls) == 2


def test_by_ingredients_writes_best_match_with_missing(seed_data, db_session):
    from app.recommend.ai_pipeline import recommend_by_ingredients_ai
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    # user has 牛肉 but not 西兰花 -> 西兰花牛肉泥 matches, missing 西兰花
    target_id = _rid(db_session, "西兰花牛肉泥")
    mock = ScriptedLLM([json.dumps({"choices": {"lunch": {"recipe_id": target_id, "reason": "补铁"}},
                                      "summary": "s"})])
    plan, missing = recommend_by_ingredients_ai(db_session, baby.id, date(2026, 7, 5), "lunch", ["牛肉"], mock)
    assert plan.meals["lunch"]["recipe_id"] == target_id
    assert "西兰花" in missing


def test_by_ingredients_safety_allergen_never_recommended(seed_data, db_session):
    from app.models.enums import AllergenType
    from app.models.profile import BabyAllergen
    from app.recommend.ai_pipeline import recommend_by_ingredients_ai
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group="蛋", type=AllergenType.confirmed))
    db_session.flush()
    # user has 蛋黄 -> 蛋黄强化铁米粉 matches ingredient BUT is rule-blocked (蛋 allergen)
    egg_recipe_id = _rid(db_session, "蛋黄强化铁米粉")
    mock = ScriptedLLM([json.dumps({"choices": {"breakfast": {"recipe_id": egg_recipe_id, "reason": "x"}},
                                      "summary": "s"})])
    plan, _ = recommend_by_ingredients_ai(db_session, baby.id, date(2026, 7, 5), "breakfast", ["蛋黄"], mock)
    # guardrail degrades the egg pick -> breakfast is NOT the egg recipe
    assert plan.meals["breakfast"]["recipe_id"] != egg_recipe_id


def test_by_ingredients_llm_fail_degrades_to_least_missing(seed_data, db_session):
    from app.recommend.ai_pipeline import recommend_by_ingredients_ai
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    mock = ScriptedLLM([LLMError("x"), LLMError("y")])
    # user has both 牛肉+西兰花 -> 西兰花牛肉泥 has 0 missing -> should be the degrade top-1
    target_id = _rid(db_session, "西兰花牛肉泥")
    plan, missing = recommend_by_ingredients_ai(db_session, baby.id, date(2026, 7, 5), "lunch", ["牛肉", "西兰花"], mock)
    assert plan.meals["lunch"]["recipe_id"] == target_id
    assert missing == []


def test_swap_persists_after_expire_reload(seed_data, db_session):
    from app.recommend.ai_pipeline import recommend_swap_ai
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    bf_id = _rid(db_session, "米粉糊")
    plan = DailyPlan(baby_id=baby.id, date=date(2026, 7, 5),
                     meals={"breakfast": {"recipe_id": bf_id}}, llm_explanation="x")
    db_session.add(plan); db_session.flush()
    new_id = _rid(db_session, "花生酱米糊")
    mock = ScriptedLLM([json.dumps({"choices": {"breakfast": {"recipe_id": new_id, "reason": "r"}},
                                        "summary": "s"})])
    recommend_swap_ai(db_session, baby.id, date(2026, 7, 5), "breakfast", mock, exclude_recipe_id=bf_id)
    # expire + reload to prove persistence
    db_session.expire_all()
    reloaded = db_session.get(DailyPlan, plan.id)
    assert reloaded.meals["breakfast"]["recipe_id"] == new_id


def test_by_ingredients_persists_after_expire_reload(seed_data, db_session):
    from app.recommend.ai_pipeline import recommend_by_ingredients_ai
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    target_id = _rid(db_session, "西兰花牛肉泥")
    mock = ScriptedLLM([json.dumps({"choices": {"lunch": {"recipe_id": target_id, "reason": "r"}},
                                       "summary": "s"})])
    plan, _ = recommend_by_ingredients_ai(db_session, baby.id, date(2026, 7, 5), "lunch", ["牛肉"], mock)
    # expire + reload
    db_session.expire_all()
    reloaded = db_session.get(DailyPlan, plan.id)
    assert reloaded.meals["lunch"]["recipe_id"] == target_id
