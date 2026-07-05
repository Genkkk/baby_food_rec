from app.rules.context import BabyContext

from app.recommend.context import BabyProfile


def test_baby_profile_to_baby_context(profile):
    p = profile(
        age_months=8,
        confirmed_allergens=frozenset({"蛋"}),
        avoidance=frozenset({"鱼"}),
        tried_ingredient_ids=frozenset({1, 2}),
    )
    ctx = p.to_baby_context()
    assert isinstance(ctx, BabyContext)
    assert ctx.age_months == 8
    assert ctx.confirmed_allergens == frozenset({"蛋"})
    assert ctx.avoidance == frozenset({"鱼"})
    assert ctx.tried_ingredient_ids == frozenset({1, 2})


def test_baby_profile_defaults(profile):
    p = profile()
    assert p.observing_ingredient_id is None
    assert p.recent_recipe_ids == frozenset()
    assert p.liked_targets == frozenset()
