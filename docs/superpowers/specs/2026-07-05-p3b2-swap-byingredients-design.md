# P3b-2: swap + by-ingredients agentic 设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-05
> **依赖**:P1/P2/P3a/P3b-1 已合并 `main`。复用 P3b-1 的 `LLMService`/`MockLLMService`/`build_prompt`/`parse_response`/`guardrail`/重试一次模式,以及 P3a 的 `build_profile`/`filter_recipes`/`one_new_allergen_rule`/`sort_key`/`_recipes_of_meal`/`_MEAL_ORDER`。
> **关系**:P3b 的第二块,补齐核心闭环的"交互"环(swap + 按食材)。P3 至此完整。

---

## 1. 目标与范围

**P3b-2 目标**:在 P3b-1 的 LLM agentic 层上,补两个高频交互流程:

1. **swap("换一个")** —— 在**已生成的今日推荐**上,对某一餐用**与今日推荐完全相同的那套逻辑**重选,排除当前这道,得到一道不同的菜。
2. **by-ingredients("按我有食材做")** —— 妈妈输入手头食材,系统在**安全规则允许**的候选池内,优先用现有食材、**尽量少补买**地推荐食谱,返回排序列表。

**核心原则(承前):** 规则/红线是底线,**任何食材匹配或个性化排序都在规则允许的候选池内进行,绝不绕过安全**。LLM 失败重试一次再降级。

### 1.1 P3b-2 不做(YAGNI / 后续)

- swap 的"软负反馈写入偏好记忆" → 由 **P4 反馈闭环**负责(P3b-2 只做"换"动作,不写 preferences)
- HTTP 端点 + 鉴权 → **P4**
- by-ingredients 的"加进采购清单"动作 → P5(本期只返回"需补"提示,不生成采购单)
- 食材拍照识别 → 不做(手动输入食材名)

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **swap 逻辑** | 与 `recommend_today_ai` 同一套(画像→候选池→LLM 选→守门),只排除当前这道 | "差不多逻辑得到不同菜";复用 P3b-1 |
| **swap 前提** | 今日 plan 必须已存在;排除后该餐无其他候选→保持不变 | swap 是"在已有推荐上换" |
| **swap 持久化** | 更新 `daily_plans.meals[meal]`(写回缓存) | 换了就是今天的新选择 |
| **by-ingredients 匹配** | 安全规则先过(候选池);再按"缺失食材数"升序(尽量少补买) | 用户:"以有的为基础+尽量少买,但安全优先不破" |
| **by-ingredients 返回** | 只读排序列表 `[{recipe_id, name, missing, reason}]`,不写 plan | 浏览"我能做什么",非改今日计划 |
| **失败处理** | 重试一次(调用/解析失败)再降级,与 P3b-1 一致 | 鲁棒一致 |
| **Provider** | 复用 P3b-1 LLMService(注入) | 无新依赖 |

---

## 3. 文件结构(新增/修改,复用 P3b-1)

```
backend/app/recommend/
  ai_prompt.py        # 修改:新增 build_swap_prompt + build_by_ingredients_prompt
  ai_pipeline.py      # 修改:新增 recommend_swap_ai + recommend_by_ingredients_ai
backend/tests/recommend/
  test_ai_prompt.py       # 修改:新增 swap/by-ingredients prompt 测试
  test_ai_pipeline.py     # 修改:新增 swap/by-ingredients 集成测试
```

不新增文件 —— 两个新流程与 P3b-1 同域,放进同一组模块。**守门复用方式不同:**
- **swap** 直接复用 P3b-1 `guardrail(per_meal_picks, candidates_per_meal, ctx, profile)` —— 它是 meal-keyed 的,swap 只换一餐,正好传 `{meal: pick}` + `{meal: candidates}`。
- **by-ingredients** 返回的是跨餐 flat 排序列表(非 meal-keyed),不能直接套 `guardrail`。它用一个**池成员校验**:ranked 中每个 `recipe_id` 必须在安全候选池的 id 集合内(池已过 `filter_recipes`+观察规则,故"在池内⇒规则允许");池外的剔除。即 `[item for item in ranked if item["recipe_id"] in pool_ids]`(可再加 `is_recipe_allowed` 防御复检,廉价)。

---

## 4. swap("换一个")

### 4.1 函数
```python
def recommend_swap_ai(session, baby_id, date, meal: str, llm: LLMService,
                      exclude_recipe_id: int) -> DailyPlan
```

### 4.2 流程
```
① 取今日 plan:select daily_plans(baby_id, date);若不存在 → 先调 recommend_today_ai(session, baby_id, date, llm) 生成。
② 画像 + ctx = build_profile + to_baby_context
③ 该餐候选池:_recipes_of_meal(meal) → ResolvedRecipe → filter_recipes(ctx) → 丢 one_new_allergen_rule → sort_key 排序
   → 排除 exclude_recipe_id
④ 若排除后池空 → 返回 plan 不变(无替代可换,meals[meal] 保持)
⑤ LLM 重选:build_swap_prompt(profile, meal, candidates) → 一次调用+一次重试 → parse_response
   失败 → picks=None
⑥ guardrail(picks 或 {}, {meal: candidates}, ctx, profile) → 该餐选择(或降级到池 top-1)
⑦ plan.meals[meal] = {"recipe_id": 选中的};持久化(flush)
⑧ 返回更新后的 DailyPlan
```

### 4.3 `build_swap_prompt(profile, meal, candidates) -> list[dict]`
system:同 P3b-1(营养师+JSON 契约),但要求"为 `{meal}` 这餐从候选池里选**一道**(已排除刚被换掉的),考虑宝宝偏好/近期不重复";user:画像 + 该餐候选池(同 build_prompt 的候选条目结构)。输出 JSON:`{"choices": {meal: {"recipe_id": int, "reason": str}}, "summary": str}`(只填该餐)。

> `parse_response` 直接复用 P3b-1(已验证 schema)。

---

## 5. by-ingredients("按我有食材做")

### 5.1 函数
```python
def recommend_by_ingredients_ai(session, baby_id, user_ingredient_names: list[str],
                                llm: LLMService, meal_type: str | None = None) -> list[dict]
```
返回:`[{recipe_id, name, missing: list[str], reason: str}, ...]`(按推荐顺序)。

### 5.2 流程
```
① 画像 + ctx
② 安全候选池(安全优先,绝不破):
   遍历 meal_type 指定的餐次(或全部 4 餐):_recipes_of_meal → ResolvedRecipe → filter_recipes(ctx) → 丢 one_new_allergen_rule
   汇总成 candidates(去重 by recipe_id)
③ 对每个候选算缺失:missing = [ing.name for ing in rr.ingredients if ing.name not in user_ingredient_names_set]
   按 missing_count 升序排(尽量少补买);missing_count 相同按 sort_key
④ (软上限)丢掉 missing_count > MAX_MISSING 的候选(MAX_MISSING=3,可调常量),避免"要买一堆"
⑤ LLM 排序:build_by_ingredients_prompt(profile, candidates_with_missing) → 一次调用+一次重试 → parse_response
   失败 → picks=None → 降级:直接用 ③ 的 missing 升序作为最终序(不调 LLM)
⑥ 池成员校验(见 §3):ranked 中每个 recipe_id 必须在安全候选池 id 集合内;池外/幻觉的剔除(可加 is_recipe_allowed 防御复检)
⑦ 组装结果:[{recipe_id, name, missing, reason}](reason 来自 LLM;降级时 reason=None)
⑧ 返回列表(只读,不写 daily_plans)
```

### 5.3 `build_by_ingredients_prompt(profile, candidates_with_missing) -> list[dict]`
system:同 P3b-1 + "用户手头有食材;在候选池内**按'尽量少补买 + 适合宝宝'排序**;输出 JSON `{"ranked": [{recipe_id, reason}], "summary": str}`";user:画像 + 候选(每个带 `missing` 列表)。

### 5.4 by-ingredients 的 parse
`parse_response` 复用主体;但 by-ingredients 的 schema 是 `{"ranked": [...], "summary": str}`(非 `choices`)。新增 `parse_ranked_response(text) -> dict | None`(同 `parse_response` 的容错,校验 `ranked` 是 `list[{recipe_id: int, reason: str}]` + `summary` str)。

---

## 6. 安全保证(红线优先,用户强调)

两个流程的候选池**都先过** `filter_recipes`(P2:月龄/质地/过敏/易噎/红线)+ `one_new_allergen_rule`(P3a:小月龄高致敏一次一种)。**食材匹配/缺失排序/LLM 选择全部在规则允许的池内进行。** 即便用户"有蜂蜜/有整粒坚果",6 月宝宝也绝不会收到违规推荐 —— 食材匹配永远不绕过规则。

---

## 7. 错误处理 + 降级

- **LLM 调用/解析失败**:重试一次(与 P3b-1 同);再失败:
  - swap → guardrail 用空 picks → 该餐降级到候选池 top-1(排除当前后的最优);若池空保持不变。
  - by-ingredients → 用 missing 升序(纯规则)作为最终序,reason=None。
- **候选池空**:swap → 不变;by-ingredients → 返回空列表(UI 提示"没有合规候选")。
- **LLM 越界(选了池外/幻觉 recipe_id)**:guardrail 剔除/降级。

---

## 8. 测试策略(全 mock,不需 key)

**`ai_prompt`:**
- `build_swap_prompt`:含画像 + 该餐候选;system 要求"选一道"。
- `build_by_ingredients_prompt`:含画像 + 候选(带 missing)。
- `parse_ranked_response`:合法 ranked JSON → dict;坏 JSON/缺字段 → None。

**swap(`recommend_swap_ai`,集成,MockLLMService + seed_data):**
- 正常:返回的该餐 recipe_id ≠ exclude;在候选池内;plan.meals[meal] 已更新并持久化。
- plan 不存在 → 先生成(调 recommend_today_ai)再换。
- 排除后池空 → 该餐不变。
- LLM 失败两次 → 降级到候选池 top-1(≠ exclude)。
- 守门:LLM 返回池外 id → 降级。

**by-ingredients(`recommend_by_ingredients_ai`,集成):**
- **安全优先**:宝宝对"蛋"过敏,即使输入含蛋食材,返回结果不含蛋类食谱。
- missing 升序:构造候选,验证 missing 少的排前。
- missing 提示正确:某食谱缺"胡萝卜",结果里 missing 含"胡萝卜"。
- 软上限:missing_count > 3 的不返回。
- LLM 失败 → 降级到 missing 升序(reason=None)。
- meal_type 过滤:指定 lunch 只返回午餐候选。

---

## 9. P3b-2 完成标准(Definition of Done)

- `recommend_swap_ai` + `recommend_by_ingredients_ai` + 两个新 prompt + `parse_ranked_response` 实现 + 测试绿。
- swap:在已有 plan 上换出一道不同的(同逻辑、排除当前);池空不变;LLM 失败降级;写回缓存。
- by-ingredients:安全池内按"尽量少补买"排序;过敏食谱绝不返回(即使食材匹配);LLM 失败降级到纯 missing 排序;只读返回列表。
- 全测试套件(P1+P2+P3a+P3b-1+P3b-2)绿。
- 走 SDD,**全程 opus**;合并到 `main`。P3 至此完整。

---

## 10. 给 P4 的接口(预告)

- P4 HTTP 层:`POST /api/recommend/swap` → `recommend_swap_ai`;`POST /api/recommend/by-ingredients` → `recommend_by_ingredients_ai`;注入生产 `LLMService`(OpenAICompatAdapter 包 RecorderLLMService)。
- swap 的软负反馈:P4 在 swap 时可写一条 `baby_preferences`(对该食谱/食材轻微 dislike),闭环记忆。
