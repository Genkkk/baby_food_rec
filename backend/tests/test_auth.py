from app.auth import create_access_token, decode_token


def test_create_and_decode_roundtrip():
    token = create_access_token(42, "13800000000")
    payload = decode_token(token)
    assert payload is not None
    assert payload["user_id"] == 42
    assert payload["phone"] == "13800000000"


def test_decode_invalid_token_returns_none():
    assert decode_token("invalid.token.here") is None


def test_decode_tampered_token_returns_none():
    token = create_access_token(42, "13800000000")
    assert decode_token(token + "x") is None


def test_get_current_user_returns_user_row(db_session):
    from datetime import date

    from fastapi.security import HTTPAuthorizationCredentials

    from app.auth import create_access_token, get_current_user
    from app.models.account import Baby, User

    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()
    token = create_access_token(1, "13800000000")
    creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
    user = get_current_user(creds, db_session)
    assert user.id == 1
    assert user.phone == "13800000000"
