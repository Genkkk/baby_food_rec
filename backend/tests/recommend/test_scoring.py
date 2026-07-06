from app.rules.context import ResolvedRecipe
from app.recommend.scoring import sort_key
from tests.rules.conftest import make_recipe


def _rr(name, ingredient_names, recipe_id=None, tags=None):
    from tests.rules.conftest import make_ingredient
    ings = [make_ingredient(name=n) for n in ingredient_names]
    rec = make_recipe(name=name)
    if recipe_id is not None:
        rec.id = recipe_id
    if tags is not None:
        rec.tags = list(tags)
    return ResolvedRecipe(recipe=rec, ingredients=ings)


def test_liked_ranks_above_neutral(profile):
    liked = profile(liked_targets=frozenset({"牛肉"}))
    a = _rr("牛肉糊", ["牛肉"], recipe_id=1)
    b = _rr("米糊", ["米粉"], recipe_id=2)
    items = sorted([a, b], key=lambda rr: sort_key(rr, liked))
    assert items[0].recipe.name == "牛肉糊"


def test_disliked_ranks_below(profile):
    p = profile(disliked_targets=frozenset({"胡萝卜"}))
    a = _rr("胡萝卜泥", ["胡萝卜"], recipe_id=1)
    b = _rr("米糊", ["米粉"], recipe_id=2)
    items = sorted([a, b], key=lambda rr: sort_key(rr, p))
    assert items[0].recipe.name == "米糊"


def test_recent_recipe_ranks_below(profile):
    p = profile(recent_recipe_ids=frozenset({1}))
    a = _rr("近期吃过", ["米粉"], recipe_id=1)
    b = _rr("没吃过", ["米粉"], recipe_id=2)
    items = sorted([a, b], key=lambda rr: sort_key(rr, p))
    assert items[0].recipe.name == "没吃过"


def test_tags_count_as_targets(profile):
    p = profile(liked_targets=frozenset({"补铁"}))
    a = _rr("补铁牛肉", ["牛肉"], recipe_id=1, tags=["补铁"])
    b = _rr("米糊", ["米粉"], recipe_id=2)
    items = sorted([a, b], key=lambda rr: sort_key(rr, p))
    assert items[0].recipe.name == "补铁牛肉"


def test_observing_ingredient_boosted_above_non_observing(profile, ingredient, recipe):
    from app.models.enums import ChokingHazardLevel
    from app.rules.context import ResolvedRecipe
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    rice = ingredient(name="米粉", _id=1)
    p = profile(age_months=8, observing_ingredient_id=7)
    rr_egg = ResolvedRecipe(recipe=recipe(name="蛋糊"), ingredients=[egg])
    rr_rice = ResolvedRecipe(recipe=recipe(name="米糊"), ingredients=[rice])
    items = sorted([rr_egg, rr_rice], key=lambda rr: sort_key(rr, p))
    assert items[0].recipe.name == "蛋糊"  # observing ingredient boosted


def test_no_boost_when_observing_is_none(profile, ingredient, recipe):
    from app.rules.context import ResolvedRecipe
    rice = ingredient(name="米粉", _id=1)
    meat = ingredient(name="牛肉", _id=2)
    p = profile(age_months=8, observing_ingredient_id=None)
    rr1 = ResolvedRecipe(recipe=recipe(name="a"), ingredients=[rice])
    rr2 = ResolvedRecipe(recipe=recipe(name="b"), ingredients=[meat])
    # both have same sort_key (no disliked/recent/liked/observing) → stable sort
    assert sort_key(rr1, p) == sort_key(rr2, p)
