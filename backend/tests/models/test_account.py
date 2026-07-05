from datetime import date

import app.models  # noqa: F401  populate Base.metadata
from app.models.account import Baby, User


def test_create_user_and_baby(db_session):
    user = User(phone="13800000000", nickname="妈妈")
    db_session.add(user)
    db_session.flush()

    baby = Baby(user_id=user.id, name="小宝", birth_date=date(2025, 11, 5))
    db_session.add(baby)
    db_session.commit()

    fetched_user = db_session.get(User, user.id)
    assert fetched_user is not None
    assert fetched_user.phone == "13800000000"
    assert len(fetched_user.babies) == 1
    assert fetched_user.babies[0].name == "小宝"


def test_phone_is_unique(db_session):
    from sqlalchemy.exc import IntegrityError

    db_session.add(User(phone="13900000000"))
    db_session.commit()

    db_session.add(User(phone="13900000000"))
    try:
        db_session.commit()
        raise AssertionError("expected IntegrityError for duplicate phone")
    except IntegrityError:
        db_session.rollback()
