import pytest
from app.rules.redlines import age_rule


def test_age_ok_at_min(ingredient, ctx):
    assert age_rule(ingredient(name="米粉", min_age_months=6), ctx(age_months=6)) == []


def test_age_blocks_below_min(ingredient, ctx):
    v = age_rule(ingredient(name="米粉", min_age_months=6), ctx(age_months=5))
    assert len(v) == 1 and v[0].severity == "block" and v[0].rule == "age_under_min"
