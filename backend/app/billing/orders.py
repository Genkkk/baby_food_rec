import itertools
import time
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.billing.membership import activate_or_extend
from app.billing.plans import Plan
from app.config import settings
from app.models.account import User
from app.models.order import Order

# 进程内单调递增计数器:itertools.count 在 CPython 中由 GIL 保护 next(),
# 同进程同毫秒内两次调用也能拿到不同序号(避免 id(Order) 常量导致的碰撞)。
_order_seq = itertools.count()


def generate_order_no() -> str:
    """业务单号:BFR + 毫秒时间戳 + 进程内序号。碰撞概率可忽略,
    且 order_no 有 unique 约束兜底(冲突时调用方重试)。"""
    return f"BFR{int(time.time() * 1000)}{next(_order_seq):x}"


def create_order(session: Session, user: User, plan: Plan) -> Order:
    """建一个 pending 订单。amount_fen / period_days 从 plan 服务端快照。"""
    order = Order(
        order_no=generate_order_no(),
        user_id=user.id,
        plan_id=plan.plan_id,
        amount_fen=plan.price_fen,
        period_days=plan.period_days,
        status="pending",
        provider=settings.payment_provider,
    )
    session.add(order)
    return order


def handle_paid_callback(
    session: Session, order_no: str, provider_order_id: str | None = None
) -> Order:
    """支付成功回调的幂等激活路径。mock 自助 pay 与真实 webhook 共用此函数。

    1. 幂等:已 paid → 直接返回(防重复回调/重复 pay)。
    2. 标记 paid + paid_at + provider_order_id。
    3. activate_or_extend 叠加会员天数。

    NOTE:上面的「已 paid → 直接返回」是 **app-level 的 check-then-set 幂等**
    (Python 里读 → 判断 → 写,中间没有行锁)。mock 自助 pay 是单请求,安全。
    但真实支付通道的 webhook 可能并行重试同一订单:两个回调同时进到
    `if order.status == "paid"` 之前,都读到 `pending`,都会往下走 → 重复
    activate_or_extend(天数翻倍)。接入真实通道时,必须把幂等下沉到 DB 原子层:

      * `SELECT … FOR UPDATE` 锁行后再 check-then-set;或
      * 条件 UPDATE 只让一个分支赢:
        `UPDATE orders SET status='paid' WHERE order_no=:no AND status='pending'
         RETURNING …`(只激活一个分支)。
    """
    order = session.execute(
        select(Order).where(Order.order_no == order_no)
    ).scalar_one_or_none()
    if order is None:
        raise ValueError(f"unknown order {order_no}")
    if order.status == "paid":
        return order  # 幂等
    order.status = "paid"
    order.paid_at = datetime.now(timezone.utc)
    if provider_order_id:
        order.provider_order_id = provider_order_id
    user = session.get(User, order.user_id)
    activate_or_extend(session, user, period_days=order.period_days)
    return order
