from sqlalchemy import String, create_engine, text
from sqlalchemy.orm import Mapped, Session, mapped_column, sessionmaker

from app.db import session as session_module
from app.db.base import Base


class _Temp(Base):
    __tablename__ = "_temp"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(32))


def test_session_round_trips(db_session):
    obj = _Temp(name="hello")
    db_session.add(obj)
    db_session.commit()

    fetched = db_session.query(_Temp).first()
    assert fetched is not None
    assert fetched.name == "hello"


def _bind_temp_sqlite():
    """Point the real ``SessionLocal`` at a fresh in-memory SQLite engine so
    we can exercise ``get_session`` end-to-end without a Postgres dependency.
    Returns ``(engine, original_sessionlocal)`` so the caller can restore.
    """
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    original = session_module.SessionLocal
    session_module.SessionLocal = sessionmaker(
        bind=engine, autocommit=False, autoflush=False, class_=Session
    )
    return engine, original


def test_get_session_commits_on_success():
    """The real ``get_session`` must ``commit()`` after yielding so that
    request-scoped writes persist. Verifies by writing a row inside the
    ``with``-equivalent block, completing the generator, then opening a fresh
    session on the same engine and confirming the row is durable.

    Stronger than a shape test: the round-trip through the in-memory SQLite
    engine actually distinguishes commit from rollback. (``connection().closed``
    is not a reliable signal here — ``session.connection()`` lazily returns a
    fresh, open connection after ``close()`` — so we rely on persistence.)
    """
    engine, original = _bind_temp_sqlite()
    try:
        gen = session_module.get_session()
        session = next(gen)
        assert session.is_active
        session.execute(
            text("INSERT INTO _temp (name) VALUES (:n)"), {"n": "committed"}
        )
        # Simulate the request completing without error.
        try:
            gen.send(None)
        except StopIteration:
            pass  # generator finished normally

        # A fresh session on the same engine should see the row — proves
        # commit happened (without commit, in-memory SQLite + a closed
        # transaction would have rolled back and the row would be gone).
        fresh = session_module.SessionLocal()
        try:
            rows = fresh.execute(text("SELECT name FROM _temp")).fetchall()
        finally:
            fresh.close()
        assert rows == [("committed",)]
    finally:
        session_module.SessionLocal = original
        Base.metadata.drop_all(engine)
        engine.dispose()


def test_get_session_rolls_back_on_exception():
    """Mirror of the success test: if the wrapped block raises, ``get_session``
    must ``rollback()`` and re-raise — the row must NOT persist."""
    engine, original = _bind_temp_sqlite()
    try:
        gen = session_module.get_session()
        session = next(gen)
        session.execute(
            text("INSERT INTO _temp (name) VALUES (:n)"), {"n": "rolledback"}
        )

        # Simulate the request raising.
        raised = None
        try:
            gen.throw(RuntimeError("request failed"))
        except RuntimeError as exc:
            raised = exc
        assert isinstance(raised, RuntimeError)

        fresh = session_module.SessionLocal()
        try:
            rows = fresh.execute(text("SELECT name FROM _temp")).fetchall()
        finally:
            fresh.close()
        assert rows == []
    finally:
        session_module.SessionLocal = original
        Base.metadata.drop_all(engine)
        engine.dispose()
