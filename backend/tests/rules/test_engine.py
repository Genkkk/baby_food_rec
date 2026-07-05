from app.models.enums import ChokingHazardLevel, Texture
from app.rules.context import ResolvedRecipe
from app.rules.engine import (
    filter_recipes, ingredient_violations, is_recipe_allowed, recipe_violations,
)


def test_ingredient_violations_collects_blocks(ingredient, ctx):
    from app.rules import redlines as R
    v = ingredient_violations(
        ingredient(name=R.HONEY, min_age_months=6), ctx(age_months=6),
    )
    rules = {x.rule for x in v}
    assert "honey_under_12m" in rules
    assert all(x.severity == "block" for x in v if x.rule != "new_high_allergen")


def test_recipe_violations_includes_recipe_and_ingredient_rules(ingredient, recipe, ctx):
    nut = ingredient(name="整粒花生", choking_hazard_level=ChokingHazardLevel.forbidden)
    rr = ResolvedRecipe(recipe=recipe(min_age=6, max_age=9, texture=Texture.puree), ingredients=[nut])
    v = recipe_violations(rr, ctx(age_months=8))
    rules = {x.rule for x in v}
    assert "choking_forbidden" in rules


def test_is_recipe_allowed_true_when_no_block(ingredient, recipe, ctx):
    rice = ingredient(name="米粉", min_age_months=6)
    rr = ResolvedRecipe(recipe=recipe(min_age=6, max_age=9), ingredients=[rice])
    assert is_recipe_allowed(rr, ctx(age_months=8)) is True


def test_is_recipe_allowed_false_when_block(ingredient, recipe, ctx):
    nut = ingredient(name="整粒花生", choking_hazard_level=ChokingHazardLevel.forbidden)
    rr = ResolvedRecipe(recipe=recipe(min_age=6, max_age=9, texture=Texture.puree), ingredients=[nut])
    assert is_recipe_allowed(rr, ctx(age_months=8)) is False


def test_warn_does_not_block(ingredient, recipe, ctx):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    rr = ResolvedRecipe(recipe=recipe(min_age=6, max_age=9), ingredients=[egg])
    # only a warn present -> still allowed
    assert is_recipe_allowed(rr, ctx(age_months=8)) is True
    rules = {x.severity for x in recipe_violations(rr, ctx(age_months=8))}
    assert "warn" in rules and "block" not in rules


def test_filter_recipes_keeps_only_allowed(ingredient, recipe, ctx):
    rice = ingredient(name="米粉", min_age_months=6)
    nut = ingredient(name="整粒花生", choking_hazard_level=ChokingHazardLevel.forbidden)
    ok = ResolvedRecipe(recipe=recipe(name="ok", min_age=6, max_age=9), ingredients=[rice])
    bad = ResolvedRecipe(recipe=recipe(name="bad", min_age=6, max_age=9, texture=Texture.puree), ingredients=[nut])
    kept = filter_recipes([ok, bad], ctx(age_months=8))
    assert [rr.recipe.name for rr in kept] == ["ok"]
