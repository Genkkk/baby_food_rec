# P4b: Feedback + Recommend Endpoints Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) tracking.

**Goal:** Complete the core loop: POST /api/feedback (memory write — tried-ingredient state machine + preference updates), observation-period boost in sort_key + LLM prompt, and 3 recommend HTTP endpoints with auth + LLM injection.

**Architecture:** Cross-layer observation design: sort_key gains `has_observing` component (degrade path); LLM prompt gains explicit hint (AI path); feedback endpoint writes `tried_ingredient(observing_3d)` for new high-allergen ingredients. 3 recommend endpoints wire P3's functions with `get_current_user_id` auth + `get_llm_service()` injection.

**Tech Stack:** Python ≥3.11, FastAPI, SQLAlchemy 2.0, PyJWT, pytest, TestClient. Reuses P1-P4a.

## Global Constraints

- **CORE → every implementer AND reviewer subagent runs on `opus`.**
- Python ≥3.11 conda `py311`. `$PY -m pytest` from `backend/`. No new deps.
- Reuse P1 models/enums; P2 `filter_recipes`/`HIGH_ALLERGEN_GROUPS`; P3a `build_profile`/`sort_key`/`one_new_allergen_rule`/`recommend_today_ai`; P3b `_call_with_retry`/`build_prompt`; P4a `get_current_user_id`/`get_session`/schemas/routers pattern.
- sort_key change must be backward-compatible (`observing_ingredient_id=None` → no behavior change; existing tests pass).
- Feedback: `ate/partially` writes tried_ingredients; `refused` does not. All writes `MealFeedback`.
- Recommend endpoints use MockLLMService in tests (dependency override); dev singleton degrades to rule-based (empty responses → LLMError → degrade).
- TDD; Conventional Commits.

---

## Task 1: sort_key observing boost + LLM prompt hint

**Files:** Modify `app/recommend/scoring.py`, `app/recommend/ai_prompt.py`. Test: `tests/recommend/test_scoring.py`, `tests/recommend/test_ai_prompt.py`.

**Interfaces:** `sort_key(rr, profile)` gains 4th-priority `has_observing` component: `(disliked_hit, not has_observing, in_recent, not liked_hit)`. `build_prompt` system gains observation hint when profile has observing_ingredient_id.

- [ ] **Step 1: Write failing tests**

Append to `tests/recommend/test_scoring.py`:
```python
def test_observing_ingredient_boosted_above_non_observing(profile, ingredient, recipe):
    from app.models.enums import ChokingHazardLevel
    from app.rules.context import ResolvedRecipe
    egg = ingredient(name="蛋黄", allergen_group="蛋", _id=7)
    rice = ingredient(name="米粉", _id=1)
    p = profile(age_months=8, observing_ingredient_id=7)
    rr_egg = ResolvedRecipe(recipe=recipe(name="蛋糊"), ingredients=[egg])
    rr_rice = ResolvedRecipe(recipe=recipe(name="米糊"), ingredients=[rice])
    items = sorted([rr_egg, rr_rice], key=lambda rr: sort_key(rr, p))
    assert items[0].recipe.name == "蛋糊"  # observing ingredient boosted


def test_no_boost_when_observing_is_none(profile, ingredient, recipe):
    from app.rules.context import ResolvedRecipe
    rice = ingredient(name="米粉", _id=1)
    meat = ingredient(name="牛肉", _id=2)
    p = profile(age_months=8, observing_ingredient_id=None)
    rr1 = ResolvedRecipe(recipe=recipe(name="a"), ingredients=[rice])
    rr2 = ResolvedRecipe(recipe=recipe(name="b"), ingredients=[meat])
    # both have same sort_key (no disliked/recent/liked/observing) → stable sort
    assert sort_key(rr1, p) == sort_key(rr2, p)
```

Append to `tests/recommend/test_ai_prompt.py`:
```python
def test_build_prompt_includes_observation_hint_when_observing():
    from tests.rules.conftest import make_ingredient, make_recipe
    from app.rules.context import ResolvedRecipe
    from tests.recommend.conftest import make_profile
    from app.recommend.ai_prompt import build_prompt
    rr = ResolvedRecipe(make_recipe(name="蛋黄糊", _id=5), [make_ingredient(name="蛋黄")])
    p = make_profile(age_months=8, observing_ingredient_id=5)
    msgs = build_prompt(p, {"breakfast": [rr]})
    system_text = msgs[0]["content"]
    assert "观察" in system_text or "observing" in system_text.lower()


def test_build_prompt_no_observation_hint_when_none():
    from tests.rules.conftest import make_ingredient, make_recipe
    from app.rules.context import ResolvedRecipe
    from tests.recommend.conftest import make_profile
    from app.recommend.ai_prompt import build_prompt
    rr = ResolvedRecipe(make_recipe(name="米糊", _id=5), [make_ingredient(name="米粉")])
    p = make_profile(age_months=8, observing_ingredient_id=None)
    msgs = build_prompt(p, {"breakfast": [rr]})
    system_text = msgs[0]["content"]
    assert "观察" not in system_text
```

- [ ] **Step 2: Run → RED**

- [ ] **Step 3: Modify `scoring.py` sort_key**

Change the return from `(disliked_hit, in_recent, not liked_hit)` to:
```python
    has_observing = (
        profile.observing_ingredient_id is not None
        and profile.observing_ingredient_id in {ing.id for ing in rr.ingredients}
    )
    return (disliked_hit, not has_observing, in_recent, not liked_hit)
```

- [ ] **Step 4: Modify `ai_prompt.py` build_prompt system**

Append to `_SYSTEM` (conditionally — actually the system prompt is static; add the observation hint as part of the system text):
```python
_SYSTEM = (
    "你是资深婴幼儿辅食营养师。根据宝宝画像,从每餐候选食谱池里选一道,并简短说明理由。"
    "硬性要求:只能从候选池的 recipe_id 里选,不得编造或跨餐;严格输出 JSON:"
    '{"choices":{"breakfast":{"recipe_id":int,"reason":"≤30字"},'
    '"lunch":{...},"dinner":{...},"snack":{...}},"summary":"一句话全天搭配思路"}。'
    "某餐候选池为空时,该餐 choices 留空(null)。"
    "如果宝宝画像里有'观察中高致敏食材id',优先选含该食材的候选食谱,帮助完成3天观察期。"
)
```

- [ ] **Step 5: Run → GREEN. Commit `feat: add observation-period boost to sort_key + LLM prompt`**

---

## Task 2: POST /api/feedback

**Files:** Create `app/routers/feedback.py`. Modify `app/schemas.py` (add FeedbackRequest). Modify `app/main.py` (include router). Test: `tests/routers/test_feedback_routes.py`.

**Interfaces:** `POST /api/feedback {recipe_id, status, rating?, note?, daily_plan_id?}` → creates MealFeedback; if ate/partially, adds new ingredients to tried_ingredients (high-allergen→observing_3d, non→cleared); if love/dislike, upserts BabyPreference.

- [ ] **Step 1: Write failing test**

`tests/routers/test_feedback_routes.py`:
```python
from datetime import date
from app.auth import create_access_token
from app.models.account import User, Baby
from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.models.plan import MealFeedback
from app.models.profile import BabyAllergen, BabyPreference, BabyTriedIngredient


def _seed_baby_with_recipe(db_session):
    """Create user + baby + a recipe with a high-allergen ingredient."""
    user = User(phone="13800000000", id=1)
    baby = Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5))
    db_session.add_all([user, baby])
    egg = Ingredient(name="蛋黄", category="蛋类", min_age_months=6, allergen_group="蛋", id=10)
    rice = Ingredient(name="米粉", category="谷类", min_age_months=6, id=11)
    db_session.add_all([egg, rice])
    db_session.flush()
    recipe = Recipe(name="蛋黄米糊", min_age=6, max_age=9, texture="puree", meal_type="breakfast", id=20)
    db_session.add(recipe)
    db_session.flush()
    db_session.add_all([
        RecipeIngredient(recipe_id=20, ingredient_id=10, amount="1", unit="个"),
        RecipeIngredient(recipe_id=20, ingredient_id=11, amount="20", unit="g"),
    ])
    db_session.flush()
    return baby.id, recipe.id, egg.id, rice.id


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def test_feedback_ate_writes_observing_for_high_allergen(client, db_session):
    baby_id, recipe_id, egg_id, rice_id = _seed_baby_with_recipe(db_session)
    resp = client.post("/api/feedback", json={
        "recipe_id": recipe_id, "status": "ate", "rating": "love"
    }, headers=_auth())
    assert resp.status_code == 200
    data = resp.json()
    assert "蛋黄" in data["tried_new"]
    # verify tried_ingredient written
    tried = db_session.query(BabyTriedIngredient).filter_by(baby_id=baby_id).all()
    assert len(tried) == 2  # egg + rice
    egg_tried = next(t for t in tried if t.ingredient_id == egg_id)
    assert egg_tried.status.value == "observing_3d"  # high-allergen
    rice_tried = next(t for t in tried if t.ingredient_id == rice_id)
    assert rice_tried.status.value == "cleared"  # non-high-allergen
    # verify preference written
    pref = db_session.query(BabyPreference).filter_by(baby_id=baby_id).one()
    assert pref.sentiment.value == "like"


def test_feedback_refused_does_not_write_tried(client, db_session):
    baby_id, recipe_id, _, _ = _seed_baby_with_recipe(db_session)
    resp = client.post("/api/feedback", json={
        "recipe_id": recipe_id, "status": "refused"
    }, headers=_auth())
    assert resp.status_code == 200
    assert db_session.query(BabyTriedIngredient).filter_by(baby_id=baby_id).count() == 0


def test_feedback_duplicate_ingredient_not_re_tried(client, db_session):
    baby_id, recipe_id, egg_id, rice_id = _seed_baby_with_recipe(db_session)
    # pre-seed: egg already tried
    db_session.add(BabyTriedIngredient(baby_id=baby_id, ingredient_id=egg_id,
                                       first_tried_date=date(2026, 7, 1), status="cleared"))
    db_session.flush()
    resp = client.post("/api/feedback", json={
        "recipe_id": recipe_id, "status": "ate"
    }, headers=_auth())
    assert resp.status_code == 200
    # only rice is new; egg already tried
    assert "蛋黄" not in resp.json()["tried_new"]
    assert "米粉" in resp.json()["tried_new"]
```

- [ ] **Step 2: Run → RED**

- [ ] **Step 3: Add schema + create router**

In `app/schemas.py`, add:
```python
class FeedbackRequest(BaseModel):
    recipe_id: int
    status: str
    rating: str | None = None
    note: str | None = None
    daily_plan_id: int | None = None
```

`app/routers/feedback.py`:
```python
from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user_id
from app.db.session import get_session
from app.models.account import Baby
from app.models.enums import (
    AllergenType, FeedbackRating, FeedbackStatus,
    PreferenceSentiment, PreferenceTargetType, TriedStatus,
)
from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.models.plan import MealFeedback
from app.models.profile import BabyAllergen, BabyPreference, BabyTriedIngredient
from app.rules.redlines import HIGH_ALLERGEN_GROUPS
from app.schemas import FeedbackRequest

router = APIRouter(prefix="/api", tags=["feedback"])


@router.post("/feedback")
def submit_feedback(
    req: FeedbackRequest,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = session.execute(
        select(Baby).where(Baby.user_id == user_id)
    ).scalars().first()
    if baby is None:
        raise HTTPException(404, "No baby found")

    # create MealFeedback
    fb = MealFeedback(
        baby_id=baby.id, recipe_id=req.recipe_id, date=date.today(),
        status=req.status, rating=req.rating, note=req.note,
        daily_plan_id=req.daily_plan_id,
    )
    session.add(fb)

    tried_new = []
    # if ate/partially: write tried_ingredients for new ingredients
    if req.status in ("ate", "partially"):
        recipe_ingredients = session.execute(
            select(RecipeIngredient).where(RecipeIngredient.recipe_id == req.recipe_id)
        ).scalars().all()
        ing_ids = [ri.ingredient_id for ri in recipe_ingredients]
        existing_tried = {
            t.ingredient_id for t in session.execute(
                select(BabyTriedIngredient).where(BabyTriedIngredient.baby_id == baby.id)
            ).scalars().all()
        }
        for ing_id in ing_ids:
            if ing_id in existing_tried:
                continue
            ingredient = session.get(Ingredient, ing_id)
            is_high_allergen = ingredient.allergen_group in HIGH_ALLERGEN_GROUPS
            session.add(BabyTriedIngredient(
                baby_id=baby.id, ingredient_id=ing_id,
                first_tried_date=date.today(),
                status=TriedStatus.observing_3d if is_high_allergen else TriedStatus.cleared,
            ))
            tried_new.append(ingredient.name)

    # preference update
    preferences_updated = False
    if req.rating in ("love", "dislike"):
        sentiment = PreferenceSentiment.like if req.rating == "love" else PreferenceSentiment.dislike
        score = 1.0 if req.rating == "love" else -1.0
        recipe = session.get(Recipe, req.recipe_id)
        target = recipe.name if recipe else str(req.recipe_id)
        existing_pref = session.execute(
            select(BabyPreference).where(
                BabyPreference.baby_id == baby.id, BabyPreference.target == target,
                BabyPreference.target_type == PreferenceTargetType.recipe,
            )
        ).scalars().first()
        if existing_pref:
            existing_pref.sentiment = sentiment
            existing_pref.score = score
        else:
            session.add(BabyPreference(
                baby_id=baby.id, target=target, target_type=PreferenceTargetType.recipe,
                sentiment=sentiment, score=score,
            ))
        preferences_updated = True

    session.flush()
    return {"feedback_id": fb.id, "tried_new": tried_new, "preferences_updated": preferences_updated}
```

In `app/main.py`, add:
```python
from app.routers import feedback as feedback_router
app.include_router(feedback_router.router)
```

- [ ] **Step 4: Run → GREEN. Commit `feat: add POST /api/feedback with tried-ingredient + preference writes`**

---

## Task 3: 3 recommend endpoints + LLM injection

**Files:** Create `app/routers/recommend.py`. Modify `app/schemas.py` (add SwapRequest, ByIngredientsRequest). Modify `app/main.py`. Test: `tests/routers/test_recommend_routes.py`.

**Interfaces:** `get_llm_service() -> LLMService` (dev singleton MockLLMService that always degrades). `GET /api/recommend/today`. `POST /api/recommend/swap`. `POST /api/recommend/by-ingredients`.

- [ ] **Step 1: Write failing test**

`tests/routers/test_recommend_routes.py`:
```python
import json
from datetime import date
from app.auth import create_access_token
from app.llm.mock import MockLLMService
from app.models.account import User, Baby
from app.models.food import Recipe


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def _seed(client, db_session, mock_llm):
    """Override get_llm_service + seed user/baby."""
    from app.routers.recommend import get_llm_service
    client.app.dependency_overrides[get_llm_service] = lambda: mock_llm
    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()


def _rid(db_session, name):
    return db_session.query(Recipe).filter_by(name=name).one().id


def test_get_today_returns_meals(client, db_session, seed_data):
    mock_llm = MockLLMService([])  # empty → always LLMError → degrade to sort_key top-1
    _seed(client, db_session, mock_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    meals = resp.json()["meals"]
    assert set(meals.keys()) == {"breakfast", "lunch", "dinner", "snack"}


def test_swap_changes_meal(client, db_session, seed_data):
    # first get today's plan
    mock_llm = MockLLMService([])
    _seed(client, db_session, mock_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    bf_id = resp.json()["meals"]["breakfast"]["recipe_id"]
    # swap breakfast
    resp2 = client.post("/api/recommend/swap", json={
        "meal": "breakfast", "exclude_recipe_id": bf_id
    }, headers=_auth())
    assert resp2.status_code == 200
    new_bf = resp2.json()["meals"]["breakfast"]["recipe_id"]
    assert new_bf != bf_id


def test_by_ingredients_returns_missing(client, db_session, seed_data):
    mock_llm = MockLLMService([])
    _seed(client, db_session, mock_llm)
    resp = client.post("/api/recommend/by-ingredients", json={
        "meal": "lunch", "ingredients": ["牛肉"]
    }, headers=_auth())
    assert resp.status_code == 200
    data = resp.json()
    assert "meals" in data
    assert "missing" in data
    assert isinstance(data["missing"], list)


def test_no_token_rejected(client):
    resp = client.get("/api/recommend/today")
    assert resp.status_code == 401
```

- [ ] **Step 2: Run → RED**

- [ ] **Step 3: Add schemas + create router**

In `app/schemas.py`, add:
```python
class SwapRequest(BaseModel):
    meal: str
    exclude_recipe_id: int

class ByIngredientsRequest(BaseModel):
    meal: str
    ingredients: list[str]
```

`app/routers/recommend.py`:
```python
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user_id
from app.db.session import get_session
from app.llm.mock import MockLLMService
from app.llm.service import LLMService
from app.models.account import Baby
from app.recommend.ai_pipeline import (
    recommend_by_ingredients_ai, recommend_swap_ai, recommend_today_ai,
)
from app.schemas import ByIngredientsRequest, SwapRequest

router = APIRouter(prefix="/api/recommend", tags=["recommend"])

# dev singleton: always-fail mock → degrades to rule-based (sort_key top-1)
_mock_llm = MockLLMService([])


def get_llm_service() -> LLMService:
    return _mock_llm


def _get_baby_or_404(session: Session, user_id: int) -> Baby:
    baby = session.execute(
        select(Baby).where(Baby.user_id == user_id)
    ).scalars().first()
    if baby is None:
        raise HTTPException(404, "No baby found")
    return baby


@router.get("/today")
def get_today(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user_id)
    plan = recommend_today_ai(session, baby.id, date.today(), llm)
    return {"meals": plan.meals, "llm_explanation": plan.llm_explanation}


@router.post("/swap")
def swap(
    req: SwapRequest,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user_id)
    plan = recommend_swap_ai(session, baby.id, date.today(), req.meal, llm, req.exclude_recipe_id)
    return {"meals": plan.meals, "llm_explanation": plan.llm_explanation}


@router.post("/by-ingredients")
def by_ingredients(
    req: ByIngredientsRequest,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user_id)
    plan, missing = recommend_by_ingredients_ai(
        session, baby.id, date.today(), req.meal, req.ingredients, llm
    )
    return {"meals": plan.meals, "llm_explanation": plan.llm_explanation, "missing": missing}
```

In `app/main.py`, add:
```python
from app.routers import recommend as recommend_router
app.include_router(recommend_router.router)
```

- [ ] **Step 4: Run → GREEN. Run full suite. Commit `feat: add recommend endpoints (today/swap/by-ingredients) + LLM injection`**

---

## Definition of Done (P4b)

- sort_key `has_observing` + LLM prompt observation hint + POST /api/feedback + 3 recommend endpoints implemented + tested.
- End-to-end: feedback(ate 新高致敏)→ GET today → 推荐含该食材(sort_key boost);3 天后 boost 消失。
- Full suite green. Merged to main. **核心闭环完整。**
