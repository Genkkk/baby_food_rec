"""Real-DeepSeek end-to-end smoke test. Skipped by default.

Run with:  cd backend && unset ALL_PROXY all_proxy; pytest -m live -v

Preconditions:
  - LLM_API_KEY in backend/.env
  - Postgres running (docker compose up -d postgres)
  - Seed data loaded:  python -m app.seed load
  - A baby exists for some user (POST /api/baby) — this test will assert that.
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.auth import create_access_token
from app.config import settings
from app.db.session import get_session
from app.main import app
from app.models.account import Baby


@pytest.mark.live
def test_today_calls_real_deepseek():
    """Hits real DeepSeek via TestClient. Asserts at least one populated meal."""
    assert settings.llm_api_key, "set LLM_API_KEY in backend/.env to run @live tests"
    session = next(get_session())
    try:
        baby = session.execute(select(Baby)).scalars().first()
    finally:
        session.close()
    assert baby is not None, "create a baby (POST /api/baby) + load seed data first"
    token = create_access_token(baby.user_id, "13800000000")
    client = TestClient(app)
    resp = client.get("/api/recommend/today", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    body = resp.json()
    meals = body["meals"]
    assert any(v for v in meals.values()), "expected at least one populated meal from real DeepSeek"
    # Summary fields are attached on the live path too
    populated = [v for v in meals.values() if v]
    for meal in populated:
        assert isinstance(meal["name"], str) and meal["name"]
