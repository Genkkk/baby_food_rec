from app.models.enums import ChokingHazardLevel, Texture
from app.rules.context import BabyContext, ResolvedRecipe
from app.recommend.guardrail import guardrail
from tests.rules.conftest import make_ingredient, make_recipe
from tests.recommend.conftest import make_profile


def _rr(ingredient_, recipe_id=1, name="r"):
    rec = make_recipe(name=name)
    rec.id = recipe_id
    return ResolvedRecipe(recipe=rec, ingredients=[ingredient_])


def _ctx(age=8):
    return BabyContext(age_months=age, confirmed_allergens=frozenset(), avoidance=frozenset())


def test_keep_in_pool_pick(profile, ingredient):
    rice = ingredient(name="米粉", min_age_months=6, _id=1)
    pool = {"breakfast": [_rr(rice, recipe_id=10, name="米粉糊")]}
    picks = {"breakfast": {"recipe_id": 10, "reason": "补铁"}}
    out = guardrail(picks, pool, _ctx(), profile())
    assert out["breakfast"] == {"recipe_id": 10, "reason": "补铁", "degraded": False}


def test_degrade_when_pick_out_of_pool(profile, ingredient):
    rice = ingredient(name="米粉", min_age_months=6, _id=1)
    pool = {"breakfast": [_rr(rice, recipe_id=10, name="米粉糊")]}
    picks = {"breakfast": {"recipe_id": 999, "reason": "x"}}   # not in pool
    out = guardrail(picks, pool, _ctx(), profile())
    assert out["breakfast"]["degraded"] is True
    assert out["breakfast"]["recipe_id"] == 10                 # fell back to top-1
    assert out["breakfast"]["reason"] is None


def test_degrade_when_pick_missing(profile, ingredient):
    rice = ingredient(name="米粉", min_age_months=6, _id=1)
    pool = {"breakfast": [_rr(rice, recipe_id=10, name="米粉糊")]}
    out = guardrail({}, pool, _ctx(), profile())               # no pick for breakfast
    assert out["breakfast"]["degraded"] is True
    assert out["breakfast"]["recipe_id"] == 10


def test_empty_pool_returns_none(profile):
    pool = {"breakfast": []}
    out = guardrail({}, pool, _ctx(), profile())
    assert out["breakfast"] == {"recipe_id": None, "reason": None, "degraded": False}


def test_degrade_when_pick_rule_violating(profile, ingredient):
    # pool contains a forbidden-choking ingredient recipe that slipped in un-filtered
    nut = ingredient(name="整粒花生", choking_hazard_level=ChokingHazardLevel.forbidden, _id=2)
    pool = {"breakfast": [_rr(nut, recipe_id=20, name="整粒")]}
    picks = {"breakfast": {"recipe_id": 20, "reason": "x"}}
    out = guardrail(picks, pool, _ctx(), profile())
    # is_recipe_allowed re-check fails (forbidden) -> degrade; top-1 is the same recipe,
    # so recipe_id stays 20 but degraded=True (defensive path is exercised)
    assert out["breakfast"]["degraded"] is True
