# P3a: 推荐流水线(规则版)设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-05
> **依赖**:P1(模型/10 表/alembic)、P2(规则引擎 `filter_recipes`/`is_recipe_allowed`/`BabyContext`/`ResolvedRecipe`/`Violation` + 种子库)已合并 `main`。
> **关系**:P3 拆为 P3a(本文,规则版流水线)+ P3b(LLM agentic 增强,单独 brainstorm)。

---

## 1. 目标与范围

**P3a 目标**:交付一条**端到端可跑、不依赖 LLM** 的每日推荐流水线:给定 `baby_id` + 日期 → 组装宝宝画像 → 硬规则过滤(复用 P2 + 新增小月龄高致敏制度)→ 简单排序 → 每餐选 top-1 → 缓存。它是 P3b agentic LLM 层的地基(画像 + 候选池 + 缓存表),也是 LLM 失败时的降级路径(spec §6④)。

**P3a 的规则层只做三件事:**
1. **Context 整理** —— 把宝宝画像从 DB 组装好,喂规则 + 后续 LLM。
2. **红线/过敏原硬检测** —— 复用 P2 `filter_recipes`。
3. **小月龄高致敏"一次一种"硬规则** —— 新增,排除性。

复杂的个性化(偏好加权、全天营养互补、排序记忆、agentic RAG)**全部留给 P3b LLM**,不在 P3a。

### 1.1 P3a 不做(YAGNI / 后续阶段)

- LLM 重排 / 自然语言解释 / 规则二次守门 → **P3b**(agentic RAG + 排序 + 历史记忆,单独 brainstorm)
- swap("换一个")与 by-ingredients("按我有食材")的 LLM 增强 → **P3b**;P3a 不实现这两个 ad-hoc 流
- HTTP 端点 + 鉴权 → **P4**
- 前端 / 合规 → **P5 / P6**

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **P3 拆分** | P3a(规则版)+ P3b(LLM agentic)各自独立 spec→plan→执行 | 先跑通规则版降级路径;LLM 是最不确定的一块,隔离降风险 |
| **交付形态** | 纯库层(`app/recommend/`),全测试,无 HTTP/CLI | 避免过早定 API;端点+鉴权归 P4 |
| **结构** | 模块化(context/scoring/pipeline 各自单职责) | 可独立测试,文件不臃肿 |
| **评分** | 简单排序键(近期去重 + 偏好),**无加权公式** | 细粒度个性化排序是 LLM 的活;P3a 只需给候选池一个合理默认序 |
| **硬规则范围** | P2 红线/过敏原 + 新增"小月龄高致敏一次一种"(排除性) | 规则只做可满足的硬约束;复杂判断交 LLM |
| **缓存** | `daily_plans(baby_id,date)` 唯一约束(P1 已建);命中直接返回 | 省 LLM/计算;幂等 |

---

## 3. 文件结构(新增,复用 P1/P2)

```
backend/app/recommend/
  __init__.py
  context.py            # build_profile(session, baby_id, today) -> BabyProfile
  rules_observation.py  # one_new_allergen_rule:小月龄高致敏一次一种(硬规则)
  scoring.py            # sort_key:简单排序(近期去重 + 偏好)
  pipeline.py           # recommend_today(session, baby_id, date) -> DailyPlan
```

每个文件单一职责:`context.py` 只从 DB 组装画像;`rules_observation.py` 只放观察期硬规则;`scoring.py` 只算排序键;`pipeline.py` 只编排。规则层不依赖 LLM/HTTP。

---

## 4. 上下文整理(`context.py`)

```python
@dataclass(frozen=True)
class BabyProfile:
    baby_id: int
    age_months: int                       # 由 babies.birth_date 实时算
    confirmed_allergens: frozenset[str]   # baby_allergens(type=confirmed)
    avoidance: frozenset[str]             # baby_allergens(type=avoidance)
    tried_ingredient_ids: frozenset[int]  # baby_tried_ingredients(任意状态)
    observing_ingredient_id: int | None   # 当前活跃观察的高致敏食材(见 §6),无则 None
    recent_recipe_ids: frozenset[int]     # 近 7 天 meal_feedback 吃过的食谱
    liked_targets: frozenset[str]         # baby_preferences(sentiment=like)的 target
    disliked_targets: frozenset[str]      # baby_preferences(sentiment=dislike)

    def to_baby_context(self) -> BabyContext:
        # 喂给 P2 规则引擎
        return BabyContext(
            age_months=self.age_months,
            confirmed_allergens=self.confirmed_allergens,
            avoidance=self.avoidance,
            tried_ingredient_ids=self.tried_ingredient_ids,
        )
```

`build_profile(session, baby_id, today)` 做纯 DB 读取 → `BabyProfile`。**`observing_ingredient_id` 在此计算**(§6)。

---

## 5. 硬规则层

### 5.1 红线/过敏原(复用 P2)

`pipeline` 对每个候选食谱调 P2 `filter_recipes(candidates, ctx)`(`ctx = profile.to_baby_context()`)。月龄/质地/过敏/易噎/红线全部由 P2 处理。

### 5.2 小月龄高致敏一次一种(新增,`rules_observation.py`)

见 §6。

---

## 6. 小月龄·高致敏引入制度

**医学逻辑:** 刚加辅食(小月龄)时多数食材是新的,需"一次一种、连试 3 天"隔离过敏源,高致敏食材尤其关键;大月龄宝宝已尝试很多、系统更成熟,严格隔离应放宽。

| 维度 | 规则 |
|---|---|
| 适用窗口 | `age_months <= OBSERVATION_AGE_CEILING`(**= 12**) |
| 对象 | 高致敏食材(`HIGH_ALLERGEN_GROUPS`,P2 已含牛奶) |
| 引入节奏 | 小月龄期间,新高致敏**一次只引入一种**;首次尝试 → 进 3 天观察期(`baby_tried_ingredients.status = observing_3d`) |
| 硬规则(活跃观察 X 时) | 当天候选食谱不得含**另一个**未尝试高致敏食材 Y(Y≠X)→ block |
| X 本身 | 允许(继续观察) |
| 放宽 | 大月龄(>12 月)或非高致敏新食材 → 不强制,仅 P2 `new_high_allergen` warn 软提示 |

**常量**(`rules_observation.py`):`OBSERVATION_AGE_CEILING = 12`。

**活跃观察判定**(`build_profile` 内计算 `observing_ingredient_id`):
```
对 baby_tried_ingredients 中 status=observing_3d 的行:
  若 (today - first_tried_date).days < 3  →  视为活跃,取其 ingredient_id
否则(已满 3 天或无 observing 行)→ observing_ingredient_id = None
```
(P3a 自己算"活跃",防状态过期;状态的写入/流转归 P4 反馈闭环。)

**规则函数:**
```python
def one_new_allergen_rule(rr: ResolvedRecipe, profile: BabyProfile) -> list[Violation]:
    if profile.age_months > OBSERVATION_AGE_CEILING:
        return []                              # 大月龄不强制
    if profile.observing_ingredient_id is None:
        return []                              # 无活跃观察
    X = profile.observing_ingredient_id
    for ing in rr.ingredients:
        if ing.allergen_group in HIGH_ALLERGEN_GROUPS \
           and ing.id not in profile.tried_ingredient_ids \
           and ing.id != X:
            return [Violation("second_new_allergen_during_observation", "block",
                              f"{ing.name}是新高致敏,观察期内一次只能引入一种")]
    return []
```

> 注:此规则与 P2 `new_high_allergen_rule`(warn)的关系 —— P2 warn 提示"新高致敏、首次少量观察 3 天";P3a 这条在**小月龄 + 活跃观察**时把"第二个新高致敏"从 warn 升级为 block。

---

## 7. 简单排序(`scoring.py`)

不做加权公式,只一个排序键(升序排,最小最优):
```python
def sort_key(recipe: Recipe, profile: BabyProfile) -> tuple:
    disliked_hit = any(t in profile.disliked_targets for t in _targets(recipe))   # 0/1,命中→下沉
    in_recent = recipe.id in profile.recent_recipe_ids                            # 0/1,近期→下沉
    liked_hit = any(t in profile.liked_targets for t in _targets(recipe))         # 0/1,命中→上浮
    return (disliked_hit, in_recent, not liked_hit)
```
`_targets(recipe)` = 食谱的食材名 + tags 集合。细粒度个性化排序(权重、营养、多样性节奏)留给 P3b LLM。

---

## 8. 流水线编排 + 缓存(`pipeline.py`)

```python
def recommend_today(session: Session, baby_id: int, date: date) -> DailyPlan:
    # ① 缓存命中
    existing = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == date)
    ).scalar_one_or_none()
    if existing is not None:
        return existing

    # ② 画像
    profile = build_profile(session, baby_id, date)
    ctx = profile.to_baby_context()

    # ③ 每餐:过滤(P2)→ 观察规则(P3a)→ 简单排序 → top-1
    meals: dict[str, dict | None] = {}
    for meal_type in (MealType.breakfast, MealType.lunch, MealType.dinner, MealType.snack):
        candidates = _recipes_of_meal(session, meal_type)           # list[(Recipe, list[Ingredient])]
        rrs = [ResolvedRecipe(r, ings) for (r, ings) in candidates]
        allowed = filter_recipes(rrs, ctx)                          # P2 硬规则
        allowed = [rr for rr in allowed if not one_new_allergen_rule(rr, profile)]  # P3a 观察规则
        allowed.sort(key=lambda rr: sort_key(rr.recipe, profile))   # 简单排序
        meals[meal_type.value] = {"recipe_id": allowed[0].recipe.id} if allowed else None

    # ④ 存缓存
    plan = DailyPlan(baby_id=baby_id, date=date, meals=meals, llm_explanation=None)
    session.add(plan)
    session.flush()
    return plan
```

- `llm_explanation=None`(LLM 解释归 P3b;`daily_plans.llm_explanation` 可空)。
- 空候选(某餐无合法食谱)→ 该餐 `None`(UI 可提示"约束太严,建议放宽忌口")。
- 缓存表 `daily_plans(baby_id,date)` 已有唯一约束(P1 `23dca74`),命中即返回,幂等。
- `_recipes_of_meal(session, meal_type)` 返回 `list[(Recipe, list[Ingredient])]`:查该餐次的 `Recipe`,再经 `RecipeIngredient.ingredient_id` 解析出每个食谱的 `Ingredient` 列表(P1 的 `RecipeIngredient` 无 `ingredient` 关系,需手动按 id 查;~15 食谱 N+1 可接受)。

---

## 9. 测试策略

**`context.py`(`tests/recommend/test_context.py`):** 建 baby + 各 profile 表数据,断言 `build_profile` 正确组装:age_months 实时算、confirmed/avoidance 分组、tried 集合、recent_recipe_ids(近 7 天)、liked/disliked、**observing_ingredient_id 活跃判定**(观察中且<3天→取;满3天→None;无观察行→None)。

**`rules_observation.py`(`test_rules_observation.py`):** 参数化:
- 大月龄(>12m)+ 活跃观察 → 不拦
- 小月龄 + 无活跃观察 → 不拦
- 小月龄 + 活跃观察 X + 食谱含另一新高致敏 Y → block
- 小月龄 + 活跃观察 X + 食谱含 X 本身 → 允许
- 小月龄 + 活跃观察 X + 食谱含已尝试的高致敏 → 允许

**`scoring.py`(`test_scoring.py`):** 排序行为:disliked 下沉、近期吃过下沉、liked 上浮(构造 3 个候选验证序)。

**`pipeline.py`(`test_pipeline.py`,集成):** 用 P2 seed loader 把 ~20 食材/~15 食谱灌入 SQLite `db_session`,建 baby + profile 数据,断言:
- `recommend_today` 返回 `DailyPlan`,4 餐各有 recipe_id(或 None)
- 每餐返回的食谱过 P2 规则(月龄/过敏合适,无红线)
- 第二次调(同 baby+date)→ 命中缓存(返回同一行,无重复插入)
- 小月龄 + 活跃观察时,结果不含"第二个新高致敏"
- 过敏宝宝的结果不含其过敏食材

---

## 10. 完成标准(Definition of Done)

- `app/recommend/{context,rules_observation,scoring,pipeline}.py` 全部实现 + 单测/集成测试绿
- `recommend_today(session, baby_id, date)` 对种子库 + 合成宝宝端到端产出合法 `DailyPlan`(每餐过 P2 + 观察规则)
- 缓存命中幂等(同 baby+date 第二次返回同一行)
- 全测试套件(P1+P2+P3a)绿
- 走 P1/P2 同款 SDD 流程,合并到 `main`

---

## 11. 给 P3b 的接口(预告,不在 P3a 实现)

P3b 会:
- 在 `pipeline` 第 ③ 步的"简单排序 top-1"处,替换为 **LLM 重排**(在 `allowed` 候选内选 + 全天搭配),填 `llm_explanation`
- 加 **规则二次守门**(LLM 输出再过 P2 + 观察规则,越界→降级到 P3a 排序 top-1)
- 实现 swap / by-ingredients 的 agentic 版(记忆 + RAG)
- 复用 P3a 的 `BabyProfile`(画像即 RAG context)+ `daily_plans` 缓存
