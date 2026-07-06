# P4b: 反馈 + 推荐端点 设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-06
> **依赖**:P1-P4a 已合并 `main`。
> **关系**:P4 的第二块,补齐核心闭环的"反馈→记忆→推荐"环。

---

## 1. 目标与范围

**P4b 目标**:完成核心闭环的最后一块:
1. **POST /api/feedback** —— 记忆写入(吃了→tried_ingredient 状态机 + 偏好更新)
2. **观察期食材优先** —— sort_key + LLM prompt 双路径 boost(连续 3 天安排同一观察食材)
3. **3 个推荐端点** —— GET today / POST swap / POST by-ingredients,auth + LLM 注入

### 1.1 P4b 不做

- HTTP 端点的 response_model(Pydantic 响应模型)→ 返回 plain dict(MVP)
- 云短信适配器 → 部署时
- 前端 → P5
- 合规内容 → P6

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **观察期优先** | sort_key 加 `has_observing` 组件(degrade 路径)+ LLM prompt 显式提示(AI 路径) | 跨 3 层的完整设计,不是补丁;sort_key 是 degrade 正确位置;prompt 是 AI 正确位置 |
| **sort_key 组件位置** | `(disliked, not has_observing, in_recent, not liked)` —— observing 在 disliked 之后、recent 之前 | 保证含观察食材的食谱优先于近期重复;不同食谱含同一食材→有变化 |
| **feedback 吃了语义** | ate/partially → 所有未尝试的新食材加 tried_ingredient(高致敏→observing_3d,非高致敏→cleared);refused → 不写 | 用户:"新的没排过敏的→3天观察;已排过的→不需要" |
| **feedback rating** | love→preferences(like,+1.0);dislike→preferences(dislike,-1.0);ok/None→不变 | 偏好记忆闭环 |
| **LLM 注入** | `get_llm_service()` 依赖,dev=MockLLMService,prod=OpenAICompatAdapter | 同 P4a SMS mock-first 模式 |
| **recommend 返回** | plain dict `{meals, llm_explanation}`(+by-ingredients 额外 `missing`) | MVP 简洁 |

---

## 3. 观察期食材优先(跨 3 层)

### 3.1 sort_key 改动(P3a `scoring.py`,degrade 路径)

```python
def sort_key(rr, profile):
    targets = _targets(rr)
    disliked_hit = 1 if targets & profile.disliked_targets else 0
    has_observing = (
        profile.observing_ingredient_id is not None
        and profile.observing_ingredient_id in {ing.id for ing in rr.ingredients}
    )
    in_recent = 1 if rr.recipe.id in profile.recent_recipe_ids else 0
    liked_hit = 1 if targets & profile.liked_targets else 0
    return (disliked_hit, not has_observing, in_recent, not liked_hit)
```

- 向后兼容:`observing_ingredient_id=None` → `has_observing=False` → `not False = True` for all → 该维度不区分。
- 优先级:避开 disliked > **优先含观察食材** > 近期不重复 > 上浮 liked。

### 3.2 LLM prompt 改动(P3b `ai_prompt.py`,AI 路径)

在 `build_prompt` 的 system message 里加一句:
> "如果宝宝画像里有'观察中高致敏食材id',优先选含该食材的候选食谱,帮助完成 3 天观察期。"

候选池数据已在 user message 的 JSON 里(含 `recipe_id`/`ingredients`/`含新高致敏`)。LLM 可据此推理。不改 candidate 数据结构。

### 3.3 build_profile(已实现,P3a)

`observing_ingredient_id` 已由 P3a 的 `build_profile` 计算:从 `baby_tried_ingredients` 中取 `status=observing_3d` 且 `(today - first_tried_date).days < 3` 的食材。3 天后自动为 None → boost 消失。

---

## 4. POST /api/feedback(记忆写入)

### 4.1 端点
```
POST /api/feedback {recipe_id, status: ate|partially|refused, rating?: love|ok|dislike, note?, daily_plan_id?}
  auth: required (baby_id from JWT)
```

### 4.2 逻辑
```
1. 创建 MealFeedback(baby_id, recipe_id, date=today, status, rating, note, daily_plan_id)
2. 若 status ∈ {ate, partially}(宝宝吃了):
   a. 取食谱的 ingredients(经 RecipeIngredient → Ingredient)
   b. 对每个 ingredient_id NOT IN baby_tried_ingredients.baby_id:
      - 若 ingredient.allergen_group ∈ HIGH_ALLERGEN_GROUPS → BabyTriedIngredient(status=observing_3d, first_tried_date=today)
      - 否则 → BabyTriedIngredient(status=cleared, first_tried_date=today)
3. rating=love → upsert BabyPreference(target=recipe.name, target_type=recipe, sentiment=like, score=1.0)
   rating=dislike → upsert(target=recipe.name, sentiment=dislike, score=-1.0)
4. commit
5. 返回 {feedback_id, tried_new: [新食材名列表], preferences_updated: bool}
```

> upsert: 查现有 `BabyPreference(baby_id, target, target_type)`;存在→更新 sentiment+score;不存在→插入。

---

## 5. 推荐端点(3 个,auth + LLM 注入)

### 5.1 LLM 注入
```python
from app.llm.mock import MockLLMService
_mock_llm = MockLLMService([])  # dev singleton; prod 换 OpenAICompatAdapter

def get_llm_service() -> LLMService:
    return _mock_llm
```

> MockLLMService([]) 需要配置返回合法 JSON。实际 dev 用一个预配置的 MockLLMService(返回合理的每日推荐 JSON)。测试时 dependency override 注入脚本响应。

### 5.2 端点
```
GET  /api/recommend/today
  → recommend_today_ai(session, baby_id, today, llm=get_llm_service())
  → {meals: {...}, llm_explanation: str|null}

POST /api/recommend/swap {meal, exclude_recipe_id}
  → recommend_swap_ai(session, baby_id, today, meal, llm, exclude_recipe_id)
  → {meals, llm_explanation}

POST /api/recommend/by-ingredients {meal, ingredients: [str]}
  → plan, missing = recommend_by_ingredients_ai(session, baby_id, today, meal, ingredients, llm)
  → {meals, llm_explanation, missing: [str]}
```

### 5.3 Schemas
```python
class FeedbackRequest(BaseModel):
    recipe_id: int
    status: str  # ate|partially|refused
    rating: str | None = None  # love|ok|dislike
    note: str | None = None
    daily_plan_id: int | None = None

class SwapRequest(BaseModel):
    meal: str
    exclude_recipe_id: int

class ByIngredientsRequest(BaseModel):
    meal: str
    ingredients: list[str]
```

---

## 6. 文件结构

```
backend/app/recommend/scoring.py     # MODIFY: sort_key 加 has_observing
backend/app/recommend/ai_prompt.py   # MODIFY: build_prompt system 加观察期提示
backend/app/routers/feedback.py      # CREATE: POST /api/feedback
backend/app/routers/recommend.py     # CREATE: 3 recommend endpoints + get_llm_service
backend/app/schemas.py               # MODIFY: add FeedbackRequest, SwapRequest, ByIngredientsRequest
backend/app/main.py                  # MODIFY: include new routers
backend/tests/recommend/test_scoring.py     # MODIFY: add observing-boost test
backend/tests/routers/test_feedback_routes.py   # CREATE
backend/tests/routers/test_recommend_routes.py  # CREATE
```

---

## 7. 测试策略(全 mock)

**sort_key observing boost:** profile 有 observing_ingredient_id;含该食材的食谱排前;无 observing → 行为不变。

**LLM prompt:** build_prompt 的 system 含观察期提示文本(when observing set)。

**feedback:** ate+新高致敏 → tried_ingredient(observing_3d) + preferences(love→like);ate+非高致敏 → tried_ingredient(cleared);refused → 不写 tried;重复 feedback → 不重复写 tried。

**recommend endpoints (TestClient + MockLLMService override):** GET today→返回 meals;POST swap→换了一道;POST by-ingredients→写入 + missing;无 token→401。

---

## 8. P4b 完成标准

- sort_key has_observing + LLM prompt 观察 + feedback 状态机 + 3 recommend 端点 全部实现 + 测试绿。
- 端到端:feedback(吃了含新高致敏)→ GET today → 返回的推荐含该食材(sort_key boost)→ 3 天后不再 boost。
- 全测试套件绿。opus 全程。合并到 main。**核心闭环完整。**
