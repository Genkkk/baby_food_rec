from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings

engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    pool_size=settings.db_pool_size,
    max_overflow=settings.db_max_overflow,
)

# Deploy note: the Postgres session timezone is pinned to settings.app_timezone
# (Asia/Shanghai) so CURRENT_DATE / date(now()) resolve in China date — making
# the user-facing「明日 0:00 重置」copy truthful (China midnight, NOT UTC midnight
# = 08:00 CST on a default UTC cloud Postgres). SQLite (tests) is a no-op: the
# listener guards on dialect. The container should ALSO run with
# TZ=Asia/Shanghai so Python's date.today() (daily_plans) agrees with the
# DB-pinned date. Real verification = live E2E against docker Postgres.
@event.listens_for(engine, "connect")
def _pin_session_timezone(dbapi_conn, _):
    """Pin the DB session timezone so CURRENT_DATE / date(now()) align with the
    user-facing '0:00 重置' (China midnight). SQLite (tests) is unaffected."""
    if engine.dialect.name == "postgresql":
        with dbapi_conn.cursor() as cur:
            cur.execute(f"SET TIME ZONE '{settings.app_timezone}'")


SessionLocal = sessionmaker(
    bind=engine, autocommit=False, autoflush=False, class_=Session
)


def get_session() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
