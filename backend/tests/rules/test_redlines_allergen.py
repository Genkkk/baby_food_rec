from app.rules.redlines import allergen_rule


def test_no_violation_when_no_allergen_group(ingredient, ctx):
    assert allergen_rule(ingredient(name="米粉", allergen_group=None), ctx()) == []


def test_blocks_confirmed_allergen(ingredient, ctx):
    ing = ingredient(name="蛋黄", allergen_group="蛋")
    v = allergen_rule(ing, ctx(confirmed_allergens=frozenset({"蛋"})))
    assert len(v) == 1 and v[0].severity == "block" and v[0].rule == "allergen_match"


def test_blocks_avoidance(ingredient, ctx):
    ing = ingredient(name="蛋黄", allergen_group="蛋")
    v = allergen_rule(ing, ctx(avoidance=frozenset({"蛋"})))
    assert len(v) == 1 and v[0].severity == "block"


def test_no_block_when_group_not_in_list(ingredient, ctx):
    ing = ingredient(name="蛋黄", allergen_group="蛋")
    assert allergen_rule(ing, ctx(confirmed_allergens=frozenset({"鱼"}))) == []


def test_blocks_name_in_avoidance(ingredient, ctx):
    # 名字命中忌口(无 allergen_group,模拟用户按食材名录入)
    ing = ingredient(name="牛肉", allergen_group=None)
    v = allergen_rule(ing, ctx(avoidance=frozenset({"牛肉"})))
    assert len(v) == 1 and v[0].rule == "allergen_match" and v[0].severity == "block"


def test_blocks_name_in_confirmed_allergens(ingredient, ctx):
    # 名字命中确诊过敏(无 allergen_group)
    ing = ingredient(name="牛肉", allergen_group=None)
    v = allergen_rule(ing, ctx(confirmed_allergens=frozenset({"牛肉"})))
    assert len(v) == 1 and v[0].rule == "allergen_match" and v[0].severity == "block"
