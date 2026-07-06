import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.main import app
from app.db.session import get_session
from app.seed import loader
from app.sms import MockVerificationService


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
    from app.routers.auth import get_verification_service
    app.dependency_overrides[get_session] = lambda: db_session
    app.dependency_overrides[get_verification_service] = lambda: mock_verification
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
