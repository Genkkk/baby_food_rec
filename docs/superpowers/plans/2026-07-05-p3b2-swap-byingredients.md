# P3b-2: swap + by-ingredients agentic Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two LLM recommend actions that, like `recommend_today_ai`, write a meal into today's `daily_plans`: `recommend_swap_ai` (re-pick a meal excluding the current) and `recommend_by_ingredients_ai` (pick the best ingredient-matched, minimize-shopping recipe for a meal).

**Architecture:** Unified with P3b-1 — both new actions are per-meal pick-one + write `daily_plans.meals[meal]`, reusing `parse_response` + meal-keyed `guardrail` + a shared retry-once helper. They differ only in candidate-pool construction. Two DRY refactors: extract `_baby_entry`/`_candidate_entry` (from `build_prompt`) and `_call_with_retry` (from `recommend_today_ai`) so the new code reuses them; existing tests guard both.

**Tech Stack:** Python ≥3.11 (conda `py311`), SQLAlchemy 2.0, pytest. Reuses P1/P2/P3a/P3b-1.

## Global Constraints

- **CORE subsystem → every implementer AND reviewer subagent runs on `opus`** (user directive).
- Python ≥3.11 via conda `py311` absolute interpreter `/opt/homebrew/Caskroom/miniconda/base envs/py311/bin/python`. Run `$PY -m pytest ...` from `backend/`. No new deps.
- Reuse P3b-1 (`LLMService`/`LLMError`/`build_prompt`/`parse_response`/`guardrail`/`recommend_today_ai`), P3a (`build_profile`/`sort_key`/`one_new_allergen_rule`/`_recipes_of_meal`/`_MEAL_ORDER`), P2 (`filter_recipes`/`ResolvedRecipe`/`HIGH_ALLERGEN_GROUPS`), P1 (`DailyPlan`/`MealType`). Do not redefine.
- Safety first: every candidate pool is built via `filter_recipes` + `one_new_allergen_rule` BEFORE any ingredient matching or LLM pick. Ingredient matching never bypasses rules.
- LLM injectable; tests use `MockLLMService` + `seed_data` (no network).
- TDD per task; Conventional Commits; commands run from `backend/`.

---

## File Structure

```
backend/app/recommend/
  ai_prompt.py      # MODIFY: extract _baby_entry/_candidate_entry; add build_swap_prompt + build_by_ingredients_prompt
  ai_pipeline.py    # MODIFY: extract _call_with_retry; add recommend_swap_ai + recommend_by_ingredients_ai
backend/tests/recommend/
  test_ai_prompt.py     # MODIFY: add swap/by-ingredients prompt tests
  test_ai_pipeline.py   # MODIFY: add swap/by-ingredients integration tests
```

No new files. `MAX_MISSING = 3` constant for by-ingredients soft cap lives in `ai_pipeline.py`.

---

## Task 1: Shared prompt helpers + swap/by-ingredients prompts

**Files:**
- Modify: `backend/app/recommend/ai_prompt.py` (extract `_baby_entry`/`_candidate_entry`; refactor `build_prompt` to use them; add `build_swap_prompt` + `build_by_ingredients_prompt`)
- Test: `backend/tests/recommend/test_ai_prompt.py` (existing tests must still pass after refactor; add new prompt tests)

**Interfaces:**
- Consumes: P3a `BabyProfile`; P2 `ResolvedRecipe`/`HIGH_ALLERGEN_GROUPS`.
- Produces: `_baby_entry(profile) -> dict`; `_candidate_entry(rr, profile, user_ingredients=None) -> dict` (adds `missing` list when `user_ingredients` set provided); `build_swap_prompt(profile, meal, candidates) -> list[dict]`; `build_by_ingredients_prompt(profile, meal, candidates, user_ingredients) -> list[dict]`. All return `[system, user]` messages; output contract `{"choices": {meal: {"recipe_id": int, "reason": str}}, "summary": str}`.

- [ ] **Step 1: Write the failing tests (append to `test_ai_prompt.py`)**

```python
def test_build_swap_prompt_offers_candidate_and_meal():
    from tests.rules.conftest import make_ingredient, make_recipe
    from app.rules.context import ResolvedRecipe
    from tests.recommend.conftest import make_profile
    from app.recommend.ai_prompt import build_swap_prompt
    rr = ResolvedRecipe(make_recipe(name="鸡肉糊", _id=7), [make_ingredient(name="鸡肉")])
    msgs = build_swap_prompt(make_profile(age_months=8), "lunch", [rr])
    assert msgs[0]["role"] == "system"
    assert "lunch" in msgs[1]["content"]
    assert "鸡肉糊" in msgs[1]["content"]


def test_build_by_ingredients_prompt_includes_missing():
    from tests.rules.conftest import make_ingredient, make_recipe
    from app.rules.context import ResolvedRecipe
    from tests.recommend.conftest import make_profile
    from app.recommend.ai_prompt import build_by_ingredients_prompt
    rr = ResolvedRecipe(
        make_recipe(name="牛肉西兰花泥", _id=5),
        [make_ingredient(name="牛肉"), make_ingredient(name="西兰花")],
    )
    msgs = build_by_ingredients_prompt(make_profile(age_months=8), "lunch", [rr], {"牛肉"})
    user = msgs[1]["content"]
    assert "牛肉西兰花泥" in user
    assert "西兰花" in user and "missing" in user   # 西兰花 is missing
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `$PY -m pytest tests/recommend/test_ai_prompt.py -v`
Expected: FAIL — `ImportError: cannot import name 'build_swap_prompt'`.

- [ ] **Step 3: Refactor + add prompts in `ai_prompt.py`**

Open `backend/app/recommend/ai_prompt.py`. First, extract the baby-picture and candidate-entry construction into helpers (refactor `build_prompt` to use them — its existing tests must still pass). Add these module-level helpers and two new system strings + prompt functions:

```python
def _baby_entry(profile: BabyProfile) -> dict:
    return {
        "月龄": profile.age_months,
        "过敏忌口": sorted(profile.confirmed_allergens | profile.avoidance),
        "已尝试食材id": sorted(profile.tried_ingredient_ids),
        "观察中高致敏食材id": profile.observing_ingredient_id,
        "近7天吃过或拒绝的食谱id": sorted(profile.recent_recipe_ids),
        "喜好": sorted(profile.liked_targets),
        "厌恶": sorted(profile.disliked_targets),
    }


def _candidate_entry(rr: ResolvedRecipe, profile: BabyProfile, user_ingredients=None) -> dict:
    entry = {
        "recipe_id": rr.recipe.id,
        "name": rr.recipe.name,
        "tags": list(rr.recipe.tags or []),
        "ingredients": [i.name for i in rr.ingredients],
        "含新高致敏": any(
            i.allergen_group in HIGH_ALLERGEN_GROUPS and i.id not in profile.tried_ingredient_ids
            for i in rr.ingredients
        ),
    }
    if user_ingredients is not None:
        entry["missing"] = [i.name for i in rr.ingredients if i.name not in user_ingredients]
    return entry
```

Then refactor the existing `build_prompt` body to call `_baby_entry(profile)` and `[_candidate_entry(rr, profile) for rr in rrs]` (behavior identical; existing tests guard this). Keep `_SYSTEM` and `parse_response` unchanged.

Append the two new prompts:

```python
_SWAP_SYSTEM = (
    "你是资深婴幼儿辅食营养师。已排除宝宝刚被换掉的那道,请从候选池里为指定餐次重新选一道,"
    "考虑宝宝偏好与近期不重复。严格输出 JSON:"
    '{"choices":{"<meal>":{"recipe_id":int,"reason":"≤30字"}},"summary":"一句话"}。'
)

_BY_INGREDIENTS_SYSTEM = (
    "你是资深婴幼儿辅食营养师。用户手头有一些食材,请从候选池里为指定餐次选一道,"
    "优先'需补买的食材尽量少 + 适合宝宝';候选条目里的 missing 是该食谱还缺的食材。严格输出 JSON:"
    '{"choices":{"<meal>":{"recipe_id":int,"reason":"≤30字"}},"summary":"一句话"}。'
)


def build_swap_prompt(profile: BabyProfile, meal: str, candidates: list) -> list[dict]:
    user = json.dumps(
        {"宝宝": _baby_entry(profile), "餐次": meal,
         "候选池": [_candidate_entry(rr, profile) for rr in candidates]},
        ensure_ascii=False,
    )
    return [{"role": "system", "content": _SWAP_SYSTEM}, {"role": "user", "content": user}]


def build_by_ingredients_prompt(profile: BabyProfile, meal: str, candidates: list,
                                user_ingredients: set) -> list[dict]:
    user = json.dumps(
        {"宝宝": _baby_entry(profile), "餐次": meal, "用户拥有的食材": sorted(user_ingredients),
         "候选池": [_candidate_entry(rr, profile, user_ingredients) for rr in candidates]},
        ensure_ascii=False,
    )
    return [{"role": "system", "content": _BY_INGREDIENTS_SYSTEM}, {"role": "user", "content": user}]
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `$PY -m pytest tests/recommend/test_ai_prompt.py -v`
Expected: all pass (existing build_prompt/parse tests + 2 new prompt tests).

- [ ] **Step 5: Commit**

```bash
git add backend/app/recommend/ai_prompt.py backend/tests/recommend/test_ai_prompt.py
git commit -m "feat: add swap + by-ingredients prompts (extract shared helpers)"
```

---

## Task 2: recommend_swap_ai

**Files:**
- Modify: `backend/app/recommend/ai_pipeline.py` (extract `_call_with_retry` from `recommend_today_ai`; add `recommend_swap_ai`)
- Test: `backend/tests/recommend/test_ai_pipeline.py` (existing tests must still pass; add swap tests)

**Interfaces:**
- Consumes: P3b-1 `recommend_today_ai`/`guardrail`/`parse_response`/`LLMError`/`LLMService`; Task 1 `build_swap_prompt`; P3a `build_profile`/`sort_key`/`one_new_allergen_rule`/`_recipes_of_meal`; P2 `filter_recipes`/`ResolvedRecipe`; P1 `DailyPlan`/`MealType`.
- Produces: `_call_with_retry(llm, messages) -> dict | None` (one call + one retry on `LLMError`/parse-None); `recommend_swap_ai(session, baby_id, date, meal: str, llm, exclude_recipe_id: int) -> DailyPlan`.

- [ ] **Step 1: Write the failing tests (append to `test_ai_pipeline.py`)**

```python
def test_swap_writes_a_different_recipe(seed_data, db_session):
    from app.models.food import Recipe
    from app.recommend.ai_pipeline import recommend_swap_ai
    bf_id = _rid(db_session, "米粉糊")
    # pre-seed today's plan with breakfast = 米粉糊
    plan = DailyPlan(baby_id=baby.id, date=date(2026, 7, 5),
                     meals={"breakfast": {"recipe_id": bf_id}}, llm_explanation="x")
    db_session.add(plan); db_session.flush()
    # mock returns a different breakfast candidate
    new_id = _rid(db_session, "蛋黄强化铁米粉")
    mock = MockLLMService([json.dumps({"choices": {"breakfast": {"recipe_id": new_id, "reason": "换口味"}},
                                        "summary": "换"})])
    out = recommend_swap_ai(db_session, baby.id, date(2026, 7, 5), "breakfast", mock, exclude_recipe_id=bf_id)
    assert out.meals["breakfast"]["recipe_id"] == new_id
    assert out.meals["breakfast"]["recipe_id"] != bf_id


def test_swap_no_change_when_pool_empty_after_exclude(seed_data, db_session):
    # For an 8mo baby, lunch has exactly ONE rule-allowed candidate (西兰花牛肉泥; the 9-12
    # lunch recipes are age-filtered). Excluding it -> empty pool -> plan unchanged.
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    lunch_id = _rid(db_session, "西兰花牛肉泥")
    plan = DailyPlan(baby_id=baby.id, date=date(2026, 7, 5),
                     meals={"lunch": {"recipe_id": lunch_id}}, llm_explanation="x")
    db_session.add(plan); db_session.flush()
    mock = MockLLMService(["unused"])
    out = recommend_swap_ai(db_session, baby.id, date(2026, 7, 5), "lunch", mock, exclude_recipe_id=lunch_id)
    assert out.meals["lunch"]["recipe_id"] == lunch_id   # unchanged
    assert len(mock.calls) == 0                           # LLM not called (early return)


def test_swap_generates_plan_if_missing(seed_data, db_session):
    # no pre-existing plan -> swap first calls recommend_today_ai, then swaps
    ch = _choices(db_session)
    gen = json.dumps({"choices": ch, "summary": "init"})
    swap_id = _rid(db_session, "蛋黄强化铁米粉")
    sw = json.dumps({"choices": {"breakfast": {"recipe_id": swap_id, "reason": "r"}}, "summary": "s"})
    mock = MockLLMService([gen, sw])
    out = recommend_swap_ai(db_session, baby.id, date(2026, 7, 5), "breakfast", mock, exclude_recipe_id=ch["breakfast"]["recipe_id"])
    assert out.meals["breakfast"]["recipe_id"] == swap_id


def test_swap_llm_fail_degrades_to_top1(seed_data, db_session):
    bf_id = _rid(db_session, "米粉糊")
    plan = DailyPlan(baby_id=baby.id, date=date(2026, 7, 5),
                     meals={"breakfast": {"recipe_id": bf_id}}, llm_explanation="x")
    db_session.add(plan); db_session.flush()
    mock = MockLLMService([LLMError("x"), LLMError("y")])
    out = recommend_swap_ai(db_session, baby.id, date(2026, 7, 5), "breakfast", mock, exclude_recipe_id=bf_id)
    assert out.meals["breakfast"]["recipe_id"] != bf_id    # degraded to a different candidate
    assert len(mock.calls) == 2
```

> Note: the `baby` fixture used above must be created in each test. Since `_rid`/`_choices`/`MockLLMService`/`DailyPlan`/`date` are already imported at the top of `test_ai_pipeline.py` (from P3b-1), reuse them. Add `from tests.recommend.conftest import make_baby` if not already imported, and create `baby = make_baby(db_session, birth_date=date(2025, 11, 5))` at the start of each swap test (8-month-old, no allergens).

- [ ] **Step 2: Run tests to verify they fail**

Run: `$PY -m pytest tests/recommend/test_ai_pipeline.py -v`
Expected: FAIL — `ImportError: cannot import name 'recommend_swap_ai'`.

- [ ] **Step 3: Extract `_call_with_retry` + add `recommend_swap_ai`**

In `backend/app/recommend/ai_pipeline.py`, extract the retry loop from `recommend_today_ai` into a module-level helper:

```python
def _call_with_retry(llm: LLMService, messages: list[dict]) -> dict | None:
    """One call + one retry on LLMError or parse-None. Returns parsed dict or None."""
    picks = None
    for _attempt in (1, 2):
        try:
            raw = llm.call(messages)
            picks = parse_response(raw)
            if picks is not None:
                break
        except LLMError:
            continue
    return picks
```

Then refactor `recommend_today_ai`'s retry block (the `for _attempt in (1, 2): ...` loop) to call `_call_with_retry(llm, build_prompt(profile, candidates_per_meal))` — behavior identical; existing tests guard this.

Append `recommend_swap_ai`:

```python
def recommend_swap_ai(session, baby_id, today, meal: str, llm: LLMService,
                      exclude_recipe_id: int) -> DailyPlan:
    plan = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if plan is None:
        plan = recommend_today_ai(session, baby_id, today, llm)

    profile = build_profile(session, baby_id, today)
    ctx = profile.to_baby_context()

    meal_type = MealType(meal)
    rrs = [ResolvedRecipe(r, ings) for (r, ings) in _recipes_of_meal(session, meal_type)]
    allowed = filter_recipes(rrs, ctx)
    allowed = [rr for rr in allowed if not one_new_allergen_rule(rr, profile)]
    allowed.sort(key=lambda rr: sort_key(rr, profile))
    candidates = [rr for rr in allowed if rr.recipe.id != exclude_recipe_id]

    if not candidates:
        return plan

    picks = _call_with_retry(llm, build_swap_prompt(profile, meal, candidates))
    resolved = guardrail(picks or {}, {meal: candidates}, ctx, profile)
    res = resolved[meal]
    if res["recipe_id"] is not None:
        plan.meals[meal] = {"recipe_id": res["recipe_id"]}
    session.flush()
    return plan
```

Add `from app.recommend.ai_prompt import build_prompt, build_swap_prompt, parse_response` (extend the existing import).

- [ ] **Step 4: Run tests to verify they pass**

Run: `$PY -m pytest tests/recommend/test_ai_pipeline.py -v`
Expected: all pass (existing P3b-1 pipeline tests + 4 new swap tests).

- [ ] **Step 5: Commit**

```bash
git add backend/app/recommend/ai_pipeline.py backend/tests/recommend/test_ai_pipeline.py
git commit -m "feat: add recommend_swap_ai (re-pick one meal, exclude current)"
```

---

## Task 3: recommend_by_ingredients_ai

**Files:**
- Modify: `backend/app/recommend/ai_pipeline.py` (add `recommend_by_ingredients_ai` + `MAX_MISSING`)
- Test: `backend/tests/recommend/test_ai_pipeline.py` (add by-ingredients tests)

**Interfaces:**
- Consumes: Task 2 `_call_with_retry`; Task 1 `build_by_ingredients_prompt`; P3b-1 `recommend_today_ai`/`guardrail`; P3a `build_profile`/`sort_key`/`one_new_allergen_rule`/`_recipes_of_meal`; P2 `filter_recipes`/`ResolvedRecipe`; P1 `DailyPlan`/`MealType`.
- Produces: `MAX_MISSING = 3`; `recommend_by_ingredients_ai(session, baby_id, today, meal: str, user_ingredient_names: list[str], llm) -> tuple[DailyPlan, list[str]]`.

- [ ] **Step 1: Write the failing tests (append to `test_ai_pipeline.py`)**

```python
def test_by_ingredients_writes_best_match_with_missing(seed_data, db_session):
    from app.recommend.ai_pipeline import recommend_by_ingredients_ai
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    # user has 牛肉 but not 西兰花 -> 西兰花牛肉泥 matches, missing 西兰花
    target_id = _rid(db_session, "西兰花牛肉泥")
    mock = MockLLMService([json.dumps({"choices": {"lunch": {"recipe_id": target_id, "reason": "补铁"}},
                                        "summary": "s"})])
    plan, missing = recommend_by_ingredients_ai(db_session, baby.id, date(2026, 7, 5), "lunch", ["牛肉"], mock)
    assert plan.meals["lunch"]["recipe_id"] == target_id
    assert "西兰花" in missing


def test_by_ingredients_safety_allergen_never_recommended(seed_data, db_session):
    from app.models.enums import AllergenType
    from app.models.profile import BabyAllergen
    from app.recommend.ai_pipeline import recommend_by_ingredients_ai
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group="蛋", type=AllergenType.confirmed))
    db_session.flush()
    # user has 蛋黄 -> 蛋黄强化铁米粉 matches ingredient BUT is rule-blocked (蛋 allergen)
    egg_recipe_id = _rid(db_session, "蛋黄强化铁米粉")
    mock = MockLLMService([json.dumps({"choices": {"breakfast": {"recipe_id": egg_recipe_id, "reason": "x"}},
                                       "summary": "s"})])
    plan, _ = recommend_by_ingredients_ai(db_session, baby.id, date(2026, 7, 5), "breakfast", ["蛋黄"], mock)
    # guardrail degrades the egg pick -> breakfast is NOT the egg recipe
    assert plan.meals["breakfast"]["recipe_id"] != egg_recipe_id


def test_by_ingredients_llm_fail_degrades_to_least_missing(seed_data, db_session):
    from app.recommend.ai_pipeline import recommend_by_ingredients_ai
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    mock = MockLLMService([LLMError("x"), LLMError("y")])
    # user has both 牛肉+西兰花 -> 西兰花牛肉泥 has 0 missing -> should be the degrade top-1
    target_id = _rid(db_session, "西兰花牛肉泥")
    plan, missing = recommend_by_ingredients_ai(db_session, baby.id, date(2026, 7, 5), "lunch", ["牛肉", "西兰花"], mock)
    assert plan.meals["lunch"]["recipe_id"] == target_id
    assert missing == []
```

> The last test verifies the soft cap doesn't over-filter; if implementing an explicit empty-pool test is cleaner (e.g. a meal_type with zero seed recipes), add it — but the 4 tests above cover the core paths (best-match, safety, degrade, non-empty).

- [ ] **Step 2: Run tests to verify they fail**

Run: `$PY -m pytest tests/recommend/test_ai_pipeline.py -v`
Expected: FAIL — `ImportError: cannot import name 'recommend_by_ingredients_ai'`.

- [ ] **Step 3: Add `recommend_by_ingredients_ai` + `MAX_MISSING`**

In `backend/app/recommend/ai_pipeline.py`:

```python
MAX_MISSING = 3   # by-ingredients soft cap: drop recipes needing > 3 additional ingredients


def recommend_by_ingredients_ai(session, baby_id, today, meal: str,
                                user_ingredient_names: list[str], llm: LLMService
                                ) -> tuple[DailyPlan, list[str]]:
    user_set = set(user_ingredient_names)
    plan = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if plan is None:
        plan = recommend_today_ai(session, baby_id, today, llm)

    profile = build_profile(session, baby_id, today)
    ctx = profile.to_baby_context()

    meal_type = MealType(meal)
    rrs = [ResolvedRecipe(r, ings) for (r, ings) in _recipes_of_meal(session, meal_type)]
    allowed = filter_recipes(rrs, ctx)
    allowed = [rr for rr in allowed if not one_new_allergen_rule(rr, profile)]

    # ingredient matching: rank by missing-count (minimize shopping), soft-cap > MAX_MISSING
    def missing_of(rr):
        return [i.name for i in rr.ingredients if i.name not in user_set]
    candidates = [(rr, missing_of(rr)) for rr in allowed if len(missing_of(rr)) <= MAX_MISSING]
    candidates.sort(key=lambda pair: (len(pair[1]), sort_key(pair[0], profile)))
    candidate_rrs = [pair[0] for pair in candidates]

    if not candidate_rrs:
        return plan, []

    picks = _call_with_retry(llm, build_by_ingredients_prompt(profile, meal, candidate_rrs, user_set))
    resolved = guardrail(picks or {}, {meal: candidate_rrs}, ctx, profile)
    res = resolved[meal]
    if res["recipe_id"] is not None:
        plan.meals[meal] = {"recipe_id": res["recipe_id"]}
        chosen_rr = next(rr for rr in candidate_rrs if rr.recipe.id == res["recipe_id"])
        missing = missing_of(chosen_rr)
    else:
        missing = []
    session.flush()
    return plan, missing
```

Add `build_by_ingredients_prompt` to the import from `ai_prompt`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `$PY -m pytest tests/recommend/test_ai_pipeline.py -v`
Expected: all pass (existing P3b-1 + swap + 4 new by-ingredients tests).

- [ ] **Step 5: Run the full suite**

Run: `$PY -m pytest -q`
Expected: all green (P1 + P2 + P3a + P3b-1 + P3b-2).

- [ ] **Step 6: Commit**

```bash
git add backend/app/recommend/ai_pipeline.py backend/tests/recommend/test_ai_pipeline.py
git commit -m "feat: add recommend_by_ingredients_ai (safety-gated, minimize-shopping)"
```

---

## Definition of Done (P3b-2)

- `recommend_swap_ai` + `recommend_by_ingredients_ai` + `build_swap_prompt` + `build_by_ingredients_prompt` + shared helpers (`_baby_entry`/`_candidate_entry`/`_call_with_retry`) all implemented + tested.
- swap: writes a different recipe for the meal (excluding current); pool-empty → no change; LLM-fail → degrade to top-1; generates plan if missing.
- by-ingredients: safety pool first → ingredient-match + missing-rank → LLM pick → write `plan[meal]`; allergen recipe never written even if ingredient matches; LLM-fail → degrade to least-missing; returns `(plan, missing)`.
- `parse_response` + `guardrail` reused (no new parse).
- Full suite (P1 + P2 + P3a + P3b-1 + P3b-2) green.
- Merged to `main` via SDD; **all subagents opus**. P3 complete.

## What P3b-2 explicitly does NOT include (later phases)

- HTTP endpoints + auth → **P4**
- swap soft-negative-feedback to `baby_preferences` → **P4** feedback loop
- "Add to shopping list" action → **P5**
- Real-LLM replay-fixture seeding → fast-follow
