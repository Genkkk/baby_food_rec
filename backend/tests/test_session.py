from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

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
