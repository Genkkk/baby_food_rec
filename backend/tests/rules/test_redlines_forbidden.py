import pytest

from app.rules.redlines import forbidden_ingredients_rule, FORBIDDEN_INGREDIENTS


@pytest.mark.parametrize("name", ["鲨鱼", "剑鱼", "大金枪鱼", "河豚", "酒精"])
@pytest.mark.parametrize("age", [6, 12, 24])
def test_forbidden_blocked_any_age(name, age, ingredient, ctx):
    v = forbidden_ingredients_rule(ingredient(name=name), ctx(age_months=age))
    assert len(v) == 1 and v[0].rule == "forbidden_ingredient" and v[0].severity == "block"


def test_allowed_ingredient_ok(ingredient, ctx):
    assert forbidden_ingredients_rule(ingredient(name="鳕鱼"), ctx(age_months=6)) == []
