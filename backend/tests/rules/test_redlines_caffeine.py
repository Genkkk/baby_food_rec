import pytest

from app.rules.redlines import caffeine_rule


@pytest.mark.parametrize("name", ["茶叶", "咖啡", "巧克力"])
@pytest.mark.parametrize("age", [6, 12, 24])
def test_caffeine_blocked_all_ages(name, age, ingredient, ctx):
    v = caffeine_rule(ingredient(name=name), ctx(age_months=age))
    assert len(v) == 1 and v[0].rule == "caffeine_banned" and v[0].severity == "block"


def test_non_caffeine_ok(ingredient, ctx):
    assert caffeine_rule(ingredient(name="米粉"), ctx(age_months=6)) == []
