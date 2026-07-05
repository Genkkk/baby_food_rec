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


# ===== Task 2: build_profile tests =====

from datetime import date

from app.models.account import User, Baby
from app.models.profile import (
    BabyAllergen, BabyPreference, BabyTriedIngredient,
)
from app.models.enums import AllergenType, PreferenceSentiment, TriedStatus
from app.models.plan import MealFeedback

from app.recommend.context import build_profile


def _seed_recipe_for_feedback(db_session):
    """Return a recipe id that meal_feedback can reference (FK)."""
    from app.models.food import Ingredient, Recipe
    ing = Ingredient(name="米粉", category="谷类", min_age_months=6)
    db_session.add(ing)
    db_session.flush()
    rec = Recipe(name="米粉糊", min_age=6, max_age=9, texture="puree", meal_type="breakfast")
    db_session.add(rec)
    db_session.flush()
    return rec.id


def test_build_profile_assembles_basic_fields(db_session):
    from tests.recommend.conftest import make_baby
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))   # 8m on 2026-07-05
    db_session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group="蛋",
                                type=AllergenType.confirmed))
    db_session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group="鱼",
                                type=AllergenType.avoidance))
    db_session.flush()

    p = build_profile(db_session, baby.id, today=date(2026, 7, 5))
    assert p.baby_id == baby.id
    assert p.age_months == 8
    assert p.confirmed_allergens == frozenset({"蛋"})
    assert p.avoidance == frozenset({"鱼"})


def test_build_profile_recent_meals_last_7_days(db_session):
    from tests.recommend.conftest import make_baby
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    rid = _seed_recipe_for_feedback(db_session)
    # 3 days ago -> within 7-day window
    db_session.add(MealFeedback(baby_id=baby.id, recipe_id=rid, date=date(2026, 7, 2),
                                status="ate"))
    # 10 days ago -> outside window
    db_session.add(MealFeedback(baby_id=baby.id, recipe_id=rid, date=date(2026, 6, 25),
                                status="ate"))
    db_session.flush()

    p = build_profile(db_session, baby.id, today=date(2026, 7, 5))
    assert p.recent_recipe_ids == frozenset({rid})


def test_build_profile_preferences(db_session):
    from tests.recommend.conftest import make_baby
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(BabyPreference(baby_id=baby.id, target="牛肉", target_type="ingredient",
                                  sentiment=PreferenceSentiment.like))
    db_session.add(BabyPreference(baby_id=baby.id, target="胡萝卜", target_type="ingredient",
                                  sentiment=PreferenceSentiment.dislike))
    db_session.flush()

    p = build_profile(db_session, baby.id, today=date(2026, 7, 5))
    assert p.liked_targets == frozenset({"牛肉"})
    assert p.disliked_targets == frozenset({"胡萝卜"})


def test_build_profile_observing_when_within_3_days(db_session):
    from tests.recommend.conftest import make_baby
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    from app.models.food import Ingredient
    ing = Ingredient(name="蛋黄", category="蛋类", min_age_months=6, allergen_group="蛋")
    db_session.add(ing)
    db_session.flush()
    db_session.add(BabyTriedIngredient(baby_id=baby.id, ingredient_id=ing.id,
                                       first_tried_date=date(2026, 7, 4),
                                       status=TriedStatus.observing_3d))   # 1 day ago
    db_session.flush()

    p = build_profile(db_session, baby.id, today=date(2026, 7, 5))
    assert p.observing_ingredient_id == ing.id
    assert ing.id in p.tried_ingredient_ids


def test_build_profile_observing_none_when_expired(db_session):
    from tests.recommend.conftest import make_baby
    from app.models.food import Ingredient
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    ing = Ingredient(name="蛋黄", category="蛋类", min_age_months=6, allergen_group="蛋")
    db_session.add(ing)
    db_session.flush()
    db_session.add(BabyTriedIngredient(baby_id=baby.id, ingredient_id=ing.id,
                                       first_tried_date=date(2026, 6, 20),
                                       status=TriedStatus.observing_3d))   # 15 days ago -> expired
    db_session.flush()

    p = build_profile(db_session, baby.id, today=date(2026, 7, 5))
    assert p.observing_ingredient_id is None
