# P3a: Rule-Based Recommendation Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver an end-to-end, no-LLM daily recommendation pipeline: `baby_id` + date → assembled `BabyProfile` → P2 rule filter + new small-age high-allergen one-at-a-time rule → simple sort → per-meal top-1 → `daily_plans` cache.

**Architecture:** Modular library under `app/recommend/` (context / rules_observation / scoring / pipeline). Rules layer reuses P2's `filter_recipes` + `BabyContext`/`ResolvedRecipe`/`Violation` and adds one observation rule. Pure functions for rules/scoring; `pipeline.py` owns DB + caching. No HTTP/CLI.

**Tech Stack:** Python ≥3.11 (conda `py311`), SQLAlchemy 2.0, pytest. Reuses P1 models + P2 rules/seed loader.

## Global Constraints

- Python ≥3.11 via conda `py311` absolute interpreter `/opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python` (system `python3` is 3.9 — wrong). Run `$PY -m pytest ...` from `backend/`. No pip; deps installed.
- Reuse P1 models (`User`/`Baby`/`Ingredient`/`Recipe`/`RecipeIngredient`/`MealFeedback`/`DailyPlan` + `baby_allergens`/`baby_tried_ingredients`/`baby_preferences`) and enums (`MealType`); reuse P2 `app.rules.engine.filter_recipes`, `app.rules.context.{BabyContext,ResolvedRecipe,Violation}`, `app.rules.redlines.HIGH_ALLERGEN_GROUPS`, and `app.seed.loader.{load_ingredients,load_recipes}`. Do not redefine them.
- `app/recommend/rules_observation.py` + `scoring.py` are pure (no DB/session/HTTP imports). Only `context.py` and `pipeline.py` take a `Session`.
- Tests use the SQLite `db_session` fixture (P1 root conftest). Integration tests load P2 seed data into `db_session` via the loader.
- TDD per task: failing test → red → implement → green → commit. Conventional Commits. Commands run from `backend/`.

---

## File Structure

```
backend/app/recommend/
  __init__.py
  context.py            # BabyProfile dataclass + build_profile(session, baby_id, today) -> BabyProfile
  rules_observation.py  # OBSERVATION_AGE_CEILING=12 + one_new_allergen_rule(rr, profile) -> list[Violation]
  scoring.py            # sort_key(rr: ResolvedRecipe, profile) -> tuple
  pipeline.py           # recommend_today(session, baby_id, date) -> DailyPlan
backend/tests/recommend/
  __init__.py
  conftest.py           # make_profile builder, seed_data fixture (P2 loader into db_session), make_baby helper
  test_context.py
  test_rules_observation.py
  test_scoring.py
  test_pipeline.py
```

**Signature refinement vs spec §7:** `sort_key(rr: ResolvedRecipe, profile)` (not `(recipe, profile)`) so it can read each recipe's resolved ingredient names + tags for the liked/disliked match.

---

## Task 1: Foundation — BabyProfile dataclass + test fixtures

**Files:**
- Create: `backend/app/recommend/__init__.py` (empty)
- Create: `backend/app/recommend/context.py` (BabyProfile dataclass + `to_baby_context` ONLY — no `build_profile` yet)
- Create: `backend/tests/recommend/__init__.py` (empty)
- Create: `backend/tests/recommend/conftest.py`
- Test: `backend/tests/recommend/test_context.py` (dataclass + `to_baby_context` only)

**Interfaces:**
- Consumes: P2 `app.rules.context.BabyContext`.
- Produces: `BabyProfile` dataclass (fields below); `make_profile(...)` test builder; `seed_data` fixture; `make_baby(session, birth_date)` helper. Later tasks rely on `BabyProfile`'s exact field names.

- [ ] **Step 1: Write the failing test + fixtures**

`backend/tests/recommend/conftest.py`:
```python
import pytest

from app.models.account import Baby, User
from app.models.enums import ChokingHazardLevel
from app.models.food import Ingredient
from app.recommend.context import BabyProfile
from app.seed import loader


def make_profile(
    baby_id=1, age_months=8,
    confirmed_allergens=frozenset(), avoidance=frozenset(),
    tried_ingredient_ids=frozenset(), observing_ingredient_id=None,
    recent_recipe_ids=frozenset(), liked_targets=frozenset(), disliked_targets=frozenset(),
):
    return BabyProfile(
        baby_id=baby_id, age_months=age_months,
        confirmed_allergens=confirmed_allergens, avoidance=avoidance,
        tried_ingredient_ids=tried_ingredient_ids,
        observing_ingredient_id=observing_ingredient_id,
        recent_recipe_ids=recent_recipe_ids,
        liked_targets=liked_targets, disliked_targets=disliked_targets,
    )


def make_baby(db_session, birth_date, phone="13800000000"):
    user = User(phone=phone)
    db_session.add(user)
    db_session.flush()
    baby = Baby(user_id=user.id, name="宝", birth_date=birth_date)
    db_session.add(baby)
    db_session.flush()
    return baby


@pytest.fixture
def profile():
    return make_profile


@pytest.fixture
def seed_data(db_session):
    """Load P2 seed ingredients+recipes into the SQLite test session."""
    loader.load_ingredients(db_session)
    loader.load_recipes(db_session)
    return db_session
```

`backend/tests/recommend/test_context.py` (dataclass behavior only — `build_profile` is Task 2):
```python
from app.rules.context import BabyContext

from app.recommend.context import BabyProfile


def test_baby_profile_to_baby_context(profile):
    p = profile(
        age_months=8,
        confirmed_allergens=frozenset({"蛋"}),
        avoidance=frozenset({"鱼"}),
        tried_ingredient_ids=frozenset({1, 2}),
    )
    ctx = p.to_baby_context()
    assert isinstance(ctx, BabyContext)
    assert ctx.age_months == 8
    assert ctx.confirmed_allergens == frozenset({"蛋"})
    assert ctx.avoidance == frozenset({"鱼"})
    assert ctx.tried_ingredient_ids == frozenset({1, 2})


def test_baby_profile_defaults(profile):
    p = profile()
    assert p.observing_ingredient_id is None
    assert p.recent_recipe_ids == frozenset()
    assert p.liked_targets == frozenset()
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/recommend/test_context.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.recommend'`.

- [ ] **Step 3: Create the modules**

`backend/app/recommend/__init__.py` (empty).

`backend/app/recommend/context.py` (dataclass only — `build_profile` added in Task 2):
```python
from dataclasses import dataclass

from app.rules.context import BabyContext


@dataclass(frozen=True)
class BabyProfile:
    baby_id: int
    age_months: int
    confirmed_allergens: frozenset[str]
    avoidance: frozenset[str]
    tried_ingredient_ids: frozenset[int]
    observing_ingredient_id: int | None
    recent_recipe_ids: frozenset[int]
    liked_targets: frozenset[str]
    disliked_targets: frozenset[str]

    def to_baby_context(self) -> BabyContext:
        return BabyContext(
            age_months=self.age_months,
            confirmed_allergens=self.confirmed_allergens,
            avoidance=self.avoidance,
            tried_ingredient_ids=self.tried_ingredient_ids,
        )
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/recommend/test_context.py -v`
Expected: `2 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/recommend backend/tests/recommend
git commit -m "feat: add BabyProfile dataclass + recommend test fixtures"
```

---

## Task 2: Context assembly — build_profile

**Files:**
- Modify: `backend/app/recommend/context.py` (add `build_profile`)
- Test: `backend/tests/recommend/test_context.py` (append `build_profile` tests)

**Interfaces:**
- Consumes: P1 models (`Baby`/`BabyAllergen`/`BabyTriedIngredient`/`MealFeedback`/`BabyPreference`/`Recipe`); `app.domain.age.age_months`; `BabyProfile` (Task 1).
- Produces: `build_profile(session: Session, baby_id: int, today: date) -> BabyProfile`. Reads: `babies.birth_date` → age; `baby_allergens` → confirmed/avoidance; `baby_tried_ingredients` → tried ids + observing ingredient; `meal_feedback` (last 7 days) → recent recipe ids; `baby_preferences` → liked/disliked targets.
- **observing_ingredient_id rule:** among `baby_tried_ingredients` rows with `status="observing_3d"`, pick the one with `(today - first_tried_date).days < 3` (most recent first_tried_date if multiple); else `None`.

- [ ] **Step 1: Write the failing tests (append to `test_context.py`)**

```python
from datetime import date

from app.models.account import User, Baby
from app.models.profile import (
    BabyAllergen, BabyPreference, BabyTriedIngredient,
)
from app.models.enums import AllergenType, PreferenceSentiment, TriedStatus
from app.models.plan import MealFeedback

from app.recommend.context import build_profile


def _seed_recipe_for_feedback(db_session):
    """Return a recipe id that meal_feedback can reference (FK)."""
    from app.models.food import Ingredient, Recipe
    ing = Ingredient(name="米粉", category="谷类", min_age_months=6)
    db_session.add(ing)
    db_session.flush()
    rec = Recipe(name="米粉糊", min_age=6, max_age=9, texture="puree", meal_type="breakfast")
    db_session.add(rec)
    db_session.flush()
    return rec.id


def test_build_profile_assembles_basic_fields(db_session):
    from tests.recommend.conftest import make_baby
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))   # 8m on 2026-07-05
    db_session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group="蛋",
                                type=AllergenType.confirmed))
    db_session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group="鱼",
                                type=AllergenType.avoidance))
    db_session.flush()

    p = build_profile(db_session, baby.id, today=date(2026, 7, 5))
    assert p.baby_id == baby.id
    assert p.age_months == 8
    assert p.confirmed_allergens == frozenset({"蛋"})
    assert p.avoidance == frozenset({"鱼"})


def test_build_profile_recent_meals_last_7_days(db_session):
    from tests.recommend.conftest import make_baby
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    rid = _seed_recipe_for_feedback(db_session)
    # 3 days ago -> within 7-day window
    db_session.add(MealFeedback(baby_id=baby.id, recipe_id=rid, date=date(2026, 7, 2),
                                status="ate"))
    # 10 days ago -> outside window
    db_session.add(MealFeedback(baby_id=baby.id, recipe_id=rid, date=date(2026, 6, 25),
                                status="ate"))
    db_session.flush()

    p = build_profile(db_session, baby.id, today=date(2026, 7, 5))
    assert p.recent_recipe_ids == frozenset({rid})


def test_build_profile_preferences(db_session):
    from tests.recommend.conftest import make_baby
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(BabyPreference(baby_id=baby.id, target="牛肉", target_type="ingredient",
                                  sentiment=PreferenceSentiment.like))
    db_session.add(BabyPreference(baby_id=baby.id, target="胡萝卜", target_type="ingredient",
                                  sentiment=PreferenceSentiment.dislike))
    db_session.flush()

    p = build_profile(db_session, baby.id, today=date(2026, 7, 5))
    assert p.liked_targets == frozenset({"牛肉"})
    assert p.disliked_targets == frozenset({"胡萝卜"})


def test_build_profile_observing_when_within_3_days(db_session):
    from tests.recommend.conftest import make_baby
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    from app.models.food import Ingredient
    ing = Ingredient(name="蛋黄", category="蛋类", min_age_months=6, allergen_group="蛋")
    db_session.add(ing)
    db_session.flush()
    db_session.add(BabyTriedIngredient(baby_id=baby.id, ingredient_id=ing.id,
                                       first_tried_date=date(2026, 7, 4),
                                       status=TriedStatus.observing_3d))   # 1 day ago
    db_session.flush()

    p = build_profile(db_session, baby.id, today=date(2026, 7, 5))
    assert p.observing_ingredient_id == ing.id
    assert ing.id in p.tried_ingredient_ids


def test_build_profile_observing_none_when_expired(db_session):
    from tests.recommend.conftest import make_baby
    from app.models.food import Ingredient
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    ing = Ingredient(name="蛋黄", category="蛋类", min_age_months=6, allergen_group="蛋")
    db_session.add(ing)
    db_session.flush()
    db_session.add(BabyTriedIngredient(baby_id=baby.id, ingredient_id=ing.id,
                                       first_tried_date=date(2026, 6, 20),
                                       status=TriedStatus.observing_3d))   # 15 days ago -> expired
    db_session.flush()

    p = build_profile(db_session, baby.id, today=date(2026, 7, 5))
    assert p.observing_ingredient_id is None
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `$PY -m pytest tests/recommend/test_context.py -v`
Expected: FAIL — `ImportError: cannot import name 'build_profile'`.

- [ ] **Step 3: Implement `build_profile` in `context.py`**

Append to `backend/app/recommend/context.py`:
```python
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domain.age import age_months as _age_months
from app.models.account import Baby
from app.models.enums import AllergenType, PreferenceSentiment, TriedStatus
from app.models.plan import MealFeedback
from app.models.profile import BabyAllergen, BabyPreference, BabyTriedIngredient


def build_profile(session: Session, baby_id: int, today: date) -> BabyProfile:
    baby = session.get(Baby, baby_id)
    if baby is None:
        raise ValueError(f"baby {baby_id} not found")

    age = _age_months(baby.birth_date, today=today)

    allergens = list(session.execute(
        select(BabyAllergen).where(BabyAllergen.baby_id == baby_id)
    ).scalars())
    confirmed = frozenset(a.ingredient_or_group for a in allergens if a.type == AllergenType.confirmed)
    avoidance = frozenset(a.ingredient_or_group for a in allergens if a.type == AllergenType.avoidance)

    tried_rows = list(session.execute(
        select(BabyTriedIngredient).where(BabyTriedIngredient.baby_id == baby_id)
    ).scalars())
    tried_ids = frozenset(t.ingredient_id for t in tried_rows)

    # observing: status=observing_3d AND within 3-day window; most recent if several
    observing_id = None
    observing_candidates = [
        t for t in tried_rows
        if t.status == TriedStatus.observing_3d and (today - t.first_tried_date).days < 3
    ]
    if observing_candidates:
        observing_id = max(observing_candidates, key=lambda t: t.first_tried_date).ingredient_id

    seven_days_ago = today - timedelta(days=7)
    recent = frozenset(
        f.recipe_id for f in session.execute(
            select(MealFeedback).where(
                MealFeedback.baby_id == baby_id,
                MealFeedback.date >= seven_days_ago,
                MealFeedback.date <= today,
            )
        ).scalars()
    )

    prefs = list(session.execute(
        select(BabyPreference).where(BabyPreference.baby_id == baby_id)
    ).scalars())
    liked = frozenset(p.target for p in prefs if p.sentiment == PreferenceSentiment.like)
    disliked = frozenset(p.target for p in prefs if p.sentiment == PreferenceSentiment.dislike)

    return BabyProfile(
        baby_id=baby_id,
        age_months=age,
        confirmed_allergens=confirmed,
        avoidance=avoidance,
        tried_ingredient_ids=tried_ids,
        observing_ingredient_id=observing_id,
        recent_recipe_ids=recent,
        liked_targets=liked,
        disliked_targets=disliked,
    )
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `$PY -m pytest tests/recommend/test_context.py -v`
Expected: `7 passed` (2 dataclass + 5 build_profile).

- [ ] **Step 5: Commit**

```bash
git add backend/app/recommend/context.py backend/tests/recommend/test_context.py
git commit -m "feat: add build_profile context assembly from DB"
```

---

## Task 3: Observation rule — one_new_allergen_rule

**Files:**
- Create: `backend/app/recommend/rules_observation.py`
- Test: `backend/tests/recommend/test_rules_observation.py`

**Interfaces:**
- Consumes: P2 `app.rules.context.{ResolvedRecipe,Violation}` + `app.rules.redlines.HIGH_ALLERGEN_GROUPS`; Task 1 `BabyProfile`.
- Produces: `OBSERVATION_AGE_CEILING = 12`; `one_new_allergen_rule(rr: ResolvedRecipe, profile: BabyProfile) -> list[Violation]`. Pure.

- [ ] **Step 1: Write the failing test**

`backend/tests/recommend/test_rules_observation.py`:
```python
from app.models.enums import ChokingHazardLevel
from app.rules.context import ResolvedRecipe
from app.recommend.rules_observation import OBSERVATION_AGE_CEILING, one_new_allergen_rule


def _rr(ingredient, recipe=None):
    from tests.rules.conftest import make_recipe
    return ResolvedRecipe(recipe=recipe or make_recipe(min_age=6, max_age=9), ingredients=[ingredient])


def test_no_block_for_older_baby(profile, ingredient):
    # > 12m -> not enforced even with active observation
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    fish = ingredient(name="鳕鱼", allergen_group="鱼", _id=8)
    p = profile(age_months=13, observing_ingredient_id=7, tried_ingredient_ids=frozenset())
    assert one_new_allergen_rule(_rr(fish), p) == []


def test_no_block_when_no_active_observation(profile, ingredient):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    p = profile(age_months=8, observing_ingredient_id=None, tried_ingredient_ids=frozenset())
    assert one_new_allergen_rule(_rr(egg), p) == []


def test_blocks_second_new_allergen_during_observation(profile, ingredient):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)         # observing this
    fish = ingredient(name="鳕鱼", allergen_group="鱼", _id=8)        # another new high-allergen
    p = profile(age_months=8, observing_ingredient_id=7, tried_ingredient_ids=frozenset())
    v = one_new_allergen_rule(_rr(fish), p)
    assert len(v) == 1 and v[0].severity == "block"
    assert v[0].rule == "second_new_allergen_during_observation"


def test_allows_observing_ingredient_itself(profile, ingredient):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    p = profile(age_months=8, observing_ingredient_id=7, tried_ingredient_ids=frozenset())
    assert one_new_allergen_rule(_rr(egg), p) == []


def test_allows_already_tried_allergen(profile, ingredient):
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)         # observing
    fish = ingredient(name="鳕鱼", allergen_group="鱼", _id=8)        # already tried
    p = profile(age_months=8, observing_ingredient_id=7, tried_ingredient_ids=frozenset({8}))
    assert one_new_allergen_rule(_rr(fish), p) == []


def test_non_high_allergen_new_ingredient_allowed(profile, ingredient):
    rice = ingredient(name="米粉", allergen_group=None, _id=1)
    p = profile(age_months=8, observing_ingredient_id=7, tried_ingredient_ids=frozenset())
    assert one_new_allergen_rule(_rr(rice), p) == []


def test_ceiling_constant():
    assert OBSERVATION_AGE_CEILING == 12
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/recommend/test_rules_observation.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.recommend.rules_observation'`.

- [ ] **Step 3: Create `rules_observation.py`**

```python
from app.rules.context import ResolvedRecipe, Violation
from app.rules.redlines import HIGH_ALLERGEN_GROUPS

OBSERVATION_AGE_CEILING = 12


def one_new_allergen_rule(rr: ResolvedRecipe, profile) -> list[Violation]:
    if profile.age_months > OBSERVATION_AGE_CEILING:
        return []
    if profile.observing_ingredient_id is None:
        return []
    x = profile.observing_ingredient_id
    for ing in rr.ingredients:
        is_high_allergen = ing.allergen_group in HIGH_ALLERGEN_GROUPS
        is_new = ing.id not in profile.tried_ingredient_ids
        is_other = ing.id != x
        if is_high_allergen and is_new and is_other:
            return [Violation(
                rule="second_new_allergen_during_observation",
                severity="block",
                reason=f"{ing.name}是新高致敏食材,小月龄观察期内一次只能引入一种",
            )]
    return []
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/recommend/test_rules_observation.py -v`
Expected: `7 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/recommend/rules_observation.py backend/tests/recommend/test_rules_observation.py
git commit -m "feat: add small-age high-allergen one-at-a-time observation rule"
```

---

## Task 4: Simple scoring — sort_key

**Files:**
- Create: `backend/app/recommend/scoring.py`
- Test: `backend/tests/recommend/test_scoring.py`

**Interfaces:**
- Consumes: P2 `ResolvedRecipe`; Task 1 `BabyProfile`.
- Produces: `sort_key(rr: ResolvedRecipe, profile: BabyProfile) -> tuple`. Ascending sort → smallest is best: `(disliked_hit, in_recent, not liked_hit)`, each 0/1. Pure.

- [ ] **Step 1: Write the failing test**

`backend/tests/recommend/test_scoring.py`:
```python
from app.rules.context import ResolvedRecipe
from app.recommend.scoring import sort_key
from tests.rules.conftest import make_recipe


def _rr(name, ingredient_names, recipe_id=None, tags=None):
    from tests.rules.conftest import make_ingredient
    ings = [make_ingredient(name=n) for n in ingredient_names]
    rec = make_recipe(name=name)
    if recipe_id is not None:
        rec.id = recipe_id
    if tags is not None:
        rec.tags = list(tags)
    return ResolvedRecipe(recipe=rec, ingredients=ings)


def test_liked_ranks_above_neutral(profile):
    liked = profile(liked_targets=frozenset({"牛肉"}))
    a = _rr("牛肉糊", ["牛肉"], recipe_id=1)
    b = _rr("米糊", ["米粉"], recipe_id=2)
    items = sorted([a, b], key=lambda rr: sort_key(rr, liked))
    assert items[0].recipe.name == "牛肉糊"


def test_disliked_ranks_below(profile):
    p = profile(disliked_targets=frozenset({"胡萝卜"}))
    a = _rr("胡萝卜泥", ["胡萝卜"], recipe_id=1)
    b = _rr("米糊", ["米粉"], recipe_id=2)
    items = sorted([a, b], key=lambda rr: sort_key(rr, p))
    assert items[0].recipe.name == "米糊"


def test_recent_recipe_ranks_below(profile):
    p = profile(recent_recipe_ids=frozenset({1}))
    a = _rr("近期吃过", ["米粉"], recipe_id=1)
    b = _rr("没吃过", ["米粉"], recipe_id=2)
    items = sorted([a, b], key=lambda rr: sort_key(rr, p))
    assert items[0].recipe.name == "没吃过"


def test_tags_count_as_targets(profile):
    p = profile(liked_targets=frozenset({"补铁"}))
    a = _rr("补铁牛肉", ["牛肉"], recipe_id=1, tags=["补铁"])
    b = _rr("米糊", ["米粉"], recipe_id=2)
    items = sorted([a, b], key=lambda rr: sort_key(rr, p))
    assert items[0].recipe.name == "补铁牛肉"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/recommend/test_scoring.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.recommend.scoring'`.

- [ ] **Step 3: Create `scoring.py`**

```python
from app.recommend.context import BabyProfile
from app.rules.context import ResolvedRecipe


def _targets(rr: ResolvedRecipe) -> set[str]:
    names = {ing.name for ing in rr.ingredients}
    return names | set(rr.recipe.tags or [])


def sort_key(rr: ResolvedRecipe, profile: BabyProfile) -> tuple:
    targets = _targets(rr)
    disliked_hit = 1 if targets & profile.disliked_targets else 0
    in_recent = 1 if rr.recipe.id in profile.recent_recipe_ids else 0
    liked_hit = 1 if targets & profile.liked_targets else 0
    return (disliked_hit, in_recent, not liked_hit)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/recommend/test_scoring.py -v`
Expected: `4 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/recommend/scoring.py backend/tests/recommend/test_scoring.py
git commit -m "feat: add simple recency+preference sort key"
```

---

## Task 5: Pipeline — recommend_today + caching

**Files:**
- Create: `backend/app/recommend/pipeline.py`
- Test: `backend/tests/recommend/test_pipeline.py` (integration)

**Interfaces:**
- Consumes: P1 `DailyPlan`/`Recipe`/`RecipeIngredient`/`Ingredient`/`MealType`; P2 `filter_recipes`/`ResolvedRecipe`; Tasks 1-4 (`build_profile`/`one_new_allergen_rule`/`sort_key`).
- Produces: `recommend_today(session: Session, baby_id: int, date: date) -> DailyPlan`. Cache hit on `daily_plans(baby_id,date)` returns existing; else per meal_type: load recipes + resolved ingredients → `filter_recipes` → drop `one_new_allergen_rule` blocks → `sort_key` → top-1 → store.

- [ ] **Step 1: Write the failing test (integration with seed data)**

`backend/tests/recommend/test_pipeline.py`:
```python
from datetime import date

from app.models.plan import DailyPlan
from app.recommend.pipeline import recommend_today
from tests.recommend.conftest import make_baby


def test_recommend_today_returns_plan_with_meals(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))   # 8m
    plan = recommend_today(db_session, baby.id, date(2026, 7, 5))
    assert isinstance(plan, DailyPlan)
    meals = plan.meals
    # 4 meal keys present; each is None or {"recipe_id": int}
    assert set(meals.keys()) == {"breakfast", "lunch", "dinner", "snack"}
    for v in meals.values():
        assert v is None or isinstance(v, dict) and isinstance(v.get("recipe_id"), int)


def test_recommend_today_caches_on_second_call(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    p1 = recommend_today(db_session, baby.id, date(2026, 7, 5))
    p2 = recommend_today(db_session, baby.id, date(2026, 7, 5))
    assert p1.id == p2.id                       # same row (cache hit)
    assert db_session.query(DailyPlan).filter_by(baby_id=baby.id).count() == 1


def test_recommend_respects_confirmed_allergen(seed_data, db_session):
    from app.models.enums import AllergenType
    from app.models.profile import BabyAllergen
    from app.models.food import Recipe, RecipeIngredient, Ingredient
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group="蛋",
                                type=AllergenType.confirmed))
    db_session.flush()
    plan = recommend_today(db_session, baby.id, date(2026, 7, 5))
    # no chosen recipe may contain an ingredient whose allergen_group is 蛋
    chosen_ids = [v["recipe_id"] for v in plan.meals.values() if v]
    for rid in chosen_ids:
        ris = db_session.query(RecipeIngredient).filter_by(recipe_id=rid).all()
        ings = db_session.query(Ingredient).filter(Ingredient.id.in_([ri.ingredient_id for ri in ris])).all()
        assert all(i.allergen_group != "蛋" for i in ings)


def test_recommend_no_second_new_allergen_during_observation(seed_data, db_session):
    from app.models.enums import TriedStatus
    from app.models.food import Ingredient
    from app.models.profile import BabyTriedIngredient
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))   # 8m, small-age
    # find a seed high-allergen ingredient to mark as observing
    observing = db_session.query(Ingredient).filter_by(allergen_group="蛋").first()
    assert observing is not None
    db_session.add(BabyTriedIngredient(baby_id=baby.id, ingredient_id=observing.id,
                                       first_tried_date=date(2026, 7, 4),
                                       status=TriedStatus.observing_3d))
    db_session.flush()
    plan = recommend_today(db_session, baby.id, date(2026, 7, 5))
    # every chosen recipe's new (untried) high-allergens must be only `observing`
    from app.rules.redlines import HIGH_ALLERGEN_GROUPS
    from app.models.food import Recipe, RecipeIngredient
    tried = {observing.id}
    chosen_ids = [v["recipe_id"] for v in plan.meals.values() if v]
    for rid in chosen_ids:
        rec = db_session.get(Recipe, rid)
        ris = db_session.query(RecipeIngredient).filter_by(recipe_id=rid).all()
        ings = db_session.query(Ingredient).filter(Ingredient.id.in_([ri.ingredient_id for ri in ris])).all()
        for i in ings:
            if i.allergen_group in HIGH_ALLERGEN_GROUPS and i.id not in tried:
                assert i.id == observing.id, f"second new allergen {i.name} leaked"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/recommend/test_pipeline.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.recommend.pipeline'`.

- [ ] **Step 3: Create `pipeline.py`**

```python
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.enums import MealType
from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.models.plan import DailyPlan
from app.recommend.context import build_profile
from app.recommend.rules_observation import one_new_allergen_rule
from app.recommend.scoring import sort_key
from app.rules.context import ResolvedRecipe
from app.rules.engine import filter_recipes

_MEAL_ORDER = (
    MealType.breakfast, MealType.lunch, MealType.dinner, MealType.snack,
)


def _recipes_of_meal(session: Session, meal_type: MealType) -> list[tuple[Recipe, list[Ingredient]]]:
    recipes = list(session.execute(
        select(Recipe).where(Recipe.meal_type == meal_type)
    ).scalars())
    out: list[tuple[Recipe, list[Ingredient]]] = []
    for r in recipes:
        ingredient_ids = [ri.ingredient_id for ri in session.execute(
            select(RecipeIngredient).where(RecipeIngredient.recipe_id == r.id)
        ).scalars()]
        ings = list(session.execute(
            select(Ingredient).where(Ingredient.id.in_(ingredient_ids))
        ).scalars()) if ingredient_ids else []
        out.append((r, ings))
    return out


def recommend_today(session: Session, baby_id: int, today: date) -> DailyPlan:
    existing = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if existing is not None:
        return existing

    profile = build_profile(session, baby_id, today)
    ctx = profile.to_baby_context()

    meals: dict[str, dict | None] = {}
    for meal_type in _MEAL_ORDER:
        candidates = _recipes_of_meal(session, meal_type)
        rrs = [ResolvedRecipe(r, ings) for (r, ings) in candidates]
        allowed = filter_recipes(rrs, ctx)
        allowed = [rr for rr in allowed if not one_new_allergen_rule(rr, profile)]
        allowed.sort(key=lambda rr: sort_key(rr, profile))
        meals[meal_type.value] = {"recipe_id": allowed[0].recipe.id} if allowed else None

    plan = DailyPlan(baby_id=baby_id, date=today, meals=meals, llm_explanation=None)
    session.add(plan)
    session.flush()
    return plan
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/recommend/test_pipeline.py -v`
Expected: `4 passed`.

- [ ] **Step 5: Run the full suite**

Run: `$PY -m pytest -q`
Expected: all green (P1 + P2 + P3a).

- [ ] **Step 6: Commit**

```bash
git add backend/app/recommend/pipeline.py backend/tests/recommend/test_pipeline.py
git commit -m "feat: add recommend_today pipeline with rule filter + caching"
```

---

## Definition of Done (P3a)

- `app/recommend/{context,rules_observation,scoring,pipeline}.py` all implemented + tested.
- `recommend_today(session, baby_id, date)` produces a valid `DailyPlan` against the seed library + a synthetic baby (every chosen recipe passes P2 rules + the observation rule).
- Cache hit is idempotent (same baby+date returns the same row, no duplicate insert).
- Full suite (P1 + P2 + P3a) green.
- Merged to `main` via the P1/P2 SDD flow.

## What P3a explicitly does NOT include (later phases)

- LLM rerank / explanation / guardrail / agentic RAG + memory → **P3b**
- swap ("换一个") + by-ingredients ("按食材") flows → **P3b**
- HTTP endpoints + auth → **P4**
- Frontend / compliance → **P5 / P6**
