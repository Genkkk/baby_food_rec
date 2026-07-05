import pytest
from sqlalchemy import create_engine, inspect
from sqlalchemy.exc import OperationalError

from app.config import settings

EXPECTED_TABLES = {
    "users",
    "babies",
    "baby_allergens",
    "baby_preferences",
    "baby_tried_ingredients",
    "ingredients",
    "recipes",
    "recipe_ingredients",
    "daily_plans",
    "meal_feedback",
}


def test_all_tables_present_after_migration():
    engine = create_engine(settings.database_url)
    try:
        inspector = inspect(engine)
    except OperationalError:
        pytest.skip(
            "Postgres unavailable; run `docker compose up -d db` "
            "and `alembic upgrade head`"
        )
    tables = set(inspector.get_table_names())
    missing = EXPECTED_TABLES - tables
    assert not missing, f"missing tables after migration: {sorted(missing)}"
