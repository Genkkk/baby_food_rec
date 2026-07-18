from app.billing import orders
from app.billing.membership import effective_tier
from app.billing.plans import get_plan
from app.models.account import User
from app.models.enums import MembershipTier
from app.models.order import Order


def _seed(db_session):
    db_session.add(User(phone="13900000000", id=1))
    db_session.flush()
    return db_session.get(User, 1)


def test_generate_order_no_uniqueish():
    a = orders.generate_order_no()
    b = orders.generate_order_no()
    assert a.startswith("BFR") and len(a) >= 10
    assert a != b


def test_create_order_snapshots_price_and_period(db_session):
    user = _seed(db_session)
    plan = get_plan("monthly")
    o = orders.create_order(db_session, user, plan)
    db_session.flush()
    assert o.order_no
    assert o.user_id == 1
    assert o.plan_id == "monthly"
    assert o.amount_fen == 1800     # 从 plan 快照,不信客户端
    assert o.period_days == 30
    assert o.status == "pending"
    assert o.provider == "mock"


def test_handle_paid_callback_activates_membership(db_session):
    user = _seed(db_session)
    o = orders.create_order(db_session, user, get_plan("monthly"))
    db_session.flush()
    paid = orders.handle_paid_callback(db_session, o.order_no)
    db_session.flush()
    assert paid.status == "paid"
    assert paid.paid_at is not None
    assert effective_tier(user) == MembershipTier.vip


def test_handle_paid_callback_is_idempotent(db_session):
    user = _seed(db_session)
    o = orders.create_order(db_session, user, get_plan("monthly"))
    db_session.flush()
    orders.handle_paid_callback(db_session, o.order_no)
    db_session.flush()
    exp1 = user.membership_expires_at
    # 重复回调:status 已 paid → 不二次叠加天数
    orders.handle_paid_callback(db_session, o.order_no)
    db_session.flush()
    assert user.membership_expires_at == exp1
    assert db_session.query(Order).filter_by(order_no=o.order_no).one().status == "paid"
