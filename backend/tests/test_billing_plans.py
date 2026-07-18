import pytest

from app.billing import plans


def test_get_plan_monthly():
    p = plans.get_plan("monthly")
    assert p is not None
    assert p.plan_id == "monthly"
    assert p.label == "月卡"
    assert p.price_fen == 1800
    assert p.period_days == 30
    assert p.tier.value == "vip"


def test_get_plan_yearly():
    p = plans.get_plan("yearly")
    assert p is not None
    assert p.price_fen == 12800
    assert p.period_days == 365


def test_get_plan_unknown_returns_none():
    assert plans.get_plan("bogus") is None


def test_list_plans_has_both():
    ids = {p.plan_id for p in plans.list_plans()}
    assert ids == {"monthly", "yearly"}
