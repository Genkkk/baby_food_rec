from app.rules.redlines import honey_rule
from app.rules import redlines as R


def test_honey_blocked_under_12(ingredient, ctx):
    v = honey_rule(ingredient(name=R.HONEY, min_age_months=6), ctx(age_months=6))
    assert len(v) == 1 and v[0].rule == "honey_under_12m" and v[0].severity == "block"


def test_honey_ok_at_12(ingredient, ctx):
    assert honey_rule(ingredient(name=R.HONEY, min_age_months=12), ctx(age_months=12)) == []


def test_non_honey_unaffected(ingredient, ctx):
    assert honey_rule(ingredient(name="米粉"), ctx(age_months=6)) == []
