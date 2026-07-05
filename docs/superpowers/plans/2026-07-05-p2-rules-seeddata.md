# P2: Rules Engine + Seed Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the safety-baseline rules engine (pure functions over `BabyContext`) and a ~20-ingredient / ~15-recipe seed library (JSON + idempotent CLI), so P3's recommendation pipeline has a rule filter/guardrail and a vetted fact source.

**Architecture:** Pure-function rule library — each red line is one function returning `list[Violation]`; `engine.py` composes them. Recipe-level rules consume a `ResolvedRecipe` value object (recipe + resolved ingredients). Seed data is JSON, loaded by an idempotent upsert CLI that validates every recipe through the rules before insert. No new dependencies (stdlib `json`).

**Tech Stack:** Python ≥3.11 (conda `py311`), SQLAlchemy 2.0 (reusing P1 models), pytest, stdlib json.

## Global Constraints

- Python ≥3.11 via conda env `py311` absolute interpreter `/opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python` (system `python3` is 3.9 — wrong). Run `$PY -m pytest ...` from `backend/`. No pip; deps already installed.
- Reuse P1's models (`Ingredient`, `Recipe`, `RecipeIngredient`) and enums (`ChokingHazardLevel`, `Texture`, `MealType`). Do not redefine them.
- Rules engine = pure functions, no DB/session/FastAPI imports inside `app/rules/` (only `app.rules.context`, `app.models.food`, `app.models.enums`). Rule unit tests construct ORM objects in-memory (no session) — fast and isolated.
- Seed loader functions take an injected `Session` (so tests use the SQLite `db_session` fixture); the CLI `__main__.py` is the only place that opens `SessionLocal`.
- 禁忌红线阈值实现时按 spec §8 用 WebSearch 核对权威来源(中国营养学会/WHO/儿科指南)。常量值以本计划为准,若有权威差异在 review 时提出。
- 每步 TDD:先写失败测试 → 跑红 → 实现 → 跑绿 → commit。Conventional Commits。
- 命令默认在 `backend/` 下跑。

---

## File Structure

```
backend/app/
  rules/
    __init__.py
    context.py        # BabyContext, Violation, ResolvedRecipe 数据类
    redlines.py       # 常量 + 每条红线纯函数(食材级 + 食谱级)
    engine.py         # 组合规则:ingredient_violations/recipe_violations/is_recipe_allowed/filter_recipes
    seed_validate.py  # validate_recipe_structure(无 baby,seed 入库前校验)
  seed/
    __init__.py
    data/ingredients.json
    data/recipes.json
    loader.py         # load_ingredients(session), load_recipes(session) —— 幂等 upsert + 规则校验
    __main__.py       # python -m app.seed  /  python -m app.seed load
backend/tests/
  rules/
    __init__.py
    conftest.py             # make_ingredient/make_recipe/make_ctx 构造器 + fixtures
    test_context.py
    test_redlines_age.py
    test_redlines_allergen.py
    test_redlines_recipe_age_range.py
    test_redlines_honey.py
    test_redlines_salt_sugar.py
    test_redlines_caffeine.py
    test_redlines_forbidden.py
    test_redlines_choking.py
    test_redlines_new_high_allergen.py
    test_engine.py
    test_seed_validate.py
  seed/
    __init__.py
    test_loader.py
```

**Responsibilities:** `context.py` = data types only; `redlines.py` = one function per rule + threshold constants; `engine.py` = composition only (no new logic); `seed_validate.py` = no-baby structural validation reusing `redlines`; `loader.py` = JSON → DB upsert, delegates validation to `seed_validate`.

**Signature refinement vs spec §5.2:** recipe-level rules take `ResolvedRecipe` (recipe + `list[Ingredient]`) rather than bare `Recipe`, because `choking_rule` needs each ingredient's level and `RecipeIngredient` has no `ingredient` relationship. `recipe_violations(rr: ResolvedRecipe, ctx)`, `is_recipe_allowed(rr, ctx)`, `filter_recipes(items: list[ResolvedRecipe], ctx)`.

---

## Task 1: Foundation — data classes + constants + test builders

**Files:**
- Create: `backend/app/rules/__init__.py` (empty)
- Create: `backend/app/rules/context.py`
- Create: `backend/app/rules/redlines.py` (constants only, no functions yet)
- Create: `backend/tests/rules/__init__.py` (empty)
- Create: `backend/tests/rules/conftest.py`
- Test: `backend/tests/rules/test_context.py`

**Interfaces:**
- Produces: `BabyContext(age_months: int, confirmed_allergens: frozenset[str], avoidance: frozenset[str], tried_ingredient_ids: frozenset[int] = frozenset())`; `Violation(rule: str, severity: str, reason: str)`; `ResolvedRecipe(recipe: Recipe, ingredients: list[Ingredient])` — all `@dataclass(frozen=True)`.
- Produces constants in `redlines.py`: `HONEY`, `SALT`, `SUGAR`, `HONEY_MIN_AGE=12`, `SALT_MIN_AGE=12`, `SUGAR_MIN_AGE=24`, `CAFFEINE_INGREDIENTS`, `FORBIDDEN_INGREDIENTS`, `HIGH_ALLERGEN_GROUPS`, `SAFE_TEXTURES_FOR_PROCESSING`.
- Produces test builders `make_ingredient`, `make_recipe`, `make_ctx` (used by all later rule tests).

- [ ] **Step 1: Write the failing test**

`backend/tests/rules/test_context.py`:
```python
from app.rules.context import BabyContext, Violation, ResolvedRecipe
from app.rules import redlines as R
from app.models.enums import Texture


def test_babycontext_defaults_tried_empty():
    ctx = BabyContext(age_months=8, confirmed_allergens=frozenset(), avoidance=frozenset())
    assert ctx.tried_ingredient_ids == frozenset()


def test_violation_fields():
    v = Violation(rule="honey_under_12m", severity="block", reason="x")
    assert v.rule == "honey_under_12m"
    assert v.severity == "block"


def test_constants_present():
    assert R.HONEY_MIN_AGE == 12
    assert R.SALT_MIN_AGE == 12
    assert R.SUGAR_MIN_AGE == 24
    assert "茶叶" in R.CAFFEINE_INGREDIENTS
    assert "鲨鱼" in R.FORBIDDEN_INGREDIENTS
    assert "蛋" in R.HIGH_ALLERGEN_GROUPS
    assert Texture.puree in R.SAFE_TEXTURES_FOR_PROCESSING
    assert Texture.mash in R.SAFE_TEXTURES_FOR_PROCESSING
    assert Texture.chunk not in R.SAFE_TEXTURES_FOR_PROCESSING
```

`backend/tests/rules/conftest.py`:
```python
import pytest

from app.models.enums import ChokingHazardLevel, MealType, Texture
from app.models.food import Ingredient, Recipe
from app.rules.context import BabyContext


def make_ingredient(
    name="米粉", min_age_months=6, category="谷类",
    allergen_group=None, choking_hazard_level=ChokingHazardLevel.none,
    nutrition=None, safety_notes=None, _id=None,
):
    ing = Ingredient(
        name=name, category=category, min_age_months=min_age_months,
        allergen_group=allergen_group, choking_hazard_level=choking_hazard_level,
        nutrition=nutrition or {}, safety_notes=safety_notes,
    )
    if _id is not None:
        ing.id = _id
    return ing


def make_recipe(
    name="食谱", min_age=6, max_age=12, texture=Texture.puree,
    meal_type=MealType.lunch, _id=None,
):
    r = Recipe(name=name, min_age=min_age, max_age=max_age, texture=texture, meal_type=meal_type)
    if _id is not None:
        r.id = _id
    return r


def make_ctx(age_months=8, confirmed_allergens=frozenset(), avoidance=frozenset(), tried_ingredient_ids=frozenset()):
    return BabyContext(
        age_months=age_months,
        confirmed_allergens=confirmed_allergens,
        avoidance=avoidance,
        tried_ingredient_ids=tried_ingredient_ids,
    )


@pytest.fixture
def ctx():
    return make_ctx


@pytest.fixture
def ingredient():
    return make_ingredient


@pytest.fixture
def recipe():
    return make_recipe
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/rules/test_context.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.rules'`.

- [ ] **Step 3: Create the modules**

`backend/app/rules/__init__.py` (empty).

`backend/app/rules/context.py`:
```python
from dataclasses import dataclass, field

from app.models.food import Ingredient, Recipe


@dataclass(frozen=True)
class BabyContext:
    age_months: int
    confirmed_allergens: frozenset[str]
    avoidance: frozenset[str]
    tried_ingredient_ids: frozenset[int] = field(default=frozenset())


@dataclass(frozen=True)
class Violation:
    rule: str
    severity: str   # "block" | "warn"
    reason: str


@dataclass(frozen=True)
class ResolvedRecipe:
    recipe: Recipe
    ingredients: list[Ingredient]
```

`backend/app/rules/redlines.py` (constants only — functions added in later tasks):
```python
from app.models.enums import Texture

# 显式红线阈值(代码兜底,数据填错也拦得住)
HONEY = "蜂蜜"
SALT = "盐"
SUGAR = "糖"
HONEY_MIN_AGE = 12   # 蜂蜜 <12 月禁(肉毒杆菌)
SALT_MIN_AGE = 12    # 盐 <12 月不添加
SUGAR_MIN_AGE = 24   # 糖 <24 月禁

# 6–24 月全阶段禁(咖啡因)
CAFFEINE_INGREDIENTS = frozenset({"茶叶", "咖啡", "巧克力"})

# 任何月龄禁用(重金属/毒素/酒精)
FORBIDDEN_INGREDIENTS = frozenset({
    "鲨鱼", "剑鱼", "大金枪鱼", "河豚",
    "茶叶", "咖啡", "巧克力", "酒精",
})

# 高致敏组(渐进引入 + 首次少量观察)
HIGH_ALLERGEN_GROUPS = frozenset({"蛋", "花生", "鱼", "甲壳", "小麦", "大豆", "坚果"})

# needs_processing 食材仅可用于泥/糊质地(已磨碎形态)
SAFE_TEXTURES_FOR_PROCESSING = frozenset({Texture.puree, Texture.mash})
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/rules/test_context.py -v`
Expected: `3 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/rules backend/tests/rules
git commit -m "feat: add rules foundation — data classes, constants, test builders"
```

---

## Task 2: Data-driven rules — age, allergen, recipe_age_range

**Files:**
- Modify: `backend/app/rules/redlines.py` (append 3 functions)
- Test: `backend/tests/rules/test_redlines_age.py`, `test_redlines_allergen.py`, `test_redlines_recipe_age_range.py`

**Interfaces:**
- Produces: `age_rule(ing: Ingredient, ctx: BabyContext) -> list[Violation]`; `allergen_rule(ing, ctx) -> list[Violation]`; `recipe_age_range_rule(rr: ResolvedRecipe, ctx) -> list[Violation]`. Each returns `[]` when allowed.

- [ ] **Step 1: Write the failing tests**

`backend/tests/rules/test_redlines_age.py`:
```python
from app.rules.redlines import age_rule


def test_age_ok_at_min():
    assert age_rule(ingredient(name="米粉", min_age_months=6), ctx(age_months=6)) == []


def test_age_blocks_below_min():
    v = age_rule(ingredient(name="米粉", min_age_months=6), ctx(age_months=5))
    assert len(v) == 1 and v[0].severity == "block" and v[0].rule == "age_under_min"
```

`backend/tests/rules/test_redlines_allergen.py`:
```python
from app.rules.redlines import allergen_rule


def test_no_violation_when_no_allergen_group():
    assert allergen_rule(ingredient(name="米粉", allergen_group=None), ctx()) == []


def test_blocks_confirmed_allergen():
    ing = ingredient(name="蛋黄", allergen_group="蛋")
    v = allergen_rule(ing, ctx(confirmed_allergens=frozenset({"蛋"})))
    assert len(v) == 1 and v[0].severity == "block" and v[0].rule == "allergen_match"


def test_blocks_avoidance():
    ing = ingredient(name="蛋黄", allergen_group="蛋")
    v = allergen_rule(ing, ctx(avoidance=frozenset({"蛋"})))
    assert len(v) == 1 and v[0].severity == "block"


def test_no_block_when_group_not_in_list():
    ing = ingredient(name="蛋黄", allergen_group="蛋")
    assert allergen_rule(ing, ctx(confirmed_allergens=frozenset({"鱼"}))) == []
```

`backend/tests/rules/test_redlines_recipe_age_range.py`:
```python
from app.rules.context import ResolvedRecipe
from app.rules.redlines import recipe_age_range_rule


def test_in_range_ok():
    rr = ResolvedRecipe(recipe=recipe(min_age=6, max_age=12), ingredients=[])
    assert recipe_age_range_rule(rr, ctx(age_months=8)) == []


def test_below_range_blocked():
    rr = ResolvedRecipe(recipe=recipe(min_age=9, max_age=12), ingredients=[])
    v = recipe_age_range_rule(rr, ctx(age_months=6))
    assert len(v) == 1 and v[0].severity == "block" and v[0].rule == "recipe_age_out_of_range"


def test_above_range_blocked():
    rr = ResolvedRecipe(recipe=recipe(min_age=6, max_age=9), ingredients=[])
    v = recipe_age_range_rule(rr, ctx(age_months=12))
    assert len(v) == 1 and v[0].severity == "block"
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `$PY -m pytest tests/rules/test_redlines_age.py tests/rules/test_redlines_allergen.py tests/rules/test_redlines_recipe_age_range.py -v`
Expected: FAIL — `ImportError: cannot import name 'age_rule'`.

- [ ] **Step 3: Append the 3 functions to `redlines.py`**

```python
from app.rules.context import BabyContext, ResolvedRecipe, Violation


def age_rule(ing, ctx: BabyContext):
    if ctx.age_months < ing.min_age_months:
        return [Violation("age_under_min", "block",
                          f"{ing.name}需≥{ing.min_age_months}月,宝宝{ctx.age_months}月")]
    return []


def allergen_rule(ing, ctx: BabyContext):
    if ing.allergen_group and ing.allergen_group in (ctx.confirmed_allergens | ctx.avoidance):
        return [Violation("allergen_match", "block",
                          f"{ing.name}属{ing.allergen_group},在宝宝过敏/忌口名单")]
    return []


def recipe_age_range_rule(rr: ResolvedRecipe, ctx: BabyContext):
    r = rr.recipe
    if not (r.min_age <= ctx.age_months <= r.max_age):
        return [Violation("recipe_age_out_of_range", "block",
                          f"{r.name}适用{r.min_age}-{r.max_age}月,宝宝{ctx.age_months}月")]
    return []
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `$PY -m pytest tests/rules/test_redlines_age.py tests/rules/test_redlines_allergen.py tests/rules/test_redlines_recipe_age_range.py -v`
Expected: `8 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/rules/redlines.py backend/tests/rules/test_redlines_age.py backend/tests/rules/test_redlines_allergen.py backend/tests/rules/test_redlines_recipe_age_range.py
git commit -m "feat: add data-driven rules — age, allergen, recipe age range"
```

---

## Task 3: Explicit ban rules — honey, salt/sugar, caffeine, forbidden

**Files:**
- Modify: `backend/app/rules/redlines.py` (append 4 functions)
- Test: `backend/tests/rules/test_redlines_honey.py`, `test_redlines_salt_sugar.py`, `test_redlines_caffeine.py`, `test_redlines_forbidden.py`

**Interfaces:**
- Produces: `honey_rule(ing, ctx)`, `salt_sugar_rule(ing, ctx)`, `caffeine_rule(ing, ctx)`, `forbidden_ingredients_rule(ing, ctx)` — all `-> list[Violation]`.

- [ ] **Step 1: Write the failing tests**

`backend/tests/rules/test_redlines_honey.py`:
```python
from app.rules.redlines import honey_rule
from app.rules import redlines as R


def test_honey_blocked_under_12():
    v = honey_rule(ingredient(name=R.HONEY, min_age_months=6), ctx(age_months=6))
    assert len(v) == 1 and v[0].rule == "honey_under_12m" and v[0].severity == "block"


def test_honey_ok_at_12():
    assert honey_rule(ingredient(name=R.HONEY, min_age_months=12), ctx(age_months=12)) == []


def test_non_honey_unaffected():
    assert honey_rule(ingredient(name="米粉"), ctx(age_months=6)) == []
```

`backend/tests/rules/test_redlines_salt_sugar.py`:
```python
from app.rules.redlines import salt_sugar_rule
from app.rules import redlines as R


def test_salt_blocked_under_12():
    v = salt_sugar_rule(ingredient(name=R.SALT), ctx(age_months=6))
    assert len(v) == 1 and v[0].rule == "salt_under_12m"


def test_salt_ok_at_12():
    assert salt_sugar_rule(ingredient(name=R.SALT), ctx(age_months=12)) == []


def test_sugar_blocked_under_24():
    v = salt_sugar_rule(ingredient(name=R.SUGAR), ctx(age_months=18))
    assert len(v) == 1 and v[0].rule == "sugar_under_24m"


def test_sugar_ok_at_24():
    assert salt_sugar_rule(ingredient(name=R.SUGAR), ctx(age_months=24)) == []
```

`backend/tests/rules/test_redlines_caffeine.py`:
```python
import pytest

from app.rules.redlines import caffeine_rule


@pytest.mark.parametrize("name", ["茶叶", "咖啡", "巧克力"])
@pytest.mark.parametrize("age", [6, 12, 24])
def test_caffeine_blocked_all_ages(name, age):
    v = caffeine_rule(ingredient(name=name), ctx(age_months=age))
    assert len(v) == 1 and v[0].rule == "caffeine_banned" and v[0].severity == "block"


def test_non_caffeine_ok():
    assert caffeine_rule(ingredient(name="米粉"), ctx(age_months=6)) == []
```

`backend/tests/rules/test_redlines_forbidden.py`:
```python
import pytest

from app.rules.redlines import forbidden_ingredients_rule, FORBIDDEN_INGREDIENTS


@pytest.mark.parametrize("name", ["鲨鱼", "剑鱼", "大金枪鱼", "河豚", "酒精"])
@pytest.mark.parametrize("age", [6, 12, 24])
def test_forbidden_blocked_any_age(name, age):
    v = forbidden_ingredients_rule(ingredient(name=name), ctx(age_months=age))
    assert len(v) == 1 and v[0].rule == "forbidden_ingredient" and v[0].severity == "block"


def test_allowed_ingredient_ok():
    assert forbidden_ingredients_rule(ingredient(name="鳕鱼"), ctx(age_months=6)) == []
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `$PY -m pytest tests/rules/test_redlines_honey.py tests/rules/test_redlines_salt_sugar.py tests/rules/test_redlines_caffeine.py tests/rules/test_redlines_forbidden.py -v`
Expected: FAIL — `ImportError: cannot import name 'honey_rule'`.

- [ ] **Step 3: Append the 4 functions to `redlines.py`**

```python
def honey_rule(ing, ctx: BabyContext):
    if ing.name == HONEY and ctx.age_months < HONEY_MIN_AGE:
        return [Violation("honey_under_12m", "block", "蜂蜜<12月禁(肉毒杆菌风险)")]
    return []


def salt_sugar_rule(ing, ctx: BabyContext):
    if ing.name == SALT and ctx.age_months < SALT_MIN_AGE:
        return [Violation("salt_under_12m", "block", "盐<12月不添加")]
    if ing.name == SUGAR and ctx.age_months < SUGAR_MIN_AGE:
        return [Violation("sugar_under_24m", "block", "糖<24月禁")]
    return []


def caffeine_rule(ing, ctx: BabyContext):
    if ing.name in CAFFEINE_INGREDIENTS:
        return [Violation("caffeine_banned", "block", f"{ing.name}含咖啡因,6-24月全禁")]
    return []


def forbidden_ingredients_rule(ing, ctx: BabyContext):
    if ing.name in FORBIDDEN_INGREDIENTS:
        return [Violation("forbidden_ingredient", "block", f"{ing.name}在禁用食材名单")]
    return []
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `$PY -m pytest tests/rules/test_redlines_honey.py tests/rules/test_redlines_salt_sugar.py tests/rules/test_redlines_caffeine.py tests/rules/test_redlines_forbidden.py -v`
Expected: all pass (caffeine 3×3 + forbidden 5×3 + others).

- [ ] **Step 5: Commit**

```bash
git add backend/app/rules/redlines.py backend/tests/rules/test_redlines_honey.py backend/tests/rules/test_redlines_salt_sugar.py backend/tests/rules/test_redlines_caffeine.py backend/tests/rules/test_redlines_forbidden.py
git commit -m "feat: add explicit ban rules — honey, salt/sugar, caffeine, forbidden"
```

---

## Task 4: Choking rule (recipe-level)

**Files:**
- Modify: `backend/app/rules/redlines.py` (append `choking_rule`)
- Test: `backend/tests/rules/test_redlines_choking.py`

**Interfaces:**
- Produces: `choking_rule(rr: ResolvedRecipe, ctx: BabyContext) -> list[Violation]`. `forbidden` level → block any age; `needs_processing` → block unless `recipe.texture in SAFE_TEXTURES_FOR_PROCESSING`.

- [ ] **Step 1: Write the failing test**

`backend/tests/rules/test_redlines_choking.py`:
```python
from app.models.enums import ChokingHazardLevel, Texture
from app.rules.context import ResolvedRecipe
from app.rules.redlines import choking_rule


def test_forbidden_level_blocked():
    nut = ingredient(name="整粒花生", choking_hazard_level=ChokingHazardLevel.forbidden)
    rr = ResolvedRecipe(recipe=recipe(texture=Texture.puree), ingredients=[nut])
    v = choking_rule(rr, ctx(age_months=12))
    assert len(v) == 1 and v[0].rule == "choking_forbidden" and v[0].severity == "block"


def test_needs_processing_ok_in_puree():
    pb = ingredient(name="花生酱", choking_hazard_level=ChokingHazardLevel.needs_processing)
    rr = ResolvedRecipe(recipe=recipe(texture=Texture.puree), ingredients=[pb])
    assert choking_rule(rr, ctx(age_months=8)) == []


def test_needs_processing_ok_in_mash():
    pb = ingredient(name="花生酱", choking_hazard_level=ChokingHazardLevel.needs_processing)
    rr = ResolvedRecipe(recipe=recipe(texture=Texture.mash), ingredients=[pb])
    assert choking_rule(rr, ctx(age_months=9)) == []


def test_needs_processing_blocked_in_chunk():
    pb = ingredient(name="花生酱", choking_hazard_level=ChokingHazardLevel.needs_processing)
    rr = ResolvedRecipe(recipe=recipe(texture=Texture.chunk), ingredients=[pb])
    v = choking_rule(rr, ctx(age_months=18))
    assert len(v) == 1 and v[0].rule == "choking_needs_processing"


def test_none_level_ok_in_any_texture():
    rice = ingredient(name="米粉", choking_hazard_level=ChokingHazardLevel.none)
    rr = ResolvedRecipe(recipe=recipe(texture=Texture.chunk), ingredients=[rice])
    assert choking_rule(rr, ctx(age_months=18)) == []
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/rules/test_redlines_choking.py -v`
Expected: FAIL — `ImportError: cannot import name 'choking_rule'`.

- [ ] **Step 3: Append `choking_rule` to `redlines.py`**

```python
from app.models.enums import ChokingHazardLevel


def choking_rule(rr: ResolvedRecipe, ctx: BabyContext):
    out = []
    for ing in rr.ingredients:
        if ing.choking_hazard_level == ChokingHazardLevel.forbidden:
            out.append(Violation("choking_forbidden", "block", f"{ing.name}为噎呛禁用食材"))
        elif ing.choking_hazard_level == ChokingHazardLevel.needs_processing and rr.recipe.texture not in SAFE_TEXTURES_FOR_PROCESSING:
            out.append(Violation("choking_needs_processing", "block",
                                 f"{ing.name}需磨碎,仅可用于泥/糊质地食谱"))
    return out
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/rules/test_redlines_choking.py -v`
Expected: `5 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/rules/redlines.py backend/tests/rules/test_redlines_choking.py
git commit -m "feat: add choking rule (forbidden + needs_processing texture gate)"
```

---

## Task 5: New-high-allergen rule (warn)

**Files:**
- Modify: `backend/app/rules/redlines.py` (append `new_high_allergen_rule`)
- Test: `backend/tests/rules/test_redlines_new_high_allergen.py`

**Interfaces:**
- Produces: `new_high_allergen_rule(ing, ctx) -> list[Violation]` with `severity="warn"` when `ing.allergen_group in HIGH_ALLERGEN_GROUPS` and `ing.id not in ctx.tried_ingredient_ids`.

- [ ] **Step 1: Write the failing test**

`backend/tests/rules/test_redlines_new_high_allergen.py`:
```python
from app.rules.redlines import new_high_allergen_rule


def test_warns_for_untried_high_allergen():
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    v = new_high_allergen_rule(egg, ctx(age_months=8, tried_ingredient_ids=frozenset()))
    assert len(v) == 1 and v[0].severity == "warn" and v[0].rule == "new_high_allergen"


def test_no_warn_when_already_tried():
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    v = new_high_allergen_rule(egg, ctx(age_months=8, tried_ingredient_ids=frozenset({7})))
    assert v == []


def test_no_warn_for_non_high_allergen_group():
    rice = ingredient(name="米粉", allergen_group=None, _id=1)
    assert new_high_allergen_rule(rice, ctx(age_months=6)) == []
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/rules/test_redlines_new_high_allergen.py -v`
Expected: FAIL — `ImportError: cannot import name 'new_high_allergen_rule'`.

- [ ] **Step 3: Append `new_high_allergen_rule` to `redlines.py`**

```python
def new_high_allergen_rule(ing, ctx: BabyContext):
    if ing.allergen_group in HIGH_ALLERGEN_GROUPS and ing.id not in ctx.tried_ingredient_ids:
        return [Violation("new_high_allergen", "warn",
                          f"{ing.name}属高致敏组且未尝试过,首次少量·观察3天")]
    return []
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/rules/test_redlines_new_high_allergen.py -v`
Expected: `3 passed`.

- [ ] **Step 5: Run all rules tests so far**

Run: `$PY -m pytest tests/rules/ -v`
Expected: all green (context + age/allergen/recipe_age_range + honey/salt_sugar/caffeine/forbidden + choking + new_high_allergen).

- [ ] **Step 6: Commit**

```bash
git add backend/app/rules/redlines.py backend/tests/rules/test_redlines_new_high_allergen.py
git commit -m "feat: add new-high-allergen warn rule"
```

---

## Task 6: Engine — compose rules

**Files:**
- Create: `backend/app/rules/engine.py`
- Test: `backend/tests/rules/test_engine.py`

**Interfaces:**
- Produces: `ingredient_violations(ing, ctx) -> list[Violation]`; `recipe_violations(rr: ResolvedRecipe, ctx) -> list[Violation]`; `is_recipe_allowed(rr, ctx) -> bool`; `filter_recipes(items: list[ResolvedRecipe], ctx) -> list[ResolvedRecipe]`. `is_recipe_allowed` returns True iff no `severity="block"` violation; warns do not block.

- [ ] **Step 1: Write the failing test**

`backend/tests/rules/test_engine.py`:
```python
from app.models.enums import ChokingHazardLevel, Texture
from app.rules.context import ResolvedRecipe
from app.rules.engine import (
    filter_recipes, ingredient_violations, is_recipe_allowed, recipe_violations,
)


def test_ingredient_violations_collects_blocks():
    from app.rules import redlines as R
    v = ingredient_violations(
        ingredient(name=R.HONEY, min_age_months=6), ctx(age_months=6),
    )
    rules = {x.rule for x in v}
    assert "honey_under_12m" in rules
    assert all(x.severity == "block" for x in v if x.rule != "new_high_allergen")


def test_recipe_violations_includes_recipe_and_ingredient_rules():
    nut = ingredient(name="整粒花生", choking_hazard_level=ChokingHazardLevel.forbidden)
    rr = ResolvedRecipe(recipe=recipe(min_age=6, max_age=9, texture=Texture.puree), ingredients=[nut])
    v = recipe_violations(rr, ctx(age_months=8))
    rules = {x.rule for x in v}
    assert "choking_forbidden" in rules


def test_is_recipe_allowed_true_when_no_block():
    rice = ingredient(name="米粉", min_age_months=6)
    rr = ResolvedRecipe(recipe=recipe(min_age=6, max_age=9), ingredients=[rice])
    assert is_recipe_allowed(rr, ctx(age_months=8)) is True


def test_is_recipe_allowed_false_when_block():
    nut = ingredient(name="整粒花生", choking_hazard_level=ChokingHazardLevel.forbidden)
    rr = ResolvedRecipe(recipe=recipe(min_age=6, max_age=9, texture=Texture.puree), ingredients=[nut])
    assert is_recipe_allowed(rr, ctx(age_months=8)) is False


def test_warn_does_not_block():
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    rr = ResolvedRecipe(recipe=recipe(min_age=6, max_age=9), ingredients=[egg])
    # only a warn present -> still allowed
    assert is_recipe_allowed(rr, ctx(age_months=8)) is True
    rules = {x.severity for x in recipe_violations(rr, ctx(age_months=8))}
    assert "warn" in rules and "block" not in rules


def test_filter_recipes_keeps_only_allowed():
    rice = ingredient(name="米粉", min_age_months=6)
    nut = ingredient(name="整粒花生", choking_hazard_level=ChokingHazardLevel.forbidden)
    ok = ResolvedRecipe(recipe=recipe(name="ok", min_age=6, max_age=9), ingredients=[rice])
    bad = ResolvedRecipe(recipe=recipe(name="bad", min_age=6, max_age=9, texture=Texture.puree), ingredients=[nut])
    kept = filter_recipes([ok, bad], ctx(age_months=8))
    assert [rr.recipe.name for rr in kept] == ["ok"]
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/rules/test_engine.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.rules.engine'`.

- [ ] **Step 3: Create `engine.py`**

```python
from app.rules import redlines as R
from app.rules.context import BabyContext, ResolvedRecipe, Violation

_INGREDIENT_RULES = (
    R.age_rule,
    R.allergen_rule,
    R.honey_rule,
    R.salt_sugar_rule,
    R.caffeine_rule,
    R.forbidden_ingredients_rule,
    R.new_high_allergen_rule,
)
_RECIPE_RULES = (R.recipe_age_range_rule, R.choking_rule)


def ingredient_violations(ing, ctx: BabyContext) -> list[Violation]:
    return [v for rule in _INGREDIENT_RULES for v in rule(ing, ctx)]


def recipe_violations(rr: ResolvedRecipe, ctx: BabyContext) -> list[Violation]:
    out: list[Violation] = []
    for rule in _RECIPE_RULES:
        out.extend(rule(rr, ctx))
    for ing in rr.ingredients:
        out.extend(ingredient_violations(ing, ctx))
    return out


def is_recipe_allowed(rr: ResolvedRecipe, ctx: BabyContext) -> bool:
    return not any(v.severity == "block" for v in recipe_violations(rr, ctx))


def filter_recipes(items: list[ResolvedRecipe], ctx: BabyContext) -> list[ResolvedRecipe]:
    return [rr for rr in items if is_recipe_allowed(rr, ctx)]
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/rules/test_engine.py -v`
Expected: `6 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/rules/engine.py backend/tests/rules/test_engine.py
git commit -m "feat: add rules engine — compose, allow-check, filter"
```

---

## Task 7: Seed structural validation

**Files:**
- Create: `backend/app/rules/seed_validate.py`
- Test: `backend/tests/rules/test_seed_validate.py`

**Interfaces:**
- Consumes: `R.choking_rule`, `R.forbidden_ingredients_rule`, `R.age_rule`, `R.honey_rule`, `R.salt_sugar_rule`, `R.caffeine_rule`, `BabyContext`, `ResolvedRecipe` (all from earlier tasks).
- Produces: `validate_recipe_structure(recipe: Recipe, ingredients: list[Ingredient]) -> list[Violation]` — no baby context. Returns block-severity violations only: `min_age > max_age`, choking/texture mismatch, forbidden ingredient, and threshold contradictions vs `recipe.min_age` (honey/salt/sugar/caffeine/age). Excludes allergen (no baby) and new-high-allergen (warn).

- [ ] **Step 1: Write the failing test**

`backend/tests/rules/test_seed_validate.py`:
```python
from app.models.enums import ChokingHazardLevel, Texture
from app.rules import redlines as R
from app.rules.seed_validate import validate_recipe_structure


def _rec(recipe_builder, ingredients, **kw):
    return recipe_builder(texture=kw.pop("texture", Texture.puree), **kw), ingredients


def test_clean_recipe_no_violations(recipe, ingredient):
    rice = ingredient(name="米粉", min_age_months=6)
    rec, ings = _rec(recipe, [rice], min_age=6, max_age=9)
    assert validate_recipe_structure(rec, ings) == []


def test_min_age_gt_max_age(recipe):
    rec, ings = _rec(recipe, [], min_age=12, max_age=6)
    v = validate_recipe_structure(rec, ings)
    assert any(x.rule == "min_age_gt_max_age" for x in v)


def test_honey_in_low_min_age_recipe_rejected(recipe, ingredient):
    honey = ingredient(name=R.HONEY, min_age_months=6)
    rec, ings = _rec(recipe, [honey], min_age=6, max_age=9)
    v = validate_recipe_structure(rec, ings)
    assert any(x.rule == "honey_under_12m" for x in v)


def test_honey_in_12m_recipe_ok(recipe, ingredient):
    honey = ingredient(name=R.HONEY, min_age_months=12)
    rec, ings = _rec(recipe, [honey], min_age=12, max_age=18)
    assert validate_recipe_structure(rec, ings) == []


def test_forbidden_ingredient_rejected(recipe, ingredient):
    shark = ingredient(name="鲨鱼", min_age_months=6)
    rec, ings = _rec(recipe, [shark], min_age=6, max_age=9)
    v = validate_recipe_structure(rec, ings)
    assert any(x.rule == "forbidden_ingredient" for x in v)


def test_needs_processing_in_chunk_rejected(recipe, ingredient):
    pb = ingredient(name="花生酱", choking_hazard_level=ChokingHazardLevel.needs_processing)
    rec, ings = _rec(recipe, [pb], texture=Texture.chunk, min_age=12, max_age=18)
    v = validate_recipe_structure(rec, ings)
    assert any(x.rule == "choking_needs_processing" for x in v)


def test_needs_processing_in_puree_ok(recipe, ingredient):
    pb = ingredient(name="花生酱", choking_hazard_level=ChokingHazardLevel.needs_processing)
    rec, ings = _rec(recipe, [pb], texture=Texture.puree, min_age=6, max_age=9)
    assert validate_recipe_structure(rec, ings) == []


def test_no_warn_violations_returned(recipe, ingredient):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    rec, ings = _rec(recipe, [egg], min_age=6, max_age=9)
    v = validate_recipe_structure(rec, ings)
    assert all(x.severity == "block" for x in v)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/rules/test_seed_validate.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.rules.seed_validate'`.

- [ ] **Step 3: Create `seed_validate.py`**

```python
from app.models.food import Ingredient, Recipe
from app.rules import redlines as R
from app.rules.context import BabyContext, ResolvedRecipe, Violation

_BLOCK_INGREDIENT_RULES = (
    R.age_rule,
    R.honey_rule,
    R.salt_sugar_rule,
    R.caffeine_rule,
    R.forbidden_ingredients_rule,
)


def validate_recipe_structure(recipe: Recipe, ingredients: list[Ingredient]) -> list[Violation]:
    out: list[Violation] = []
    if recipe.min_age > recipe.max_age:
        out.append(Violation("min_age_gt_max_age", "block",
                             f"min_age({recipe.min_age})>max_age({recipe.max_age})"))
    # 噎呛:质地一致性(与月龄无关,纯结构检查),复用 choking_rule
    dummy_ctx = BabyContext(age_months=recipe.min_age, confirmed_allergens=frozenset(), avoidance=frozenset())
    out.extend(R.choking_rule(ResolvedRecipe(recipe, ingredients), dummy_ctx))
    # 在 recipe.min_age 下检查食材级硬规则(捕捉蜂蜜/盐糖/咖啡因/年龄矛盾)
    for ing in ingredients:
        for rule in _BLOCK_INGREDIENT_RULES:
            out.extend(rule(ing, dummy_ctx))
    return out
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/rules/test_seed_validate.py -v`
Expected: `8 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/rules/seed_validate.py backend/tests/rules/test_seed_validate.py
git commit -m "feat: add seed structural validation (no-baby rule checks)"
```

---

## Task 8: Seed loader + CLI

**Files:**
- Create: `backend/app/seed/__init__.py` (empty)
- Create: `backend/app/seed/loader.py`
- Create: `backend/app/seed/__main__.py`
- Test: `backend/tests/seed/__init__.py` (empty)
- Test: `backend/tests/seed/test_loader.py`

**Interfaces:**
- Consumes: `Ingredient`, `Recipe`, `RecipeIngredient` (P1 models); `validate_recipe_structure` (Task 7); `app.db.session.SessionLocal`.
- Produces: `load_ingredients(session: Session) -> int` (count upserted); `load_recipes(session: Session) -> tuple[int, list[str]]` (loaded count, rejected names+reasons). CLI: `python -m app.seed load` prints `ingredients=N recipes=M/K rejected`.
- Loader is **idempotent** (upsert by `name`); re-running produces no duplicate rows and no error.
- Loader reads JSON from `app/seed/data/{ingredients,recipes}.json` (created in Task 9). Tests supply their own JSON via `monkeypatch` of `DATA_DIR` or by writing a temp file — see test.

- [ ] **Step 1: Write the failing test**

`backend/tests/seed/test_loader.py`:
```python
import json
from pathlib import Path

from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.seed import loader


def _write_data(tmp_path: Path, ingredients, recipes):
    # write data files directly into tmp_path; tests patch loader.DATA_DIR = tmp_path
    (tmp_path / "ingredients.json").write_text(json.dumps(ingredients, ensure_ascii=False), encoding="utf-8")
    (tmp_path / "recipes.json").write_text(json.dumps(recipes, ensure_ascii=False), encoding="utf-8")


def test_load_ingredients_inserts_and_is_idempotent(db_session, monkeypatch, tmp_path):
    _write_data(tmp_path, [
        {"name": "米粉", "category": "谷类", "min_age_months": 6, "allergen_group": None,
         "choking_hazard_level": "none", "nutrition": {}, "safety_notes": None},
    ], [])
    monkeypatch.setattr(loader, "DATA_DIR", tmp_path)

    assert loader.load_ingredients(db_session) == 1
    assert loader.load_ingredients(db_session) == 1   # idempotent
    assert db_session.query(Ingredient).count() == 1


def test_load_recipes_inserts_with_ingredients(db_session, monkeypatch, tmp_path):
    _write_data(tmp_path, [
        {"name": "米粉", "category": "谷类", "min_age_months": 6, "allergen_group": None,
         "choking_hazard_level": "none", "nutrition": {}, "safety_notes": None},
        {"name": "牛肉", "category": "肉类", "min_age_months": 6, "allergen_group": None,
         "choking_hazard_level": "none", "nutrition": {}, "safety_notes": None},
    ], [
        {"name": "牛肉米粉糊", "min_age": 6, "max_age": 9, "texture": "puree", "meal_type": "lunch",
         "steps": [], "portions_by_age": {}, "nutrition": {}, "prep_min": 5, "cook_min": 10,
         "source_note": None, "tags": [],
         "ingredients": [{"name": "米粉", "amount": "20", "unit": "g"},
                         {"name": "牛肉", "amount": "30", "unit": "g"}]},
    ])
    monkeypatch.setattr(loader, "DATA_DIR", tmp_path)

    loader.load_ingredients(db_session)
    loaded, rejected = loader.load_recipes(db_session)
    assert loaded == 1 and rejected == []
    rec = db_session.query(Recipe).one()
    assert rec.name == "牛肉米粉糊"
    assert db_session.query(RecipeIngredient).count() == 2


def test_load_recipes_rejects_violating(db_session, monkeypatch, tmp_path):
    _write_data(tmp_path, [
        {"name": "鲨鱼", "category": "鱼类", "min_age_months": 6, "allergen_group": None,
         "choking_hazard_level": "none", "nutrition": {}, "safety_notes": None},
    ], [
        {"name": "鲨鱼泥", "min_age": 6, "max_age": 9, "texture": "puree", "meal_type": "lunch",
         "steps": [], "portions_by_age": {}, "nutrition": {}, "prep_min": 0, "cook_min": 0,
         "source_note": None, "tags": [],
         "ingredients": [{"name": "鲨鱼", "amount": "30", "unit": "g"}]},
    ])
    monkeypatch.setattr(loader, "DATA_DIR", tmp_path)

    loader.load_ingredients(db_session)
    loaded, rejected = loader.load_recipes(db_session)
    assert loaded == 0
    assert len(rejected) == 1 and "鲨鱼泥" in rejected[0]
    assert db_session.query(Recipe).count() == 0


def test_load_recipes_missing_ingredient_rejected(db_session, monkeypatch, tmp_path):
    _write_data(tmp_path, [], [
        {"name": "幽灵食谱", "min_age": 6, "max_age": 9, "texture": "puree", "meal_type": "lunch",
         "steps": [], "portions_by_age": {}, "nutrition": {}, "prep_min": 0, "cook_min": 0,
         "source_note": None, "tags": [],
         "ingredients": [{"name": "不存在的食材", "amount": "10", "unit": "g"}]},
    ])
    monkeypatch.setattr(loader, "DATA_DIR", tmp_path)

    loader.load_ingredients(db_session)
    loaded, rejected = loader.load_recipes(db_session)
    assert loaded == 0
    assert len(rejected) == 1 and "幽灵食谱" in rejected[0]
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/seed/test_loader.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.seed'`.

- [ ] **Step 3: Create `loader.py`**

```python
import json
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.enums import ChokingHazardLevel, MealType, Texture
from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.rules.seed_validate import validate_recipe_structure

DATA_DIR = Path(__file__).parent / "data"

_RECIPE_FIELDS = (
    "min_age", "max_age", "texture", "meal_type", "steps",
    "portions_by_age", "nutrition", "prep_min", "cook_min",
    "source_note", "tags",
)


def load_ingredients(session: Session) -> int:
    items = json.loads((DATA_DIR / "ingredients.json").read_text(encoding="utf-8"))
    count = 0
    for it in items:
        existing = session.execute(
            select(Ingredient).where(Ingredient.name == it["name"])
        ).scalar_one_or_none()
        if existing is None:
            session.add(Ingredient(
                name=it["name"], category=it["category"], min_age_months=it["min_age_months"],
                allergen_group=it.get("allergen_group"), nutrition=it.get("nutrition") or {},
                safety_notes=it.get("safety_notes"),
                choking_hazard_level=ChokingHazardLevel(it.get("choking_hazard_level", "none")),
            ))
        else:
            existing.category = it["category"]
            existing.min_age_months = it["min_age_months"]
            existing.allergen_group = it.get("allergen_group")
            existing.nutrition = it.get("nutrition") or {}
            existing.safety_notes = it.get("safety_notes")
            existing.choking_hazard_level = ChokingHazardLevel(it.get("choking_hazard_level", "none"))
        count += 1
    session.flush()
    return count


def load_recipes(session: Session) -> tuple[int, list[str]]:
    items = json.loads((DATA_DIR / "recipes.json").read_text(encoding="utf-8"))
    ing_by_name = {i.name: i for i in session.execute(select(Ingredient)).scalars()}
    loaded = 0
    rejected: list[str] = []

    for it in items:
        refs = it["ingredients"]
        missing = [r["name"] for r in refs if r["name"] not in ing_by_name]
        if missing:
            rejected.append(f"{it['name']}: 缺食材 {missing}")
            continue
        ings = [ing_by_name[r["name"]] for r in refs]

        candidate = Recipe(
            name=it["name"], min_age=it["min_age"], max_age=it["max_age"],
            texture=Texture(it["texture"]), meal_type=MealType(it["meal_type"]),
            steps=it.get("steps") or [], portions_by_age=it.get("portions_by_age") or {},
            nutrition=it.get("nutrition") or {}, prep_min=it.get("prep_min", 0),
            cook_min=it.get("cook_min", 0), source_note=it.get("source_note"),
            tags=it.get("tags") or [],
        )
        blocks = [v for v in validate_recipe_structure(candidate, ings) if v.severity == "block"]
        if blocks:
            rejected.append(f"{it['name']}: {sorted({v.rule for v in blocks})}")
            continue

        existing = session.execute(
            select(Recipe).where(Recipe.name == it["name"])
        ).scalar_one_or_none()
        if existing is None:
            session.add(candidate)
            session.flush()
            rec = candidate
        else:
            for k in _RECIPE_FIELDS:
                setattr(existing, k, getattr(candidate, k))
            session.execute(delete(RecipeIngredient).where(RecipeIngredient.recipe_id == existing.id))
            rec = existing

        for r in refs:
            session.add(RecipeIngredient(
                recipe_id=rec.id, ingredient_id=ing_by_name[r["name"]].id,
                amount=r["amount"], unit=r["unit"],
            ))
        loaded += 1

    session.flush()
    return loaded, rejected
```

- [ ] **Step 4: Create `__main__.py`**

```python
import sys

from app.db.session import SessionLocal
from app.seed.loader import load_ingredients, load_recipes


def main() -> int:
    action = sys.argv[1] if len(sys.argv) > 1 else "load"
    if action not in {"load"}:
        print(f"unknown action: {action}; usage: python -m app.seed [load]")
        return 2

    session = SessionLocal()
    try:
        n_ing = load_ingredients(session)
        n_rec, rejected = load_recipes(session)
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()

    print(f"ingredients={n_ing} recipes={n_rec}/{n_rec + len(rejected)} loaded")
    for r in rejected:
        print(f"  rejected: {r}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

- [ ] **Step 5: Run test to verify it passes**

Run: `$PY -m pytest tests/seed/test_loader.py -v`
Expected: `4 passed`.

- [ ] **Step 6: Commit**

```bash
git add backend/app/seed backend/tests/seed
git commit -m "feat: add idempotent seed loader + CLI with rule validation"
```

---

## Task 9: Seed data + load + verify

> **Model note:** This task generates real baby-food data (filling recipe steps/nutrition/tags) — use a capable model (sonnet). Optionally WebSearch authoritative sources (中国营养学会《膳食指南》/WHO) for nutrition numbers; the structural fields below are fixed and must match exactly. All recipes below are pre-checked to pass `validate_recipe_structure`; the load must report 0 rejected.

**Files:**
- Create: `backend/app/seed/data/ingredients.json`
- Create: `backend/app/seed/data/recipes.json`
- Verify-only (no new test file): run the loader against the running Postgres, then a full-suite + safety scan.

**Ingredient roster** (write exactly these `name`/`category`/`min_age_months`/`allergen_group`/`choking_hazard_level`; fill `nutrition` with reasonable values, `safety_notes` optional):

| name | category | min_age_months | allergen_group | choking_hazard_level |
|---|---|---|---|---|
| 米粉 | 谷类 | 6 | null | none |
| 大米 | 谷类 | 6 | null | none |
| 小麦粉 | 谷类 | 6 | 小麦 | none |
| 西兰花 | 蔬菜 | 6 | null | none |
| 胡萝卜 | 蔬菜 | 6 | null | none |
| 南瓜 | 蔬菜 | 6 | null | none |
| 苹果 | 水果 | 6 | null | none |
| 梨 | 水果 | 6 | null | none |
| 牛肉 | 肉类 | 6 | null | none |
| 鸡肉 | 肉类 | 6 | null | none |
| 猪肉 | 肉类 | 6 | null | none |
| 蛋黄 | 蛋类 | 6 | 蛋 | none |
| 鳕鱼 | 鱼虾 | 6 | 鱼 | none |
| 三文鱼 | 鱼虾 | 6 | 鱼 | none |
| 豆腐 | 豆类 | 8 | 大豆 | none |
| 花生酱 | 坚果 | 6 | 花生 | needs_processing |
| 核桃粉 | 坚果 | 8 | 坚果 | needs_processing |
| 酸奶 | 奶类 | 8 | 牛奶 | none |
| 强化铁米粉 | 谷类 | 6 | null | none |
| 菠菜 | 蔬菜 | 6 | null | none |

**Recipe roster** (write exactly these `name`/`min_age`/`max_age`/`texture`/`meal_type`/ingredient refs; fill `steps`/`portions_by_age`/`nutrition`/`prep_min`/`cook_min`/`source_note`/`tags`):

| # | name | min_age | max_age | texture | meal_type | ingredients (name) |
|---|---|---|---|---|---|---|
| 1 | 米粉糊 | 6 | 9 | puree | breakfast | 米粉 |
| 2 | 苹果泥 | 6 | 9 | puree | snack | 苹果 |
| 3 | 西兰花牛肉泥 | 6 | 9 | puree | lunch | 西兰花, 牛肉 |
| 4 | 胡萝卜南瓜泥 | 6 | 9 | puree | dinner | 胡萝卜, 南瓜 |
| 5 | 蛋黄强化铁米粉 | 6 | 9 | puree | breakfast | 蛋黄, 强化铁米粉 |
| 6 | 梨泥 | 6 | 9 | puree | snack | 梨 |
| 7 | 鳕鱼胡萝卜泥 | 6 | 9 | puree | dinner | 鳕鱼, 胡萝卜 |
| 8 | 鸡肉西兰花糊 | 9 | 12 | mash | lunch | 鸡肉, 西兰花 |
| 9 | 三文鱼大米泥 | 9 | 12 | mash | dinner | 三文鱼, 大米 |
| 10 | 豆腐蔬菜粗颗粒 | 9 | 12 | coarse | lunch | 豆腐, 西兰花 |
| 11 | 花生酱米糊 | 6 | 9 | puree | breakfast | 花生酱, 米粉 |
| 12 | 核桃粉苹果泥 | 9 | 12 | mash | snack | 核桃粉, 苹果 |
| 13 | 鸡肉胡萝卜小块 | 12 | 18 | chunk | lunch | 鸡肉, 胡萝卜 |
| 14 | 猪肉面条 | 18 | 24 | chunk | dinner | 猪肉, 小麦粉 |
| 15 | 酸奶水果碗 | 12 | 24 | coarse | snack | 酸奶, 苹果 |

> Pre-check: each recipe's ingredients' `min_age_months` ≤ recipe `min_age`; needs_processing items (花生酱/核桃粉) only in puree/mash; no forbidden/caffeine/honey/salt/sugar. So all 15 must load with 0 rejected.

- [ ] **Step 1: Write `ingredients.json`** as a JSON array of objects with keys `name, category, min_age_months, allergen_group, choking_hazard_level, nutrition, safety_notes`, using the 20 rows above.

- [ ] **Step 2: Write `recipes.json`** as a JSON array of objects with keys `name, min_age, max_age, texture, meal_type, steps, portions_by_age, nutrition, prep_min, cook_min, source_note, tags, ingredients` (each ingredient `{name, amount, unit}`), using the 15 rows above. Fill `steps` with 3–5 short real cooking steps each; `nutrition` with a few keys (e.g. `iron_mg`, `protein_g`, `vit_c_mg`); `source_note` e.g. `"参考中国营养学会《中国居民膳食指南》婴儿卷"`.

- [ ] **Step 3: Ensure Postgres is up, then load**

```
unset ALL_PROXY all_proxy HTTPS_PROXY HTTP_PROXY NO_PROXY no_proxy
docker compose up -d db          # from repo root; wait until healthy
cd backend
$PY -m alembic upgrade head      # ensure schema present
$PY -m app.seed load
```
Expected: `ingredients=20 recipes=15/15 loaded` and **no `rejected:` lines**. If any rejected, fix the JSON (the roster above is pre-checked) and re-run — do not silence rejections.

- [ ] **Step 4: Run the full test suite**

Run: `$PY -m pytest -q`
Expected: all green (P1 suite + all P2 rules/seed tests).

- [ ] **Step 5: Commit**

```bash
git add backend/app/seed/data/ingredients.json backend/app/seed/data/recipes.json
git commit -m "feat: add seed ingredient + recipe data (20 ingredients, 15 recipes)"
```

---

## Definition of Done (P2)

- `app/rules/`: `context.py` (data classes), `redlines.py` (constants + 9 rule functions), `engine.py` (compose + filter), `seed_validate.py` — all unit-tested, pure (no session imports).
- Every red line has a parametrized test (honey/salt/sugar/caffeine/forbidden/choking/age/allergen/new-high-allergen).
- `app/seed/`: `loader.py` (idempotent upsert + rule validation), `__main__.py` CLI, `data/{ingredients,recipes}.json` (~20/~15).
- `python -m app.seed load` against Postgres → `ingredients=20 recipes=15/15 loaded`, 0 rejected.
- Full suite (P1 + P2) green.
- `filter_recipes` for any `BabyContext` returns only rule-allowed recipes; DB contains no structurally-violating recipe (enforced at load).

## What P2 explicitly does NOT include (later phases)

- Recommendation pipeline (scoring / LLM rerank / guardrail / cache) → **P3**
- Auth + baby profile/feedback endpoints (the runtime `BabyContext` is assembled from `baby_allergens`/`baby_tried_ingredients` there) → **P4**
- Frontend, compliance content → **P5 / P6**
