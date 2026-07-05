from datetime import date

import app.models  # noqa: F401
from app.models.account import Baby, User
from app.models.food import Ingredient
from app.models.profile import (
    BabyAllergen,
    BabyPreference,
    BabyTriedIngredient,
)


def _baby(db_session) -> int:
    user = User(phone="13700000000")
    db_session.add(user)
    db_session.flush()
    baby = Baby(user_id=user.id, name="宝", birth_date=date(2025, 12, 1))
    db_session.add(baby)
    db_session.flush()
    return baby.id


def test_allergen_persists(db_session):
    baby_id = _baby(db_session)
    db_session.add(
        BabyAllergen(
            baby_id=baby_id, ingredient_or_group="鸡蛋",
            type="confirmed", severity="皮疹", note="首次少量起红疹",
        )
    )
    db_session.commit()
    row = db_session.get(BabyAllergen, (baby_id, "鸡蛋"))
    assert row is not None
    assert row.type.value == "confirmed"


def test_preference_persists(db_session):
    baby_id = _baby(db_session)
    db_session.add(
        BabyPreference(
            baby_id=baby_id, target="牛肉", target_type="ingredient",
            sentiment="like", score=2.0,
        )
    )
    db_session.commit()
    pref = db_session.query(BabyPreference).filter_by(baby_id=baby_id).one()
    assert pref.sentiment.value == "like"
    assert pref.score == 2.0


def test_tried_ingredient_persists(db_session):
    baby_id = _baby(db_session)
    ing = Ingredient(name="西兰花", category="蔬菜", min_age_months=6)
    db_session.add(ing)
    db_session.flush()
    db_session.add(
        BabyTriedIngredient(
            baby_id=baby_id, ingredient_id=ing.id,
            first_tried_date=date(2026, 7, 1), status="observing_3d",
        )
    )
    db_session.commit()
    tried = db_session.get(BabyTriedIngredient, (baby_id, ing.id))
    assert tried is not None
    assert tried.status.value == "observing_3d"
