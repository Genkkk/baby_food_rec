import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.db.base import Base
from app.seed import loader


@pytest.fixture()
def db_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, class_=Session)
    session = TestSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(engine)
        engine.dispose()


@pytest.fixture()
def seed_data(db_session):
    """Load P2 seed ingredients+recipes. Defined at root so any test can use it.

    Sub-directory conftests (tests/routers, tests/recommend) define their own
    seed_data for their local db_session; those override this one.
    """
    loader.load_ingredients(db_session)
    loader.load_recipes(db_session)
    return db_session
