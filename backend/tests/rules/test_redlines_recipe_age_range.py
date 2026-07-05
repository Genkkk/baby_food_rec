import pytest
from app.rules.context import ResolvedRecipe
from app.rules.redlines import recipe_age_range_rule


def test_in_range_ok(make_recipe_fixture, ctx):
    rr = ResolvedRecipe(recipe=make_recipe_fixture(min_age=6, max_age=12), ingredients=[])
    assert recipe_age_range_rule(rr, ctx(age_months=8)) == []


def test_below_range_blocked(make_recipe_fixture, ctx):
    rr = ResolvedRecipe(recipe=make_recipe_fixture(min_age=9, max_age=12), ingredients=[])
    v = recipe_age_range_rule(rr, ctx(age_months=6))
    assert len(v) == 1 and v[0].severity == "block" and v[0].rule == "recipe_age_out_of_range"


def test_above_range_blocked(make_recipe_fixture, ctx):
    rr = ResolvedRecipe(recipe=make_recipe_fixture(min_age=6, max_age=9), ingredients=[])
    v = recipe_age_range_rule(rr, ctx(age_months=12))
    assert len(v) == 1 and v[0].severity == "block"
