# P5b: 今日推荐 + 反馈 设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-07
> **依赖**:P1–P4b 后端完整(14 端点,198 测试);P5a 前端地基(Next 16 + 暖色设计系统 + Auth + API client + 响应式 shell,已合并 `main`)。
> **关系**:P5 = P5a(地基,✅)+ **P5b(本文)** + P5c(宝宝档案 + 按食材找)。

---

## 1. 目标与范围

**P5b 目标**:把今日推荐页从占位填成真实内容,跑通「看推荐 → 换一个 → 吃完反馈 → 写入记忆」的核心闭环,并用**真实 DeepSeek** 驱动推荐(不再走 mock)。

### 1.1 P5b 交付
1. **后端 - 真实 LLM**:`get_llm_service()` 接真实 DeepSeek(`OpenAICompatAdapter`),app 路径不再有 mock;真实 prompt(`ai_prompt.py`)真发。
2. **后端 - credit 扣除机制**:LLM 调用捕获 token 用量,按费率折算 credit,每次**成功**调用写入 `credit_ledger`(user/scenario/model/tokens/credits/time)——为以后用户计费留好数据底座(余额/配额/赠卡 enforcement 留给计费阶段)。
3. **后端 - 食谱摘要**:推荐响应(`/today`、`/swap`、`/by-ingredients`)每餐带食谱摘要,够前端卡片显示。
4. **后端 - 测试层重构**:`MockLLMService` → 重命名 `ScriptedLLM`;`LLMService.call()` 改返回 `LLMResult{content, usage}`(携带 token 用量,供 credit 扣除);`RecorderLLMService` 录制/回放 content+usage;加 `@pytest.mark.live` smoke(CI 跳过)。
5. **前端 - 今日推荐页**:4 餐(早/午/晚/加餐)卡片(菜名 + AI 搭配理由 + 换一个 + 反馈入口)+ 加载/出错/空态。
6. **前端 - 换一个**:点「🔁换一个」→ 该餐卡片原地切换 + 刷新 AI 解释。
7. **前端 - 每餐反馈**:底部 sheet(吃了没 / 爱不爱 / 备注)→ `POST /api/feedback` → 「✓ 已记录」+ tried_new 提示。
8. **响应式**:手机单列 + 桌面 2×2 网格(复用 P5a shell)。

### 1.2 P5b 不做(YAGNI / 后移)
- **「做法」(食谱步骤/份量详情页)** → 之后(届时再加 `GET /api/recipes/{id}` + steps/portions)。
- **🆕 新食材标记** → fast-follow(需后端额外带出 `new_ingredients` 字段,现在不做)。
- **每餐单独 LLM 解释** → P5b 用整页 `llm_explanation`;每餐细分以后。
- **按食材找 / 宝宝档案页** → P5c。
- **反馈汇总视图 / 历史记录页** → 不做(反馈就地每餐)。

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **LLM** | 真实 DeepSeek(`OpenAICompatAdapter`),app 路径无 mock | 用户明确:真实模型 + 真实 prompt 真用;当前 `MockLLMService([])` 永远失败→降级,prompt 从未真发 |
| **LLM key** | `backend/.env`(`LLM_API_KEY`,gitignored) | 已配置 + 验证有效;绝不入库 |
| **LLM 调用契约** | `call(messages) -> LLMResult{content, usage}`;`MockLLMService`→`ScriptedLLM`;正常路径 RecorderLLMService 回放真实响应;`@live` smoke 真连 | 守门/解析边界无法用真 DeepSeek 测;`usage` 携带 token 供 credit 扣除 |
| **credit 扣除** | 每次成功 LLM 调用写 `credit_ledger`(per-user token/credit/scenario);余额/配额/enforcement 留计费阶段 | 用户要"方便以后计费";底座先留好,YAGNI 不做 enforcement |
| **食谱摘要交付** | 内联进推荐响应(非独立端点) | P5b 只需菜名;一次请求拿全,无 N+1;独立 `GET /api/recipes/{id}` 等「做法/浏览」(P5c+)再加 |
| **反馈 UX** | 每餐就地 bottom sheet | 反馈本质是针对某餐;不入独立页 |
| **AI 解释** | 整页 `llm_explanation`(P5b) | 后端只产一条整页解释;每餐细分后置 |

---

## 3. 后端改动

### 3.1 真实 DeepSeek 接入(`app/routers/recommend.py`)
```python
# 之前: app 路径硬编码 mock(永远失败→降级)
_mock_llm = MockLLMService([])
def get_llm_service() -> LLMService:
    return _mock_llm

# 之后: 有 key → 真实 DeepSeek;无 key → ScriptedLLM([])(降级,仅 dev/无 key 兜底)
def get_llm_service() -> LLMService:
    if settings.llm_api_key:
        return OpenAICompatAdapter(settings.llm_base_url, settings.llm_api_key, settings.llm_model)
    return ScriptedLLM([])  # 无 key 兜底:永远失败 → 规则降级
```
- 测试用 `dependency_overrides[get_llm_service]` 注入替身,不受影响。
- OpenAICompatAdapter 已有:`call(messages)` 真发 `/chat/completions`,真解析。prompt 由 `ai_prompt.py` 真实构造(已 P3b 测)。

### 3.2 食谱摘要进推荐响应
**契约变更**(向后兼容,只加字段):
```jsonc
// GET /api/recommend/today  &  POST /api/recommend/swap
{
  "meals": {
    "breakfast": {                      // null 表示该餐无推荐
      "recipe_id": 12,
      "name": "蛋黄米粉糊",
      "texture": "泥",                  // 枚举:泥/糊/粗颗粒/小块
      "prep_min": 5,
      "cook_min": 10,
      "tags": ["补铁", "易消化"]
    },
    "lunch": { ... }, "dinner": { ... }, "snack": { ... }
  },
  "llm_explanation": "今天以补铁和维C搭配为主……"
}
// POST /api/recommend/by-ingredients 同上 + "missing": ["西红柿"]
```
- 不含 `meal_type`(与 meal key 重复)、不含 `steps`/`portions_by_age`/`nutrition`(那是「做法」)。
- 实现方向(细节见 plan):推荐流水线仍返回 recipe_id;路由层用一个 helper 按 recipe_id 批量查 `recipes` 表组装摘要。流水线保持纯计算。

### 3.3 测试层重构
- **重命名** `app/llm/mock.py::MockLLMService` → `app/llm/scripted.py::ScriptedLLM`(语义:脚本化测试夹具,非假 DeepSeek)。更新所有引用(`recommend.py`、`tests/recommend/test_ai_pipeline.py`、`tests/routers/test_recommend_routes.py`、`tests/llm/test_mock.py`→`test_scripted.py`、`tests/llm/test_recorder.py`)。
- **正常路径用 RecorderLLMService 回放**:为 today/swap/by-ingredients 的 happy path 录制真实 DeepSeek 响应(keyed by prompt hash),提交为 test fixture;路由/pipeline happy-path 测试注入 `RecorderLLMService(mode="replay")`。
- **录制方式**:dev 跑一次 `RecorderLLMService(OpenAICompatAdapter(...), mode="record", fixture_dir=tests/fixtures/llm/)`,真连 DeepSeek 生成 fixture(需 seed 数据 + 一个 baby profile)。
- **`@live` smoke 测试**:`tests/` 下加 `@pytest.mark.live` 标记的真连 DeepSeek 端到端测试(默认 `pytest` 不跑,`pytest -m live` 才跑);CI 不跑。用于验证 prompt+真模型+guardrail 真实可用 + 定期重录 fixture 防漂移。
- **守门/解析边界** 仍用 `ScriptedLLM`(脚本化非法/畸形响应)——这些 case 真模型测不了。

### 3.4 credit 扣除机制(为以后计费留底座)

**数据模型**(新表 + alembic migration):
```
credit_ledger
  id            PK
  user_id       FK→users
  baby_id       FK→babies, nullable
  scenario      str   (today | swap | by_ingredients)
  model         str   (deepseek-chat / …)
  prompt_tokens        int
  completion_tokens    int
  total_tokens         int
  credits              Numeric   (本次扣除,由 usage 折算)
  created_at   datetime (默认 now)
```
每次**成功** LLM 调用 → 1 行(一条扣除记录,append-only)。

**用量捕获**:`LLMService.call()` 改返回 `LLMResult{content: str, usage: LLMUsage | None}`,`LLMUsage = {prompt_tokens, completion_tokens, total_tokens}`。
- `OpenAICompatAdapter`:从 DeepSeek 响应 `usage` 解析,返回真实 usage。
- `ScriptedLLM`:`usage=None`(边界测试不关心用量)。
- `RecorderLLMService`:录制 + 回放 content **和** usage(replay 也带真实用量)。

**credit 折算**:`compute_credits(usage, model) -> Decimal`,按可配置费率(默认输出 token 权重高于输入,近似真实 LLM 定价;费率在 `config.py`,可调)。

**扣除记录**:推荐路由(today/swap/by-ingredients)在 LLM 成功调用后,调 `record_credit_deduction(session, user_id, baby_id, scenario, model, usage)` 写一行 ledger。**best-effort**:记录失败仅记日志,不阻塞推荐(用户已拿到推荐,漏记一次扣费可接受)。**降级路径**(LLM 失败→规则)不扣(没消费 token)。

**P5b 不做**(留给计费阶段):用户余额表、配额 enforcement(余额不足拦截)、赠送/订阅/套餐、¥ 成本结算。`credit_ledger` 已足够支撑(按 user 聚合即得消耗)。

### 3.5 后端测试
- `get_llm_service` 选择逻辑(key 有→Adapter,无→ScriptedLLM)单测。
- `LLMResult` 用量捕获:Adapter 解析 usage(用 httpx mock transport 注入含 usage 的响应);ScriptedLLM usage=None;Recorder 录/放 usage。
- `compute_credits` 折算单测(含输出权重)。
- `record_credit_deduction`:成功 LLM 调用后写一行;降级路径不写。
- 推荐响应含食谱摘要字段断言(更新 `tests/routers/test_recommend_routes.py`)。
- ScriptedLLM 边界用例原样保留(只改名 + `call()`→`LLMResult`,pipeline 读 `.content`)。
- RecorderLLMService replay happy-path(用录制的 fixture)。
- `@live` smoke(默认 skip)。
- 现有 198 测试不破坏(改名 + 加字段 + `call()` 返回值变更兼容)。

---

## 4. 今日推荐页(前端)

### 4.1 数据流
- 进入 `/` → `api.getToday()` → 渲染 4 餐卡片 + AI 解释。
- `llm_explanation` 展示为页头「💡 AI 搭配理由」。

### 4.2 状态
- **加载**:暖色 spinner(复用 P5a `LoadingSpinner`)。
- **出错**:`ApiError` → 「加载失败,重试」按钮(重 fetch)。
- **空**(所有餐都 null / 拿不到):「暂无推荐,稍后再试」。
- **某餐 null**:该餐卡片显示「今日暂无推荐」占位,不阻塞其它餐。

### 4.3 换一个(原地,低摩擦)
- 点「🔁换一个」→ 该餐按钮转小 spinner + 禁用 → `api.swap(meal, exclude_recipe_id)` → 用返回 plan 中该餐的新摘要**原地替换卡片**(菜名/texture/时间/tags)+ 刷新整页 AI 解释。
- 失败:该餐 toast「换一个失败,重试」,卡片不变。

---

## 5. 反馈(每餐,就地)

### 5.1 入口
每餐卡片「📝反馈」按钮(未反馈态)。已反馈 → 「✓ 已记录」(可点「修改」重改)。

### 5.2 反馈 sheet
点「📝反馈」→ 底部 sheet(手机)/ 居中弹窗(桌面):
- **吃了没?** 吃了 / 吃了一些 / 没吃 → `status: ate | partially | refused`
- **爱不爱?** 爱吃 / 一般 / 不爱 → `rating: love | ok | dislike`
- **备注**(可选):一句话 textarea → `note`
- **提交** → `api.feedback({recipe_id, status, rating, note})`

### 5.3 提交后
- 成功:卡片 → 「✓ 已记录」;toast 展示后端返回 `tried_new`(「🍽 首次尝试: 西兰花」)。
- 失败:toast「提交失败,重试」,sheet 不关。
- 「已记录」为**前端会话态**:本会话内记忆(避免重复提交),刷新后重置。后端 `/today` 不返回每餐反馈状态,故 P5b 不做跨会话「已反馈」标记(fast-follow:加查询则可持久化)。

---

## 6. 响应式

复用 P5a shell(`(app)/layout.tsx`:手机底部导航 / 桌面顶部导航):
- **手机**(`<md`):4 餐纵向单列堆叠;反馈 bottom sheet。
- **桌面**(`md+`):4 餐 `max-w-5xl` 内 **2×2 网格**(`grid-cols-1 sm:grid-cols-2`);反馈居中弹窗。
- 触控区 ≥44px;桌面 hover 态。

---

## 7. API 契约变更汇总

| 端点 | 变更 |
|---|---|
| `GET /api/recommend/today` | meal 对象加 `name/texture/prep_min/cook_min/tags` |
| `POST /api/recommend/swap` | 同上(swap 后该餐新摘要) |
| `POST /api/recommend/by-ingredients` | 同上 + `missing` 不变 |
| `POST /api/feedback` | 不变(`{feedback_id, tried_new[], preferences_updated}`) |

前端 `frontend/lib/types.ts` + `api.ts` 同步更新 meal 类型。

---

## 8. 测试策略

**后端 pytest**:
- `get_llm_service` 选择逻辑;推荐响应摘要字段;ScriptedLLM 边界(改名);RecorderLLMService replay happy-path;`@live` smoke(默认 skip)。
- credit 扣除:`LLMResult` 用量捕获、`compute_credits` 折算、`record_credit_deduction`(成功写一行 / 降级不写)。
- 现有 198 不破坏(改名 + `call()`→`LLMResult` + 加字段兼容)。

**前端 Vitest + RTL**:
- 今日页渲染(4 餐 + AI 解释)、加载/出错/空态;换一切换;反馈提交 + 「已记录」态;`llm_explanation` 展示。

**Live E2E**(两端跑起来):
- 登录 → 真实 DeepSeek 推荐 → 看到 4 餐真实菜名 + AI 解释 → 换一个(真 DeepSeek 重选)→ 反馈 → 「已记录」+ tried_new。响应式两断点。
- 需要:seed 数据已 load + 当前用户有 baby profile(P5a E2E 登录的用户若没 baby,需先 `POST /api/baby` 建档——E2E 里处理)。

---

## 9. P5b 完成标准(DoD)

- 后端:`get_llm_service` 真接 DeepSeek(app 路径无 mock);`LLMService.call()`→`LLMResult{content,usage}`;`MockLLMService`→`ScriptedLLM` 改名完成;`credit_ledger` 表 + migration + `record_credit_deduction` + `compute_credits`,每次成功 LLM 调用写一行(降级不写);推荐响应带食谱摘要;RecorderLLMService 回放 fixture 已录制(content+usage)+ happy-path 用;`@live` smoke 存在(默认 skip);`pytest` 全绿(198+,改名 + `call()` 返回值变更 + 加字段不破坏)。
- 前端:今日页显示真实 4 餐 + AI 解释 + 换一个(原地)+ 每餐反馈闭环;加载/出错/空态;响应式两断点;`npm run build` clean;Vitest 全绿。
- Live E2E:真实 DeepSeek 驱动的推荐 + 换 + 反馈闭环跑通;`credit_ledger` 有对应扣除记录。
- DeepSeek key 全程只在 `backend/.env`(gitignored),绝不入库。
- 走 SDD(opus + frontend-design)。

---

## 10. 任务拆分(SDD,全 opus)

1. **后端 - LLM 层重构**:`call()`→`LLMResult{content,usage}`;`MockLLMService`→`ScriptedLLM`;`OpenAICompatAdapter` 解析 usage;`RecorderLLMService` 录/放 content+usage;`get_llm_service` 接真 DeepSeek;更新所有 `call()` 调用点 + 测试。
2. **后端 - credit 扣除**:`credit_ledger` model + alembic migration;`compute_credits`(费率 config);`record_credit_deduction`;推荐路由(today/swap/by-ingredients)成功调用后写 ledger(降级不写);单测。
3. **后端 - 食谱摘要 + recorder fixture + live smoke**:推荐响应每餐带摘要(router helper 按 recipe_id 查 recipes);录制真实 DeepSeek 响应 fixture;happy-path 切 RecorderLLMService replay;加 `@pytest.mark.live` smoke(默认 skip)。
4. **前端 - API client 类型 + today 页**:`types.ts`/`api.ts` meal 摘要类型;today 页(4 餐卡片 + AI 解释 + 加载/出错/空态),frontend-design。
5. **前端 - 换一个 + 反馈**:原地换一切换;每餐反馈 bottom sheet(status/rating/note → POST)→「已记录」+ tried_new;响应式。
6. **final whole-branch review + live E2E(两端 + baby 建档)+ finish branch**。
