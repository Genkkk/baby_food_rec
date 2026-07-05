# P3b-2: swap + by-ingredients agentic 设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-05
> **依赖**:P1/P2/P3a/P3b-1 已合并 `main`。复用 P3b-1 的 `LLMService`/`build_prompt`/`parse_response`/`guardrail`/重试一次模式,以及 P3a 的 `build_profile`/`filter_recipes`/`one_new_allergen_rule`/`sort_key`/`_recipes_of_meal`/`_MEAL_ORDER`。
> **关系**:P3 的第二块,补齐核心闭环的"交互"环。P3 至此完整。

---

## 1. 目标与范围

**核心洞察(统一模型):** 初始推荐 / swap / by-ingredients **本质都是同一件事** —— "对某一餐推荐一道 → 直接成为今天的食谱"。三者结构相同(per-meal 选一道 + 写 `daily_plans.meals[meal]`),只是**候选池的构造方式不同**:

| 流程 | 候选池构造 | 写 plan? |
|---|---|---|
| 初始推荐(P3b-1 `recommend_today_ai`) | 全 4 餐,规则池 + 排序 | 写(4 餐) |
| **swap(P3b-2)** | 某餐规则池,**排除当前这道** | 写(该餐) |
| **by-ingredients(P3b-2)** | 某餐规则池,**按食材匹配 + 尽量少补买** | 写(该餐) |

"同意"= 用户点了该动作(不满意可再 swap / 再按食材);后端直接写,无需单独 confirm 端点。

**核心原则(承前):** 规则/红线是底线,**任何食材匹配或个性化都在规则允许的候选池内进行,绝不绕过安全**。LLM 失败重试一次再降级。

### 1.1 P3b-2 不做(YAGNI / 后续)

- swap 的"软负反馈写入偏好记忆" → **P4 反馈闭环**(P3b-2 只做"换")
- HTTP 端点 + 鉴权 → **P4**
- "加进采购清单"动作 → P5(P3b-2 只返回"还需补买"提示)
- 食材拍照识别 → 不做(手动输入)

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **统一模型** | 三流程都是 per-meal 选一道 + 写 plan[meal] | 用户:"本质都是推荐,同意后成为今天的食谱" |
| **写 plan 语义** | 直接写(A 方案);"同意"= 调用动作 | 与现有 initial/swap 一致;最简 |
| **swap 逻辑** | 与 initial 同一套(画像→候选池→LLM 选→守门),排除当前 | "差不多逻辑得到不同菜" |
| **swap 前提** | 今日 plan 必须已存在;排除后该餐无其他候选→保持不变 | swap 是"在已有推荐上换" |
| **by-ingredients 匹配** | 规则先过;再按"缺失食材数"升序(尽量少补买);软上限 missing≤3 | 用户:"以有的为基础+尽量少买,安全优先不破" |
| **by-ingredients 返回** | 写 plan[meal],返回 `(DailyPlan, missing: list[str])` | 同 swap 写 plan;额外返回"还需补买"给 UI |
| **守门复用** | swap + by-ingredients 都直接复用 P3b-1 meal-keyed `guardrail` | 两者都是 per-meal 选一道,结构相同 |
| **parse 复用** | 都复用 P3b-1 `parse_response`(choices schema) | 输出同为"为某餐选一道" |
| **失败处理** | 重试一次(调用/解析失败)再降级,与 P3b-1 一致 | 鲁棒一致 |

---

## 3. 文件结构(修改,复用 P3b-1)

```
backend/app/recommend/
  ai_prompt.py        # 修改:新增 build_swap_prompt + build_by_ingredients_prompt
  ai_pipeline.py      # 修改:新增 recommend_swap_ai + recommend_by_ingredients_ai
backend/tests/recommend/
  test_ai_prompt.py       # 修改:新增 swap/by-ingredients prompt 测试
  test_ai_pipeline.py     # 修改:新增 swap/by-ingredients 集成测试
```

不新增文件、不新增 parse 函数。两个新 prompt 与 P3b-1 `build_prompt` 同结构(system+user;输出 `{"choices": {meal: {recipe_id, reason}}, "summary"}`),`parse_response` + `guardrail` 直接复用。

---

## 4. swap("换一个")

### 4.1 函数
```python
def recommend_swap_ai(session, baby_id, date, meal: str, llm: LLMService,
                      exclude_recipe_id: int) -> DailyPlan
```

### 4.2 流程
```
① 取今日 plan:select daily_plans(baby_id, date);若不存在 → 先 recommend_today_ai(session, baby_id, date, llm) 兜底生成。
② 画像 + ctx
③ 该餐候选池:_recipes_of_meal(meal) → ResolvedRecipe → filter_recipes(ctx) → 丢 one_new_allergen_rule → sort_key 排序
   → 排除 exclude_recipe_id
④ 若排除后池空 → 返回 plan 不变(无替代可换)
⑤ LLM 重选:build_swap_prompt(profile, meal, candidates) → 一次调用+一次重试 → parse_response
   两试失败 → picks=None
⑥ guardrail(picks 或 {}, {meal: candidates}, ctx, profile) → 该餐选择(或降级到池 top-1)
⑦ plan.meals[meal] = {"recipe_id": 选中的};flush 持久化
⑧ 返回更新后的 DailyPlan
```

### 4.3 `build_swap_prompt(profile, meal, candidates) -> list[dict]`
system:P3b-1 营养师 + JSON 契约 + "为 `{meal}` 从候选池里选**一道**(已排除刚被换掉的),考虑宝宝偏好/近期不重复";user:画像 + 该餐候选池。输出 `{"choices": {meal: {recipe_id, reason}}, "summary"}`。

---

## 5. by-ingredients("按我有食材做")

### 5.1 函数
```python
def recommend_by_ingredients_ai(session, baby_id, date, meal: str,
                                user_ingredient_names: list[str], llm: LLMService
                                ) -> tuple[DailyPlan, list[str]]
```
返回:`(更新后的 DailyPlan, 该餐选中食谱的 missing 食材名列表)`。

### 5.2 流程
```
① 取今日 plan(同 swap:不存在先 recommend_today_ai 兜底)
② 画像 + ctx
③ 安全候选池(安全优先,绝不破):
   _recipes_of_meal(meal) → ResolvedRecipe → filter_recipes(ctx) → 丢 one_new_allergen_rule
④ 食材匹配 + 尽量少补买:
   对每个候选算 missing = [ing.name for ing in rr.ingredients if ing.name not in user_ingredient_names_set]
   丢掉 missing_count > MAX_MISSING(MAX_MISSING=3,可调常量)
   按 missing_count 升序排(尽量少补买);同 count 按 sort_key
   → 这是给 LLM 的候选(已带 missing 信息)
⑤ 若池空 → 返回 (plan 不变, [])(没有合规且食材可及的候选)
⑥ LLM 选:build_by_ingredients_prompt(profile, meal, candidates_with_missing) → 一次调用+一次重试 → parse_response
   两试失败 → picks=None
⑦ guardrail(picks 或 {}, {meal: candidates}, ctx, profile) → 该餐选择(或降级到 missing 最少的 top-1)
⑧ plan.meals[meal] = {"recipe_id": 选中的};flush 持久化
⑨ 算选中食谱的 missing 列表(对该食谱重新算 ingredient 名 − user 集合)
⑩ 返回 (DailyPlan, missing)
```

### 5.3 `build_by_ingredients_prompt(profile, meal, candidates_with_missing) -> list[dict]`
system:P3b-1 营养师 + JSON 契约 + "用户手头有食材;为 `{meal}` 从候选池里选**一道**,优先'尽量少补买 + 适合宝宝'";user:画像 + 该餐候选(每个带 `missing` 列表 + recipe_id/name/tags/ingredients)。输出 `{"choices": {meal: {recipe_id, reason}}, "summary"}`(reason 可点明"还差 X,但很适合")。

> `parse_response` + `guardrail` 直接复用 P3b-1(同为 per-meal 选一道 schema)。

---

## 6. 安全保证(红线优先,用户强调)

两个流程的候选池**都先过** `filter_recipes`(P2:月龄/质地/过敏/易噎/红线)+ `one_new_allergen_rule`(P3a:小月龄高致敏一次一种)。**食材匹配/缺失排序/LLM 选择全部在规则允许的池内进行。** 即便用户"有蜂蜜/有整粒坚果",6 月宝宝也绝不会收到违规推荐 —— 食材匹配永远不绕过规则。

---

## 7. 错误处理 + 降级

- **LLM 调用/解析失败**:重试一次(与 P3b-1 同);再失败:
  - swap → guardrail 用空 picks → 该餐降级到候选池 top-1(排除当前后的最优);池空保持不变。
  - by-ingredients → guardrail 用空 picks → 该餐降级到 missing 最少的 top-1;missing 仍照常返回;池空返回 (plan 不变, [])。
- **候选池空**:swap → 不变;by-ingredients → (不变, [])。
- **LLM 越界(选了池外/幻觉 recipe_id)**:guardrail 降级到池 top-1。

---

## 8. 测试策略(全 mock,不需 key)

**`ai_prompt`:**
- `build_swap_prompt`:含画像 + 该餐候选;system 要求"选一道"。
- `build_by_ingredients_prompt`:含画像 + 候选(带 missing)。

**swap(`recommend_swap_ai`,集成,MockLLMService + seed_data):**
- 正常:返回的 plan.meals[meal] recipe_id ≠ exclude;在候选池内;已持久化。
- plan 不存在 → 先兜底生成再换。
- 排除后池空 → 该餐不变。
- LLM 失败两次 → 降级到候选池 top-1(≠ exclude)。
- 守门:LLM 返回池外 id → 降级。

**by-ingredients(`recommend_by_ingredients_ai`,集成):**
- **安全优先**:宝宝对"蛋"过敏,即使输入含蛋食材,写入的该餐也不含蛋类食谱。
- 写入:plan.meals[meal] 被更新为食材匹配的最优解;返回的 missing 正确。
- missing 升序:LLM 失败降级时,该餐落在 missing 最少的候选。
- 软上限:missing_count > 3 的候选不被选(构造一个全缺 4 样的食谱,验证它不会被写)。
- 池空(无合规且可及候选)→ plan 不变,返回 missing=[]。

---

## 9. P3b-2 完成标准(Definition of Done)

- `recommend_swap_ai` + `recommend_by_ingredients_ai` + 两个新 prompt 实现 + 测试绿。
- swap:在已有 plan 上换出一道不同的(同逻辑、排除当前);池空不变;LLM 失败降级;写回缓存。
- by-ingredients:安全池内按"尽量少补买"选一道写入 plan[meal];过敏食谱绝不写入(即使食材匹配);LLM 失败降级到 missing 最少;返回 (plan, missing)。
- `parse_response` + `guardrail` 复用(无新 parse)。
- 全测试套件(P1+P2+P3a+P3b-1+P3b-2)绿。
- 走 SDD,**全程 opus**;合并到 `main`。P3 至此完整。

---

## 10. 给 P4 的接口(预告)

- P4 HTTP 层:`POST /api/recommend/swap` → `recommend_swap_ai`;`POST /api/recommend/by-ingredients` → `recommend_by_ingredients_ai`;注入生产 `LLMService`。
- 三个 recommend 端点(initial/swap/by-ingredients)都直接写 plan;UI 层"同意"= 调用。
- swap 软负反馈:P4 在 swap 时可写一条 `baby_preferences`(对该食谱/食材轻微 dislike),闭环记忆。
- by-ingredients 返回的 missing:UI 显示"已加入今日{meal};还需补买:{missing}"。
