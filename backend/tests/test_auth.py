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
