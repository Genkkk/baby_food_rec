from app.auth import create_access_token
from app.billing.plans import PLANS


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def _seed(db_session):
    from app.models.account import User
    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()


def test_status_free_user(client, db_session):
    _seed(db_session)
    resp = client.get("/api/membership/status", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    assert body["tier"] == "free"
    assert body["is_vip"] is False
    assert body["daily_quota"] == 3
    assert body["remaining_today"] == 3
    plan_ids = {p["plan_id"] for p in body["plans"]}
    assert plan_ids == {"monthly", "yearly"}


def test_create_order_then_pay_activates_vip(client, db_session):
    _seed(db_session)
    # 1. 建单
    r = client.post("/api/membership/orders", json={"plan_id": "monthly"}, headers=_auth())
    assert r.status_code == 200
    order = r.json()
    assert order["plan_id"] == "monthly"
    assert order["amount_fen"] == 1800
    assert order["provider"] == "mock"
    order_no = order["order_no"]
    # 2. 支付(mock 即时成功)
    r2 = client.post(f"/api/membership/orders/{order_no}/pay", headers=_auth())
    assert r2.status_code == 200
    paid = r2.json()
    assert paid["status"] == "paid"
    assert paid["membership"]["tier"] == "vip"
    assert paid["membership"]["expires_at"] is not None
    # 3. status 反映 VIP
    r3 = client.get("/api/membership/status", headers=_auth())
    assert r3.json()["is_vip"] is True


def test_pay_idempotent(client, db_session):
    _seed(db_session)
    order_no = client.post("/api/membership/orders", json={"plan_id": "monthly"}, headers=_auth()).json()["order_no"]
    first = client.post(f"/api/membership/orders/{order_no}/pay", headers=_auth()).json()
    second = client.post(f"/api/membership/orders/{order_no}/pay", headers=_auth()).json()
    assert first["membership"]["expires_at"] == second["membership"]["expires_at"]


def test_create_order_rejects_unknown_plan(client, db_session):
    _seed(db_session)
    r = client.post("/api/membership/orders", json={"plan_id": "bogus"}, headers=_auth())
    assert r.status_code == 404


def test_order_history(client, db_session):
    _seed(db_session)
    client.post("/api/membership/orders", json={"plan_id": "yearly"}, headers=_auth())
    r = client.get("/api/membership/orders", headers=_auth())
    assert r.status_code == 200
    rows = r.json()
    assert len(rows) == 1
    assert rows[0]["plan_id"] == "yearly"
    assert rows[0]["amount_fen"] == 12800


def test_pay_other_users_order_forbidden(client, db_session):
    from app.models.account import User
    # 用户 2 下单
    db_session.add(User(phone="13900000001", id=2))
    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()
    r = client.post("/api/membership/orders", json={"plan_id": "monthly"},
                    headers={"Authorization": f"Bearer {create_access_token(2, '13900000001')}"})
    order_no = r.json()["order_no"]
    # 用户 1 试图支付用户 2 的单 → 403
    r2 = client.post(f"/api/membership/orders/{order_no}/pay", headers=_auth())
    assert r2.status_code == 403


def test_pay_unknown_order_returns_404(client, db_session):
    _seed(db_session)
    # Unknown order_no with valid auth → covers the `order is None` branch.
    r = client.post("/api/membership/orders/BFRBOGUS/pay", headers=_auth())
    assert r.status_code == 404
