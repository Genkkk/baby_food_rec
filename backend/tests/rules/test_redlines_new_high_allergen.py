from app.rules.redlines import new_high_allergen_rule


def test_warns_for_untried_high_allergen(ingredient, ctx):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    v = new_high_allergen_rule(egg, ctx(age_months=8, tried_ingredient_ids=frozenset()))
    assert len(v) == 1 and v[0].severity == "warn" and v[0].rule == "new_high_allergen"


def test_no_warn_when_already_tried(ingredient, ctx):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    v = new_high_allergen_rule(egg, ctx(age_months=8, tried_ingredient_ids=frozenset({7})))
    assert v == []


def test_no_warn_for_non_high_allergen_group(ingredient, ctx):
    rice = ingredient(name="米粉", allergen_group=None, _id=1)
    assert new_high_allergen_rule(rice, ctx(age_months=6)) == []


def test_warns_for_untried_milk(ingredient, ctx):
    yogurt = ingredient(name="酸奶", allergen_group="牛奶", _id=9)
    v = new_high_allergen_rule(yogurt, ctx(age_months=12, tried_ingredient_ids=frozenset()))
    assert len(v) == 1 and v[0].severity == "warn" and v[0].rule == "new_high_allergen"


def test_no_warn_for_tried_milk(ingredient, ctx):
    yogurt = ingredient(name="酸奶", allergen_group="牛奶", _id=9)
    assert new_high_allergen_rule(yogurt, ctx(age_months=12, tried_ingredient_ids=frozenset({9}))) == []
