from app.auth import create_access_token
from app.models.account import User


def test_send_code(client, mock_verification):
    resp = client.post("/auth/sms/send", json={"phone": "13800000000"})
    assert resp.status_code == 200
    assert resp.json()["sent"] is True
    assert "code" in resp.json()  # mock returns code


def test_login_correct_code(client, mock_verification):
    mock_verification.send("13800000000")
    code = mock_verification._codes["13800000000"][0]
    resp = client.post("/auth/sms/login", json={"phone": "13800000000", "code": code})
    assert resp.status_code == 200
    data = resp.json()
    assert "token" in data
    assert data["user"]["phone"] == "13800000000"


def test_login_wrong_code(client):
    resp = client.post("/auth/sms/login", json={"phone": "13800000000", "code": "000000"})
    assert resp.status_code == 401


def test_refresh(client, db_session):
    # Seed a real user so the refresh endpoint can look it up by id.
    user = User(phone="13800000000", nickname="tester")
    db_session.add(user)
    db_session.flush()
    token = create_access_token(user.id, user.phone)
    resp = client.post("/auth/refresh", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert "token" in resp.json()


def test_refresh_no_token(client):
    resp = client.post("/auth/refresh")
    # HTTPBearer auto-rejects a missing Authorization header. In FastAPI
    # 0.139.0 this raises 401 (not 403 as in older versions); the intent of
    # the test is simply that the request is rejected unauthenticated.
    assert resp.status_code == 401
