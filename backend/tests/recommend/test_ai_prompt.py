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
