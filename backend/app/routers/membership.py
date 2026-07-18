from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.billing.gateway import get_payment_gateway
from app.billing.membership import daily_quota_for_tier, effective_tier
from app.billing.orders import create_order, handle_paid_callback
from app.billing.plans import get_plan, list_plans
from app.billing.quota import today_usage_count
from app.db.session import get_session
from app.models.account import User
from app.models.order import Order

router = APIRouter(prefix="/api/membership", tags=["membership"])


class CreateOrderRequest(BaseModel):
    plan_id: str


def _plan_view(p):
    return {"plan_id": p.plan_id, "label": p.label,
            "price_fen": p.price_fen, "period_days": p.period_days}


def _membership_view(user: User) -> dict:
    return {
        "tier": effective_tier(user).value,
        "expires_at": user.membership_expires_at.isoformat() if user.membership_expires_at else None,
    }


@router.get("/status")
def status(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    tier = effective_tier(user)
    cap = daily_quota_for_tier(tier)
    return {
        "tier": tier.value,
        "is_vip": tier.value == "vip",
        "expires_at": user.membership_expires_at.isoformat() if user.membership_expires_at else None,
        "daily_quota": cap,
        "remaining_today": max(0, cap - today_usage_count(session, user.id)),
        "plans": [_plan_view(p) for p in list_plans()],
    }


@router.post("/orders")
def create_user_order(
    req: CreateOrderRequest,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    # Money is server-side only: client sends plan_id, we snapshot price_fen /
    # period_days from the authoritative Plan (never trust an amount from caller).
    plan = get_plan(req.plan_id)
    if plan is None:
        raise HTTPException(404, f"未知套餐: {req.plan_id}")
    order = create_order(session, user, plan)
    session.commit()
    return {"order_no": order.order_no, "plan_id": order.plan_id,
            "amount_fen": order.amount_fen, "provider": order.provider}


@router.post("/orders/{order_no}/pay")
def pay_order(
    order_no: str,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
    gateway=Depends(get_payment_gateway),
):
    order = session.execute(
        select(Order).where(Order.order_no == order_no)
    ).scalar_one_or_none()
    if order is None:
        raise HTTPException(404, "订单不存在")
    if order.user_id != user.id:
        raise HTTPException(403, "无权操作此订单")
    if order.status == "paid":
        # 幂等:已支付直接返回当前会员态(不二次激活、不二次扣费)。
        return {"status": "paid", "membership": _membership_view(user)}
    # mock 自助支付:create_payment 即时可付;真实通道此处应返回 pay_url 让前端跳转,
    # 真正的支付结果由 webhook 回调驱动(共用 handle_paid_callback)。
    intent = gateway.create_payment(order)
    # handle_paid_callback 内部会 session.get(User, order.user_id) 拿到与当前
    # 请求相同的 user 实例(FastAPI 同请求内 get_session 返回同一 Session),
    # 因此 activate_or_extend 对 user 的修改对随后 _membership_view(user) 可见。
    handle_paid_callback(session, order_no, provider_order_id=intent.provider_order_id)
    session.commit()
    return {"status": "paid", "membership": _membership_view(user)}


@router.get("/orders")
def list_my_orders(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    rows = session.execute(
        select(Order).where(Order.user_id == user.id).order_by(Order.created_at.desc())
    ).scalars().all()
    return [
        {"order_no": o.order_no, "plan_id": o.plan_id, "amount_fen": o.amount_fen,
         "status": o.status, "paid_at": o.paid_at.isoformat() if o.paid_at else None}
        for o in rows
    ]
