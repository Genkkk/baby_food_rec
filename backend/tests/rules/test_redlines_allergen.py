import pytest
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
