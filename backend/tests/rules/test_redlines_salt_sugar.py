from app.rules.redlines import salt_sugar_rule
from app.rules import redlines as R


def test_salt_blocked_under_12(ingredient, ctx):
    v = salt_sugar_rule(ingredient(name=R.SALT), ctx(age_months=6))
    assert len(v) == 1 and v[0].rule == "salt_under_12m"


def test_salt_ok_at_12(ingredient, ctx):
    assert salt_sugar_rule(ingredient(name=R.SALT), ctx(age_months=12)) == []


def test_sugar_blocked_under_24(ingredient, ctx):
    v = salt_sugar_rule(ingredient(name=R.SUGAR), ctx(age_months=18))
    assert len(v) == 1 and v[0].rule == "sugar_under_24m"


def test_sugar_ok_at_24(ingredient, ctx):
    assert salt_sugar_rule(ingredient(name=R.SUGAR), ctx(age_months=24)) == []
