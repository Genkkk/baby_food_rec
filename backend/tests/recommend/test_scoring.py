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
