from dataclasses import dataclass

from app.models.enums import MembershipTier


@dataclass(frozen=True)
class Plan:
    plan_id: str
    label: str
    price_fen: int          # 金额(分);1800 = ¥18
    period_days: int        # 开通天数
    tier: MembershipTier


PLANS: dict[str, Plan] = {
    "monthly": Plan("monthly", "月卡", 1800, 30, MembershipTier.vip),
    "yearly":  Plan("yearly",  "年卡", 12800, 365, MembershipTier.vip),
}


def get_plan(plan_id: str) -> Plan | None:
    return PLANS.get(plan_id)


def list_plans() -> list[Plan]:
    return [PLANS["monthly"], PLANS["yearly"]]
