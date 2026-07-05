from datetime import date

from app.models.plan import DailyPlan
from app.recommend.pipeline import recommend_today
from tests.recommend.conftest import make_baby


def test_recommend_today_returns_plan_with_meals(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))   # 8m
    plan = recommend_today(db_session, baby.id, date(2026, 7, 5))
    assert isinstance(plan, DailyPlan)
    meals = plan.meals
    # 4 meal keys present; each is None or {"recipe_id": int}
    assert set(meals.keys()) == {"breakfast", "lunch", "dinner", "snack"}
    for v in meals.values():
        assert v is None or isinstance(v, dict) and isinstance(v.get("recipe_id"), int)


def test_recommend_today_caches_on_second_call(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    p1 = recommend_today(db_session, baby.id, date(2026, 7, 5))
    p2 = recommend_today(db_session, baby.id, date(2026, 7, 5))
    assert p1.id == p2.id                       # same row (cache hit)
    assert db_session.query(DailyPlan).filter_by(baby_id=baby.id).count() == 1


def test_recommend_respects_confirmed_allergen(seed_data, db_session):
    from app.models.enums import AllergenType
    from app.models.profile import BabyAllergen
    from app.models.food import Recipe, RecipeIngredient, Ingredient
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group="蛋",
                                type=AllergenType.confirmed))
    db_session.flush()
    plan = recommend_today(db_session, baby.id, date(2026, 7, 5))
    # no chosen recipe may contain an ingredient whose allergen_group is 蛋
    chosen_ids = [v["recipe_id"] for v in plan.meals.values() if v]
    for rid in chosen_ids:
        ris = db_session.query(RecipeIngredient).filter_by(recipe_id=rid).all()
        ings = db_session.query(Ingredient).filter(Ingredient.id.in_([ri.ingredient_id for ri in ris])).all()
        assert all(i.allergen_group != "蛋" for i in ings)


def test_recommend_no_second_new_allergen_during_observation(seed_data, db_session):
    from app.models.enums import TriedStatus
    from app.models.food import Ingredient
    from app.models.profile import BabyTriedIngredient
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))   # 8m, small-age
    # find a seed high-allergen ingredient to mark as observing
    observing = db_session.query(Ingredient).filter_by(allergen_group="蛋").first()
    assert observing is not None
    db_session.add(BabyTriedIngredient(baby_id=baby.id, ingredient_id=observing.id,
                                       first_tried_date=date(2026, 7, 4),
                                       status=TriedStatus.observing_3d))
    db_session.flush()
    plan = recommend_today(db_session, baby.id, date(2026, 7, 5))
    # every chosen recipe's new (untried) high-allergens must be only `observing`
    from app.rules.redlines import HIGH_ALLERGEN_GROUPS
    from app.models.food import Recipe, RecipeIngredient
    tried = {observing.id}
    chosen_ids = [v["recipe_id"] for v in plan.meals.values() if v]
    for rid in chosen_ids:
        rec = db_session.get(Recipe, rid)
        ris = db_session.query(RecipeIngredient).filter_by(recipe_id=rid).all()
        ings = db_session.query(Ingredient).filter(Ingredient.id.in_([ri.ingredient_id for ri in ris])).all()
        for i in ings:
            if i.allergen_group in HIGH_ALLERGEN_GROUPS and i.id not in tried:
                assert i.id == observing.id, f"second new allergen {i.name} leaked"
