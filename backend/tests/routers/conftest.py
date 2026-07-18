import datetime
import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import settings
from app.db.base import Base
from app.main import app
from app.db.session import get_session
from app.llm.openai_adapter import OpenAICompatAdapter
from app.llm.recorder import RecorderLLMService
from app.seed import loader
from app.sms import MockVerificationService

# Pinned "today" for route-hitting tests. The recommend router keys DailyPlan
# on date.today(); pinning it keeps the LLM prompt byte-identical between a
# `LLM_RECORD=1` recording run and a normal replay run, so the recorder's
# prompt-hash fixture lookup matches. Keep this in sync with the baby's
# birth_date in tests/routers/test_recommend_routes.py (8mo at FROZEN_TODAY).
FROZEN_TODAY = datetime.date(2026, 7, 5)


class _FrozenDate(datetime.date):
    """Subclass so isinstance(x, datetime.date) still holds; only today() is pinned."""

    @classmethod
    def today(cls):
        return FROZEN_TODAY


@pytest.fixture(autouse=True)
def freeze_today(monkeypatch):
    """Pin recommend router's date.today() so prompts are deterministic.

    RecorderLLMService keys fixtures by a hash of the exact `messages`; record
    and replay must produce byte-identical prompts. The route passes
    date.today() into recommend_today_ai -> build_profile -> prompt, so this
    pin is the difference between a stable fixture set and one that drifts
    every real-world day.
    """
    monkeypatch.setattr("app.routers.recommend.date", _FrozenDate)


@pytest.fixture
def mock_verification():
    return MockVerificationService()


@pytest.fixture
def db_session():
    # Override the root db_session fixture for router tests. In-memory SQLite
    # is inherently per-connection and thread-affine; TestClient runs the ASGI
    # app in a separate thread, so we need StaticPool (single shared
    # connection) + check_same_thread=False so every request sees the same
    # schema and rows created during the test.
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, class_=Session)
    session = TestSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(engine)
        engine.dispose()


@pytest.fixture
def client(db_session, mock_verification):
    from app.routers.auth import get_verification_service, _sms_rate_limit
    from app.routers import recommend as _recommend
    from app.routers.recommend import _recommend_rate_limit
    # _record_usage writes the credit_ledger row on its OWN SessionLocal()
    # (a separate transaction) so a ledger failure can't roll back the
    # recommendation. In prod that's a second Postgres connection; repoint it
    # at the test engine here so db_session can observe the committed row.
    # StaticPool means both sessions share the single SQLite connection.
    _recommend.SessionLocal = sessionmaker(bind=db_session.get_bind(), class_=Session)
    app.dependency_overrides[get_session] = lambda: db_session
    app.dependency_overrides[get_verification_service] = lambda: mock_verification
    # Rate-limit bypass: the in-process fixed-window limiter is a module-level
    # singleton shared across the whole pytest session. Without an override,
    # ~25 recommend hits keyed on the same user_id=1 (all router tests auth as
    # the same JWT) would approach the 30/60s prod cap and silently break the
    # next test added. Limiter behaviour itself is covered in
    # tests/test_ratelimit.py; router tests should be independent of prod
    # limits, so stub both limiters to no-ops here. (Prod limits unchanged.)
    app.dependency_overrides[_sms_rate_limit] = lambda: None
    app.dependency_overrides[_recommend_rate_limit] = lambda: None
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def seed_data(db_session):
    """Load P2 seed ingredients+recipes into the SQLite test session.

    Mirrors tests/recommend/conftest.py so router tests against the
    recommend endpoints have a candidate pool.
    """
    loader.load_ingredients(db_session)
    loader.load_recipes(db_session)
    return db_session


@pytest.fixture
def replay_llm():
    """A RecorderLLMService driven by LLM_RECORD env var.

    - `LLM_RECORD=1` (recording run, needs network + key in backend/.env):
      wraps a real OpenAICompatAdapter; writes one fixture per unique prompt
      to tests/fixtures/llm/.
    - default (CI / replay): no real LLM; reads fixtures back by prompt hash.

    Both modes build the SAME prompt (same baby + seed_data + FROZEN_TODAY),
    so record and replay produce identical hashes. Commit the recorded
    fixture files; CI then runs fully offline.
    """
    fixture_dir = "tests/fixtures/llm"
    if os.environ.get("LLM_RECORD") == "1":
        real = OpenAICompatAdapter(
            settings.llm_base_url, settings.llm_api_key, settings.llm_model
        )
        return RecorderLLMService(real, mode="record", fixture_dir=fixture_dir)
    return RecorderLLMService(None, mode="replay", fixture_dir=fixture_dir)
