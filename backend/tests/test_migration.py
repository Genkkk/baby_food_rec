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
    "credit_ledger",
    "orders",
    "daily_quota_usage",
}


def test_all_tables_present_after_migration():
    engine = create_engine(settings.database_url)
    try:
        try:
            inspector = inspect(engine)
        except OperationalError:
            engine.dispose()
            pytest.skip(
                "Postgres unavailable; run `docker compose up -d db` "
                "and `alembic upgrade head`"
            )
        tables = set(inspector.get_table_names())
        missing = EXPECTED_TABLES - tables
        assert not missing, f"missing tables after migration: {sorted(missing)}"

        uqs = inspector.get_unique_constraints("daily_plans")
        assert any(
            sorted(c["column_names"]) == ["baby_id", "date"] for c in uqs
        ), "daily_plans missing UNIQUE(baby_id, date)"
    finally:
        engine.dispose()
