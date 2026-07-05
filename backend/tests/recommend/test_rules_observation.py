from app.models.enums import ChokingHazardLevel
from app.rules.context import ResolvedRecipe
from app.recommend.rules_observation import OBSERVATION_AGE_CEILING, one_new_allergen_rule


def _rr(ingredient, recipe=None):
    from tests.rules.conftest import make_recipe
    return ResolvedRecipe(recipe=recipe or make_recipe(min_age=6, max_age=9), ingredients=[ingredient])


def test_no_block_for_older_baby(profile, ingredient):
    # > 12m -> not enforced even with active observation
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    fish = ingredient(name="鳕鱼", allergen_group="鱼", _id=8)
    p = profile(age_months=13, observing_ingredient_id=7, tried_ingredient_ids=frozenset())
    assert one_new_allergen_rule(_rr(fish), p) == []


def test_no_block_when_no_active_observation(profile, ingredient):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    p = profile(age_months=8, observing_ingredient_id=None, tried_ingredient_ids=frozenset())
    assert one_new_allergen_rule(_rr(egg), p) == []


def test_blocks_second_new_allergen_during_observation(profile, ingredient):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)         # observing this
    fish = ingredient(name="鳕鱼", allergen_group="鱼", _id=8)        # another new high-allergen
    p = profile(age_months=8, observing_ingredient_id=7, tried_ingredient_ids=frozenset())
    v = one_new_allergen_rule(_rr(fish), p)
    assert len(v) == 1 and v[0].severity == "block"
    assert v[0].rule == "second_new_allergen_during_observation"


def test_allows_observing_ingredient_itself(profile, ingredient):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    p = profile(age_months=8, observing_ingredient_id=7, tried_ingredient_ids=frozenset())
    assert one_new_allergen_rule(_rr(egg), p) == []


def test_allows_already_tried_allergen(profile, ingredient):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)         # observing
    fish = ingredient(name="鳕鱼", allergen_group="鱼", _id=8)        # already tried
    p = profile(age_months=8, observing_ingredient_id=7, tried_ingredient_ids=frozenset({8}))
    assert one_new_allergen_rule(_rr(fish), p) == []


def test_non_high_allergen_new_ingredient_allowed(profile, ingredient):
    rice = ingredient(name="米粉", allergen_group=None, _id=1)
    p = profile(age_months=8, observing_ingredient_id=7, tried_ingredient_ids=frozenset())
    assert one_new_allergen_rule(_rr(rice), p) == []


def test_ceiling_constant():
    assert OBSERVATION_AGE_CEILING == 12
