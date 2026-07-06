from app.recommend.ai_prompt import build_prompt, parse_response


def test_build_prompt_has_system_user_and_offers_candidate():
    from tests.rules.conftest import make_ingredient, make_recipe
    from app.rules.context import ResolvedRecipe
    from tests.recommend.conftest import make_profile
    rr = ResolvedRecipe(make_recipe(name="米粉糊", _id=42), [make_ingredient(name="米粉")])
    p = make_profile(age_months=8)
    msgs = build_prompt(p, {"breakfast": [rr]})
    assert msgs[0]["role"] == "system"
    assert msgs[1]["role"] == "user"
    assert "米粉糊" in msgs[1]["content"]
    assert "42" in msgs[1]["content"]


def test_parse_valid_json():
    text = '{"choices": {"breakfast": {"recipe_id": 1, "reason": "补铁"}}, "summary": "今天补铁"}'
    out = parse_response(text)
    assert out == {"choices": {"breakfast": {"recipe_id": 1, "reason": "补铁"}}, "summary": "今天补铁"}


def test_parse_json_inside_fence_and_prose():
    text = '好的。\n```json\n{"choices": {}, "summary": "x"}\n```\n以上。'
    out = parse_response(text)
    assert out is not None and out["summary"] == "x"


def test_parse_missing_summary_returns_none():
    assert parse_response('{"choices": {}}') is None


def test_parse_bad_recipe_id_type_returns_none():
    assert parse_response('{"choices": {"breakfast": {"recipe_id": "x", "reason": "r"}}, "summary": "s"}') is None


def test_parse_no_json_returns_none():
    assert parse_response("no json here") is None


def test_build_swap_prompt_offers_candidate_and_meal():
    from tests.rules.conftest import make_ingredient, make_recipe
    from app.rules.context import ResolvedRecipe
    from tests.recommend.conftest import make_profile
    from app.recommend.ai_prompt import build_swap_prompt
    rr = ResolvedRecipe(make_recipe(name="鸡肉糊", _id=7), [make_ingredient(name="鸡肉")])
    msgs = build_swap_prompt(make_profile(age_months=8), "lunch", [rr])
    assert msgs[0]["role"] == "system"
    assert "lunch" in msgs[1]["content"]
    assert "鸡肉糊" in msgs[1]["content"]


def test_build_by_ingredients_prompt_includes_missing():
    from tests.rules.conftest import make_ingredient, make_recipe
    from app.rules.context import ResolvedRecipe
    from tests.recommend.conftest import make_profile
    from app.recommend.ai_prompt import build_by_ingredients_prompt
    rr = ResolvedRecipe(
        make_recipe(name="牛肉西兰花泥", _id=5),
        [make_ingredient(name="牛肉"), make_ingredient(name="西兰花")],
    )
    msgs = build_by_ingredients_prompt(make_profile(age_months=8), "lunch", [rr], {"牛肉"})
    user = msgs[1]["content"]
    assert "牛肉西兰花泥" in user
    assert "西兰花" in user and "missing" in user   # 西兰花 is missing


def test_build_prompt_includes_observation_hint_when_observing():
    from tests.rules.conftest import make_ingredient, make_recipe
    from app.rules.context import ResolvedRecipe
    from tests.recommend.conftest import make_profile
    from app.recommend.ai_prompt import build_prompt
    rr = ResolvedRecipe(make_recipe(name="蛋黄糊", _id=5), [make_ingredient(name="蛋黄")])
    p = make_profile(age_months=8, observing_ingredient_id=5)
    msgs = build_prompt(p, {"breakfast": [rr]})
    system_text = msgs[0]["content"]
    assert "观察" in system_text or "observing" in system_text.lower()


def test_build_prompt_no_observation_hint_when_none():
    from tests.rules.conftest import make_ingredient, make_recipe
    from app.rules.context import ResolvedRecipe
    from tests.recommend.conftest import make_profile
    from app.recommend.ai_prompt import build_prompt
    rr = ResolvedRecipe(make_recipe(name="米糊", _id=5), [make_ingredient(name="米粉")])
    p = make_profile(age_months=8, observing_ingredient_id=None)
    msgs = build_prompt(p, {"breakfast": [rr]})
    system_text = msgs[0]["content"]
    assert "观察" not in system_text
