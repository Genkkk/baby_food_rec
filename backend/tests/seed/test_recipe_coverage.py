"""覆盖测试:6-24 月龄 × 每个餐次至少 1 个候选食谱。

填补 breakfast 10-24 / lunch 19-24 / dinner 13-17 的覆盖空洞后,
每个 MealType × age(6..24) 经 `filter_recipes` 应至少留下 1 个候选。
"""
from app.models.enums import MealType
from app.recommend.pipeline import _recipes_of_meal
from app.rules.context import BabyContext, ResolvedRecipe
from app.rules.engine import filter_recipes


def _candidates(session, meal_type: MealType, age: int) -> list[ResolvedRecipe]:
    pairs = _recipes_of_meal(session, meal_type)
    rrs = [ResolvedRecipe(r, ings) for (r, ings) in pairs]
    ctx = BabyContext(
        age_months=age,
        confirmed_allergens=frozenset(),
        avoidance=frozenset(),
    )
    return filter_recipes(rrs, ctx)


def test_every_meal_has_candidate_for_every_age_6_to_24(seed_data):
    """每个 MealType × 6..24 月龄至少 1 个候选;空则报具体 meal@age。"""
    failures: list[str] = []
    for meal in MealType:
        for age in range(6, 25):
            if not _candidates(seed_data, meal, age):
                failures.append(f"{meal.value} 无候选 @ {age} 月")
    assert not failures, "覆盖空洞:\n" + "\n".join(failures)
