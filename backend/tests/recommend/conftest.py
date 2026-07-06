import pytest

from app.models.account import Baby, User
from app.models.enums import ChokingHazardLevel
from app.models.food import Ingredient
from app.recommend.context import BabyProfile
from app.seed import loader


def make_profile(
    baby_id=1, age_months=8,
    confirmed_allergens=frozenset(), avoidance=frozenset(),
    tried_ingredient_ids=frozenset(), observing_ingredient_id=None,
    recent_recipe_ids=frozenset(), liked_targets=frozenset(), disliked_targets=frozenset(),
):
    return BabyProfile(
        baby_id=baby_id, age_months=age_months,
        confirmed_allergens=confirmed_allergens, avoidance=avoidance,
        tried_ingredient_ids=tried_ingredient_ids,
        observing_ingredient_id=observing_ingredient_id,
        recent_recipe_ids=recent_recipe_ids,
        liked_targets=liked_targets, disliked_targets=disliked_targets,
    )


def make_baby(db_session, birth_date, phone="13800000000"):
    user = User(phone=phone)
    db_session.add(user)
    db_session.flush()
    baby = Baby(user_id=user.id, name="宝", birth_date=birth_date)
    db_session.add(baby)
    db_session.flush()
    return baby


@pytest.fixture
def profile():
    return make_profile


@pytest.fixture
def ingredient():
    """Import from rules conftest to make it available here."""
    from tests.rules.conftest import make_ingredient
    return make_ingredient


@pytest.fixture
def recipe():
    """Import from rules conftest to make it available here."""
    from tests.rules.conftest import make_recipe
    return make_recipe


@pytest.fixture
def seed_data(db_session):
    """Load P2 seed ingredients+recipes into the SQLite test session."""
    loader.load_ingredients(db_session)
    loader.load_recipes(db_session)
    return db_session
