from app.models.enums import ChokingHazardLevel, Texture
from app.rules import redlines as R
from app.rules.seed_validate import validate_recipe_structure


def _rec(recipe_builder, ingredients, **kw):
    return recipe_builder(texture=kw.pop("texture", Texture.puree), **kw), ingredients


def test_clean_recipe_no_violations(recipe, ingredient):
    rice = ingredient(name="米粉", min_age_months=6)
    rec, ings = _rec(recipe, [rice], min_age=6, max_age=9)
    assert validate_recipe_structure(rec, ings) == []


def test_min_age_gt_max_age(recipe):
    rec, ings = _rec(recipe, [], min_age=12, max_age=6)
    v = validate_recipe_structure(rec, ings)
    assert any(x.rule == "min_age_gt_max_age" for x in v)


def test_honey_in_low_min_age_recipe_rejected(recipe, ingredient):
    honey = ingredient(name=R.HONEY, min_age_months=6)
    rec, ings = _rec(recipe, [honey], min_age=6, max_age=9)
    v = validate_recipe_structure(rec, ings)
    assert any(x.rule == "honey_under_12m" for x in v)


def test_honey_in_12m_recipe_ok(recipe, ingredient):
    honey = ingredient(name=R.HONEY, min_age_months=12)
    rec, ings = _rec(recipe, [honey], min_age=12, max_age=18)
    assert validate_recipe_structure(rec, ings) == []


def test_forbidden_ingredient_rejected(recipe, ingredient):
    shark = ingredient(name="鲨鱼", min_age_months=6)
    rec, ings = _rec(recipe, [shark], min_age=6, max_age=9)
    v = validate_recipe_structure(rec, ings)
    assert any(x.rule == "forbidden_ingredient" for x in v)


def test_needs_processing_in_chunk_rejected(recipe, ingredient):
    pb = ingredient(name="花生酱", choking_hazard_level=ChokingHazardLevel.needs_processing)
    rec, ings = _rec(recipe, [pb], texture=Texture.chunk, min_age=12, max_age=18)
    v = validate_recipe_structure(rec, ings)
    assert any(x.rule == "choking_needs_processing" for x in v)


def test_needs_processing_in_puree_ok(recipe, ingredient):
    pb = ingredient(name="花生酱", choking_hazard_level=ChokingHazardLevel.needs_processing)
    rec, ings = _rec(recipe, [pb], texture=Texture.puree, min_age=6, max_age=9)
    assert validate_recipe_structure(rec, ings) == []


def test_no_warn_violations_returned(recipe, ingredient):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    rec, ings = _rec(recipe, [egg], min_age=6, max_age=9)
    v = validate_recipe_structure(rec, ings)
    assert all(x.severity == "block" for x in v)
