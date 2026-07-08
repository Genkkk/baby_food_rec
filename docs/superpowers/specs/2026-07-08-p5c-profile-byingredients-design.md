# P5c: 宝宝档案 + 按食材找 + 首次建档 设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-08
> **依赖**:P1–P4b 后端完整;P5a 前端地基(已合并);P5b 今日推荐+反馈+真实 DeepSeek+credit(已合并 `main`)。
> **关系**:P5 = P5a(地基,✅)+ P5b(今日+反馈,✅)+ **P5c(本文)**。P5c 完成后核心闭环齐备,接 P6(合规+部署)。

---

## 1. 目标与范围

**P5c 目标**:补齐剩余两个一等入口——宝宝档案(含首次建档)与按食材找——并修复「新用户没宝宝 → 今日页 404 永远加载失败」的断点。完成后 app 的核心闭环(建档→推荐→换→反馈→个性化)全部可用。

### 1.1 P5c 交付
1. **后端 - 食材列表端点**:`GET /api/ingredients`(轻量:`{id, name, category, allergen_group}`),给三处选择器复用。
2. **前端 - 首次建档引导**:无宝宝检测 → `/profile` 建档表单(name/出生日期/gender)→ `POST /api/baby` → 跳今日页。
3. **前端 - 档案页 `/profile`**:基础信息编辑 + 过敏(confirmed/avoidance)+ 偏好(liked/disliked)tag 选择器 + 已尝试食材只读列表。
4. **前端 - 按食材找 `/by-ingredients`**:食材多选 + 餐次 → `POST /api/recommend/by-ingredients` → 匹配食谱(复用 `MealCard`)+「还差 N 样」+ AI 解释。
5. **前端 - 导航接线**:`destinations.tsx` 启用 档案/食材 tab(`/profile`、`/by-ingredients`),移除「即将推出」占位。
6. **响应式**:手机单列 / 桌面居中 `max-w`,复用 P5a shell。

### 1.2 P5c 不做(YAGNI)
- 食谱浏览/搜索页、食谱详情(做法)页 → 之后(届时加 `GET /api/recipes/{id}`)。
- 已尝试食材的手动编辑 → 不做(由反馈自动推进,只读)。
- 多宝宝切换 → MVP 单宝宝(表结构已预留)。
- 过敏/偏好的批量导入、历史记录 → 不做。
- 反馈汇总/历史页 → 不做。

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **食材列表来源** | 新增 `GET /api/ingredients`(三处复用) | 无现成端点;选择器需要已知食材;一个端点供 by-ingredients + 过敏/偏好 tag 复用 |
| **tag 选择器输入** | `/api/ingredients` 自动补全 **+ 自由输入** | allergen 可以是食材名**或组**(如"坚果"),自由输入覆盖列表外的组/自定义 |
| **无宝宝检测** | app shell 查 `GET /api/baby`;404 → 重定向 `/profile`(create 态) | 集中门禁;今日页 404 也提供「去建档」CTA 作双保险 |
| **档案保存粒度** | 每节独立保存(PUT) | 局部失败不丢其它编辑;贴合后端分端点(allergens/preferences/baby 各一) |
| **按食材结果展示** | 复用 P5b `MealCard`(匹配的那一餐)+ missing 列表 | DRY;P5b 已验证的卡片组件 |
| **credit** | by-ingredients 的 LLM 调用走 P5b 的 MeteredLLM(已覆盖) | 无新工作,仅确认 |

---

## 3. 后端:`GET /api/ingredients`

**端点**:`GET /api/ingredients`(鉴权同其它 `/api` 端点)。
**响应**:`[{id, name, category, allergen_group}, ...]`(20 条 seed 食材,按 category 排序)。
- 只返回选择器需要的轻量字段(不含 nutrition/safety_notes/min_age 等)。
- 实现位置:`app/routers/ingredients.py`(新)或并入现有 router;`app/main.py` 注册。
- 测试:`tests/routers/test_ingredients_routes.py` —— 返回 200、字段齐全、需鉴权(401 无 token)。
- 现有 213 测试不破坏。

---

## 4. 首次建档引导(修复无宝宝断点)

**问题**:新用户没宝宝 → `/api/recommend/today` 404「No baby found」→ 今日页永远"加载失败"。

**方案**:
- `useBaby()` hook:`GET /api/baby` → `{baby, loading, error}`;404 → `baby=null`(不报错)。
- **App shell 门禁**:`(app)/layout` 在登录后查 baby;若 `baby===null && pathname !== '/profile'` → 重定向 `/profile`。
- **今日页双保险**:`/today` 收到 404「No baby found」时,显示「还没给宝宝建档」CTA → `/profile`(而非通用"加载失败")。
- **`/profile` create 态**:无宝宝 → 显示建档表单(name + 出生日期 + gender)→ `POST /api/baby` → 成功 refetch baby + 跳 `/`(今日)。
- **`/profile` edit 态**:有宝宝 → 显示 §5 档案编辑。

---

## 5. 档案页 `/profile`(edit 态)

分节,每节独立保存:
- **基础信息**:name / 出生日期(显示算出的月龄)/ gender → `PUT /api/baby`。
- **已明确过敏 confirmed + 忌口 avoidance**:tag 选择器(自动补全 + 自由输入)→ `PUT /api/baby/allergens {confirmed, avoidance}`。
- **喜好 liked + 厌恶 disliked**:tag 选择器 → `PUT /api/baby/preferences {liked, disliked}`。
- **已尝试食材**(只读):`GET /api/baby/tried-ingredients` → `[{ingredient_id, first_tried_date, status}]`;按首次尝试日期倒序;status 中文映射(observing_3d→观察中/cleared→已适应/had_reaction→有反应)。不可编辑。

**tag 选择器组件**(`TagPicker`):输入框 + 自动补全下拉(从 `/api/ingredients` 的 name,过滤已选)+ Enter/逗号确认自由输入 + 已选 chip 可删。复用于 4 个 list(confirmed/avoidance/liked/disliked)。

**保存 UX**:每节「保存」按钮 → PUT → 成功 toast「已保存」+ 节状态 clean;失败 → toast「保存失败,重试」+ 保留未保存编辑(不回滚本地草稿)。离开未保存节 → 提示。

---

## 6. 按食材找 `/by-ingredients`

**流程**:
1. **食材多选**:从 `/api/ingredients` 渲染 chip 网格(按 category 分组)+ 搜索框;点 chip 切换选中;支持自由输入加自定义食材(如"白菜")。
2. **餐次选择**:早/午/晚/加餐(breakfast/lunch/dinner/snack)单选。
3. 「找食谱」→ `POST /api/recommend/by-ingredients {meal, ingredients}`(至少选 1 食材 + 1 餐次才可点)。
4. **结果**:
   - 匹配到的食谱:复用 P5b `MealCard` 展示 `response.meals[meal]`(菜名/texture/时间/tags)+ AI 解释 `llm_explanation`。
   - **「还差 N 样」**:若 `missing` 非空 → 显示「还差:`西红柿、香菇`」(提示采购,非完整清单)。
   - 无匹配(候选空)→ 「没找到,试试加更多食材或换个餐次」。
   - 加载中 → spinner;出错 → 「查找失败,重试」。
- 安全规则仍在后端(先安全再匹配,设计 §8.4);credit 由 P5b MeteredLLM 自动扣。

---

## 7. 导航接线

`frontend/components/nav/destinations.tsx`:`/profile`(档案)+ `/by-ingredients`(食材)`enabled: false → true`;移除「即将推出」badge。两 tab 在手机底部导航 + 桌面顶部导航均可点跳转。

---

## 8. API 契约

| 端点 | P5c 关系 |
|---|---|
| `GET /api/ingredients` | **新增**(轻量列表) |
| `GET /api/baby` | 复用(useBaby:无宝宝检测 + 档案基础) |
| `POST /api/baby` / `PUT /api/baby` | 复用(建档 / 改基础) |
| `GET/PUT /api/baby/allergens` | 复用(过敏 tag) |
| `GET/PUT /api/baby/preferences` | 复用(偏好 tag) |
| `GET /api/baby/tried-ingredients` | 复用(只读列表) |
| `POST /api/recommend/by-ingredients` | 复用(按食材匹配 + missing) |

前端 `lib/types.ts` + `api.ts`:加 `Ingredient` 类型 + `getIngredients()`;加 `TriedIngredient` 类型 + `getTriedIngredients()`。

---

## 9. 响应式

- 档案页:手机单列分节堆叠;桌面 `max-w-3xl` 居中分节(基础/过敏/偏好/已尝试)。
- 按食材页:手机食材 chip 网格 + 结果单列;桌面 `max-w-5xl`,食材选择 + 结果可双列。
- 复用 P5a shell(手机底部导航 / 桌面顶部导航);触控区 ≥44px;桌面 hover。

---

## 10. 测试策略

**后端 pytest**:
- `GET /api/ingredients`:200、字段齐、按 category 排序、无 token 401。
- 现有 213 不破坏。

**前端 Vitest + RTL**:
- 建档:create 态渲染、提交 → POST /api/baby → 跳转。
- 档案:各节加载现有值、tag 增删、保存 → PUT、失败 toast。
- 按食材:选食材 + 餐次 → POST → MealCard + missing;无匹配空态;加载/出错。
- useBaby / app-shell 门禁:无宝宝 → 重定向 /profile。

**Live E2E**(两端跑):
- 新用户建档 → 今日页有真实推荐。
- 档案加一个忌口食材 → (次日/换缓存)推荐不再含它。
- 按食材找 → 真实 DeepSeek 匹配 + missing + credit 行写入。

---

## 11. P5c 完成标准(DoD)

- 后端:`GET /api/ingredients` 端点 + 测试;`pytest` 全绿(213+)。
- 前端:首次建档闭环(无宝宝→建档→今日可用);档案页 4 节(基础/过敏/偏好/已尝试)可读可存(已尝试只读);按食材找匹配 + missing;导航 档案/食材 tab 启用;响应式两断点;`npm run build` clean;Vitest 全绿。
- Live E2E:建档 + 档案编辑生效 + 按食材真实匹配,全跑通。
- 走 SDD(opus + frontend-design)。

---

## 12. 任务拆分(SDD,全 opus)

1. **后端**:`GET /api/ingredients` 端点 + 测试。
2. **前端**:首次建档(useBaby + app-shell 门禁 + `/profile` create 表单 + 路由)。
3. **前端**:档案页 edit 态(基础 + TagPicker 组件 + 过敏/偏好 + 已尝试只读)。
4. **前端**:按食材找页(食材多选 + 餐次 + 结果 MealCard + missing)。
5. **前端**:导航接线(启用 档案/食材 tab)。
6. **final review + live E2E + finish**。
