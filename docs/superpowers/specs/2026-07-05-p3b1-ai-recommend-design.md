# P3b-1: 每日 AI 推荐(LLM agentic 层)设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-05
> **依赖**:P1(模型/表/alembic)、P2(规则引擎 `filter_recipes`/`HIGH_ALLERGEN_GROUPS`)、P3a(`BabyProfile`/`build_profile`/`one_new_allergen_rule`/`sort_key`/`_recipes_of_meal`)已合并 `main`。
> **关系**:P3b 拆为 P3b-1(本文,每日 AI 推荐)+ P3b-2(swap/by-ingredients agentic,后续)。

---

## 1. 目标与范围

**P3b-1 目标**:在 P3a 规则版之上加一层 **单次 RAG LLM** —— 把宝宝画像 + 各餐候选池 + 历史(P1 表)组装进一次 prompt,LLM 在候选池内排序 + 给出自然语言解释,经规则二次守门后写入 `daily_plans.llm_explanation`。LLM 失败时**重试一次**再降级到 P3a 排序 top-1。

**核心原则(承 P3a):** 规则是底线,LLM 做个性化增强;LLM 永远在 P3a 候选池内选,不能凭空造;守门兜底;推荐永不因 LLM 挂而挂。

### 1.1 P3b-1 不做(YAGNI / 后续)

- swap("换一个")、by-ingredients("按我有食材")的 agentic 版 → **P3b-2**
- 多步工具 agent / 自主检索循环 → 本期不做(单次 RAG 已够;数据小)
- 新增"记忆表"/LLM 周期总结 → 不做(记忆直接复用 P1 `baby_preferences`+`meal_feedback`)
- HTTP 端点 + 鉴权 → **P4**

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **agent 形态** | 单次 RAG(一次调用,全上下文进 prompt) | 数据小(15 食谱+1 画像);多步工具 agent 过度 |
| **LLM 开发策略** | mock-first + record/replay | 不需 key 即可开发/测试;真实 provider 藏在接口后 |
| **记忆** | 复用 P1 表(preferences + meal_feedback) | 最简,无新表 |
| **失败处理** | 重试一次(调用失败 + 解析失败)再降级 | 鲁棒;避免偶发抖动直接降级 |
| **守门** | AI 每个选择过 P2 `filter_recipes`+P3a 观察规则,越界→该餐降级 top-1 | spec §6④;安全兜底 |
| **输出格式** | 结构化 JSON(`choices`+`summary`) | 可靠解析 + 守门 |
| **与 P3a 关系** | 新增 `recommend_today_ai`,不改 P3a `recommend_today` | P3a 保持纯规则/快/可作降级;P3b 层叠其上 |
| **Provider** | OpenAI 兼容单适配器,env 配 base_url/key/model | GLM/Qwen/DeepSeek 都 OpenAI 兼容,一个适配器通吃 |

---

## 3. 文件结构(新增,复用 P1/P2/P3a)

```
backend/app/llm/
  __init__.py
  service.py         # LLMService 协议 + LLMError
  mock.py            # MockLLMService(确定性脚本响应)
  recorder.py        # RecorderLLMService(record/replay 真实响应,off/record/replay 三态)
  openai_adapter.py  # OpenAICompatAdapter(base_url/key/model env;GLM/Qwen/DeepSeek)
backend/app/recommend/
  ai_prompt.py       # build_prompt(profile, candidates_per_meal) -> messages; parse_response(text) -> dict|None
  guardrail.py       # guardrail(per_meal_picks, candidates_per_meal, ctx, profile) -> 每餐 validated|degraded
  ai_pipeline.py     # recommend_today_ai(session, baby_id, today, llm) -> DailyPlan
```

每个文件单一职责:`service.py` 只定义协议;`mock.py`/`recorder.py`/`openai_adapter.py` 各一种实现;`ai_prompt.py` 只管 prompt 组装与解析;`guardrail.py` 只管守门;`ai_pipeline.py` 只管编排。

---

## 4. LLM Service(`app/llm/`)

### 4.1 协议(`service.py`)
```python
class LLMError(RuntimeError):
    """LLM 调用失败(网络/超时/API 错)。"""

class LLMService(Protocol):
    def call(self, messages: list[dict]) -> str:
        """同步调用,返回模型输出文本。失败抛 LLMError。"""
```

### 4.2 Mock(`mock.py`)
`MockLLMService(response_map | response_fn)` —— 确定性:
- 按 prompt 哈希(或调用方传入的 key)返回脚本响应;或单条固定响应。
- 用于所有单测/集成测试,**永不联网**。

### 4.3 Recorder(`recorder.py`)
`RecorderLLMService(real: LLMService, mode, fixture_dir)`:
- `mode="off"`:透传 `real`。
- `mode="record"`:调 `real`,把 `(prompt_hash → response)` 写入 `fixture_dir` 的 JSON 文件;返回响应。
- `mode="replay"`:按 `prompt_hash` 返回 fixture(缺失则抛错,提示需先 record)。
- 用于"真实 LLM 回归测试":**一次性手动 record**(需 key),之后 replay 不联网。

### 4.4 OpenAI 兼容适配器(`openai_adapter.py`)
`OpenAICompatAdapter(base_url, api_key, model)` —— 调 `/chat/completions`(OpenAI 兼容)。GLM(`/api/llm-api`兼容)、Qwen、DeepSeek 均可用,仅 `base_url`/`model` 不同。失败(网络/非 200/超时)抛 `LLMError`。**不在适配器内重试**(重试在 pipeline 层,避免双重)。
- 配置(env,`app/config.py` 新增):`LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`。默认值给 DeepSeek(`https://api.deepseek.com` / `deepseek-chat`),部署时可换。
- 用 `httpx`(已在依赖)同步客户端;超时 30s。

---

## 5. Prompt + 解析(`ai_prompt.py`)

### 5.1 `build_prompt(profile, candidates_per_meal) -> list[dict]`
组装 system + user 消息(中文),注入:
- 宝宝画像:月龄、过敏/忌口、已尝试食材、观察中的高致敏食材、近期 7 天吃过/拒绝的、喜好厌恶(来自 P1 表)。
- 各餐候选池:`{breakfast: [{id,name,tags,含新高致敏?}, ...], ...}`(只放候选池内食谱,已过 P2+观察规则;保留 `sort_key` 序作弱提示)。
- 输出契约:**只能从候选池的 recipe_id 里选**;严格输出 JSON `{"choices": {meal: {"recipe_id": int, "reason": str}}, "summary": str}`;reason 简短(≤30字),结合画像(为何适合这个宝宝);summary 一句话全天搭配思路。

### 5.2 `parse_response(text: str) -> dict | None`
从模型输出里抽取 JSON(容忍前后多余文本/```json 围栏);校验 schema:`choices` 是 dict,每 meal 的 `recipe_id` 是 int、`reason` 是 str,`summary` 是 str。任何不符 → 返回 `None`(交由 pipeline 重试/降级)。**不在此处校验 recipe_id 是否在候选池内**(那是守门的职责)。

---

## 6. 守门(`guardrail.py`)

```python
def guardrail(per_meal_picks, candidates_per_meal, ctx, profile) -> dict[meal, {"recipe_id": int, "reason": str|None, "degraded": bool}]:
    # 对每个 meal 的 AI 选择:
    #   1. recipe_id 必须在该餐候选池内(LLM 不能凭空造/跨餐)
    #   2. 该食谱过 P2 filter_recipes + P3a one_new_allergen_rule(二次校验,防任何漂移)
    #   通过 → {recipe_id, reason, degraded=False}
    #   否则 → 降级:取该餐候选池 sort_key top-1;reason=None;degraded=True
    #   候选池空 → meal=None
```
> 守门 = spec §6④。LLM 越界(幻觉 recipe_id、跨餐选、或选了规则上不该选的)→ 该餐降级。

---

## 7. AI 流水线(`ai_pipeline.py`)

```python
def recommend_today_ai(session, baby_id, today, llm: LLMService) -> DailyPlan:
    # ① 缓存:AI 已算过?
    existing = select(DailyPlan).where(baby_id, today).scalar_one_or_none()
    if existing is not None and existing.llm_explanation is not None:
        return existing

    # ② 画像 + 候选池(复用 P3a)
    profile = build_profile(session, baby_id, today)
    ctx = profile.to_baby_context()
    candidates_per_meal = {}   # meal -> list[ResolvedRecipe](已过 filter_recipes + 观察规则,按 sort_key 排序)
    for meal_type in _MEAL_ORDER:
        rrs = [ResolvedRecipe(r, ings) for (r, ings) in _recipes_of_meal(session, meal_type)]
        allowed = filter_recipes(rrs, ctx)
        allowed = [rr for rr in allowed if not one_new_allergen_rule(rr, profile)]
        allowed.sort(key=lambda rr: sort_key(rr, profile))
        candidates_per_meal[meal_type.value] = allowed

    # ③ 一次调用 + 一次重试(调用失败 LLMError / 解析失败 None)
    picks = None
    for attempt in (1, 2):
        try:
            raw = llm.call(build_prompt(profile, candidates_per_meal))
            picks = parse_response(raw)
            if picks is not None:
                break
        except LLMError:
            continue
    # picks 为 None → 全部降级(交给守门统一处理:无 picks 时每餐直接 top-1)

    # ④ 守门:把 picks 的每餐选择过规则;越界/缺失 → 该餐降级 top-1
    resolved = guardrail(picks or {}, candidates_per_meal, ctx, profile)

    # ⑤ 组装 + upsert
    meals = {}
    for meal, res in resolved.items():
        meals[meal] = {"recipe_id": res["recipe_id"]} if res["recipe_id"] is not None else None
    summary = (picks or {}).get("summary") if picks else None
    # degraded 餐的 per-meal reason 可丢;summary 仅在 picks 成功时保留

    if existing is not None:
        existing.meals = meals
        existing.llm_explanation = summary
        plan = existing
    else:
        plan = DailyPlan(baby_id=baby_id, date=today, meals=meals, llm_explanation=summary)
        session.add(plan)
    session.flush()
    return plan
```

**降级语义:** LLM 两次都失败 → `picks=None` → 守门把每餐都降级到候选池 top-1 → 结果等同 P3a 规则版(但 `llm_explanation=None`)。即"AI 推荐"在 LLM 不可用时退化为 P3a 行为。

**缓存语义:** `daily_plans.llm_explanation` 非空 = AI 已算(命中直接返回);为空 = 仅规则(P3a 留下);AI 版会覆盖升级该行。唯一约束 `(baby_id, date)`(P1 已建)保证幂等 upsert。

---

## 8. 测试策略(全 mock,不需 key)

**`app/llm`:**
- `MockLLMService`:返回脚本响应;按 key 命中。
- `RecorderLLMService`:off 透传;record 写 fixture;replay 读 fixture(缺失抛错)。用 fake real 验证 record/replay 行为。
- `OpenAICompatAdapter`:用 `httpx.MockTransport` 模拟成功(返回文本)与失败(超时/500 → 抛 `LLMError`);不联网。
- `parse_response`:合法 JSON(含 ```json 围栏)→ dict;缺字段/坏 JSON → None。

**`guardrail`:** 候选内+合法 → keep reason;超候选/跨餐 → 降级 top-1;P2 违规(注入一个候选外或违规)→ 降级;候选池空 → None。

**`ai_pipeline`(集成,MockLLMService):**
- 正常:mock 返回合法 choices → DailyPlan 各餐 = AI 选,llm_explanation=summary,均在候选池内。
- LLM 失败:mock 抛 `LLMError` 两次 → 降级到各餐 top-1,llm_explanation=None。
- 重试生效:mock 第一次抛 `LLMError`、第二次成功 → 用第二次结果(证明重试一次)。
- 解析失败:mock 第一次返回坏 JSON、第二次合法 → 用第二次。
- 守门降级:mock 返回一个候选外的 recipe_id → 该餐降级 top-1。
- 缓存:已有 `llm_explanation` 非空行 → 直接返回不重算;已有空行 → 覆盖升级。

**`build_prompt`:** 消息含画像 + 各餐候选池;候选池 recipe_id 集合正确(不含 P2/观察规则淘汰的)。

---

## 9. P3b-1 完成标准(Definition of Done)

- `app/llm/{service,mock,recorder,openai_adapter}.py` + `app/recommend/{ai_prompt,guardrail,ai_pipeline}.py` 全部实现 + 测试绿。
- `recommend_today_ai(session, baby_id, today, llm)` 用 MockLLMService 端到端产出合法 `DailyPlan`(各餐在候选池内、过规则、带 `llm_explanation`)。
- LLM 失败重试一次,再失败降级到 P3a top-1(不抛异常)。
- 守门把越界选择降级。
- 全测试套件(P1+P2+P3a+P3b-1)绿。
- 走 SDD 流程,**核心子 agent 全程 opus**;合并到 `main`。

---

## 10. 给 P3b-2 / P4 的接口(预告)

- **P3b-2** 在 `recommend_today_ai` 旁加 `recommend_swap_ai` / `recommend_by_ingredients_ai`,复用 `build_prompt`/`guardrail`/LLM Service。
- **P4** HTTP 层调 `recommend_today_ai`(注入生产 LLMService = OpenAICompatAdapter 包 RecorderLLMService);内部失败自动降级,前端无感。
