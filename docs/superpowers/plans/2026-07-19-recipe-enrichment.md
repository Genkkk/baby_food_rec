# 食谱扩充与校准(权威奠基) 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把种子食谱从 20 校准 + 扩充到 **100** 个,食材池 20→~40,以权威渠道分层把关(6–12 月严格官方、12–24 月权威+花样),全部通过规则引擎 `seed_validate`。

**Architecture:** 纯数据增强 —— 只改 `backend/app/seed/data/{recipes,ingredients}.json`,不改模型/迁移/推荐管线。先 deep-research 权威原则奠基(T2),再按月龄段分批合成(T3–T6),校准现有 20(T7),覆盖/去重/营养回归(T8)。`load_recipes` 在 seed 时用 `validate_recipe_structure` 硬拒绝任何违规食谱(安全兜底)。

**Tech Stack:** Python 3.11 (conda `py311`)、SQLAlchemy 2.0、pytest、JSON 种子、deep-research skill(T2)。

**Spec:** `docs/superpowers/specs/2026-07-19-recipe-enrichment-design.md`。

## Global Constraints

- **环境**:conda `py311`;命令从 `backend/` 跑(`cd backend && conda run -n py311 pytest …`)。`pytest` 默认跳过 `@live`。
- **只改两个 JSON**:`backend/app/seed/data/ingredients.json`、`backend/app/seed/data/recipes.json`。**不改** `app/models/food.py`、不加迁移、不动 `app/rules/`、不动推荐管线。
- **Recipe schema(不变)**:每个食谱 JSON 对象字段 = `name, min_age, max_age, texture(puree|mash|coarse|chunk), meal_type(breakfast|lunch|dinner|snack), steps[list], portions_by_age{str Age→str}, nutrition{...}, prep_min, cook_min, source_note, tags[list], ingredients[list of {name, amount, unit}]`。
- **Ingredient schema(不变)**:`name, category, min_age_months, allergen_group(可 null), choking_hazard_level(none|needs_processing|forbidden), nutrition{...}, safety_notes`。
- **安全红线(规则引擎 `seed_validate` 在 seed 时硬拒绝违规食谱)**:蜂蜜<12mo 禁;盐<12mo 不加;糖<24mo 禁;咖啡因(茶叶/咖啡/巧克力)全禁;禁用食材(鲨鱼/剑鱼/大金枪鱼/河豚/酒精)全禁;`needs_processing` 食材仅可用于 `puree/mash` 质地;`min_age ≤ max_age`;每条 `ingredients[].name` 必须命中 `ingredients.json`。
- **权威门槛分层**:6–12 月食谱 `source_note` 必须引官方(中国营养学会《膳食指南 2022》婴幼儿/卫计委《婴幼儿喂养与营养指南》/WHO/AAP/ESPGHAN);12–24 月引权威基础 + 注明「在权威基础上多样化搭配」。每个食谱 `source_note` 非空。
- **致敏引入**:每次单一新高致敏、首次少量、观察 3 天;早引入不推迟(蛋/花生/鱼 ~6mo)。新高致敏食谱 `tags` 含「高致敏-首次少量」。
- **`nutrition` 规范**:每食谱含 `kcal` + 相关宏量(`protein_g`/`carb_g`/`fat_g` 按适用)+ 该食谱主打微量(补铁给 `iron_mg`、护眼给 `vit_a_ug`、补钙给 `calcium_mg`、DHA 给 `omega3_g` 等)。值取标准食物成分(每份量级,与 `portions_by_age` 对应)。
- **`tags` 统一词表**(便于推荐器筛选 + 去重):`初期辅食 / 易消化 / 补铁 / 补钙 / DHA / 高蛋白 / 蔬菜肉搭配 / 手指食物 / 咀嚼练习 / 过渡质地 / 块状 / 含麸质 / 高致敏-首次少量 / 早期引入降敏 / 免烹 / 水果加餐 / 主食` 等。
- **去重**:食谱 `name` 唯一;同一(月龄段 × 餐次)格内食材组合不得高度雷同(主食材集合 Jaccard < 0.6,见 T8 测试)。
- **中文文案;代码标识符英文。每个 task 结尾 commit**(`feat(seed): …`)。
- **不破坏现有测试**:`cd backend && conda run -n py311 pytest -q` 全绿。

## File Structure

**修改:**
- `backend/app/seed/data/ingredients.json` — 20 → ~40(T1 加 ~20)
- `backend/app/seed/data/recipes.json` — 20 → 100(T3–T6 加 80;T7 校准现有 20)
- `backend/tests/seed/test_recipe_coverage.py` — 扩展:每(月龄段×餐次)格 ≥ 目标数(T3–T6 各加 band-scoped 断言;T8 全矩阵)

**新增:**
- `docs/superpowers/research/2026-07-19-complementary-feeding-principles.md` — T2 deep-research 产出的权威原则报告(被 T3–T6 合成引用)

**只读引用:** `app/rules/redlines.py`(红线)、`app/rules/seed_validate.py`(校验入口)、`app/seed/loader.py`(idempotent upsert + 拒绝违规)。

---

## 食谱合成契约(T3–T6 共用,每个合成步骤必须满足)

**A. 完整模板(一个 6–9 月示例,其它照此结构):**
```json
{
  "name": "<独特菜名>",
  "min_age": 6, "max_age": 9,
  "texture": "puree",
  "meal_type": "breakfast",
  "steps": ["<4-6 条可执行步骤,含处理/烹调/质地/晾温>"],
  "portions_by_age": {"6": "<量>", "7": "<量>", "8": "<量>"},
  "nutrition": {"kcal": <n>, "protein_g": <n>, "<主打微量>": <n>},
  "prep_min": <n>, "cook_min": <n>,
  "source_note": "中国营养学会《中国居民膳食指南(2022)》婴儿喂养指南;<该食谱营养要点>",
  "tags": ["<词表>", "..."],
  "ingredients": [{"name": "<命中 ingredients.json>", "amount": "<n>", "unit": "g"}]
}
```

**B. 合成检查清单(每条食谱过):**
1. 所有 `ingredients[].name` ∈ ingredients.json(T1 后的 ~40 种)。
2. 过 `seed_validate`:`min_age≤max_age`;无蜜/盐/糖/咖啡因/禁用;`needs_processing` 食材仅在 puree/mash。
3. `source_note` 非空且分层合规(6–12 月官方 / 12–24 月官方+泛化)。
4. `nutrition` 含 kcal + 宏量 + 主打微量;kcal 在 [30, 320]、protein_g 在 [0.5, 22](T8 sanity 区间)。
5. 致敏食材(蛋/鱼/花生/虾/大豆/奶/坚果/小麦)在新引入组合里 → `tags` 加「高致敏-首次少量」。
6. `tags` 用统一词表;`name` 全库唯一;与本格内已有食谱主食材 Jaccard < 0.6。

**C. 验证(每个合成 task 收尾):** `cd backend && conda run -n py311 python -c "from app.db.session import SessionLocal; from app.seed import loader; s=SessionLocal(); print('ing',loader.load_ingredients(s)); print('rec',loader.load_recipes(s)); s.commit(); s.close()"` —— 输出 `rec (loaded, [])`,`rejected` 必须为 `[]`(否则该 task 有违规食谱,修到为空)。

---

### Task 1: 食材扩池(+~20,20→~40)

**Files:** Modify `backend/app/seed/data/ingredients.json`;Test `backend/tests/seed/test_loader.py`(加新食材校验)。
**Interfaces:** Produces ~40 种食材供 T3–T6 食谱引用。新食材 `name` 必须不与现有 20 重名。

- [ ] **Step 1: 写失败测试(新食材齐全 + 规则合规)**

追加到 `backend/tests/seed/test_loader.py`(若无合适位置则新建 `tests/seed/test_ingredients_extended.py`):
```python
from app.seed.loader import load_ingredients
from app.models.enums import ChokingHazardLevel
from app.models.food import Ingredient

NEW_INGREDIENTS = [
    "鸡肝","红薯","紫薯","山药","燕麦","玉米","小米","香蕉","牛油果","蓝莓",
    "番茄","豌豆","洋葱","虾","奶酪","核桃油","亚麻籽油","羊肉","紫菜","柠檬",
]

def test_extended_ingredients_present_and_valid(db_session):
    load_ingredients(db_session)
    db_session.flush()
    names = {i.name for i in db_session.query(Ingredient).all()}
    missing = [n for n in NEW_INGREDIENTS if n not in names]
    assert not missing, f"缺食材: {missing}"
    # 高致敏食材必须标 allergen_group
    for n in ("虾", "奶酪"):
        ing = db_session.query(Ingredient).filter_by(name=n).one()
        assert ing.allergen_group in ("甲壳", "牛奶"), f"{n} 未标致敏组"
    # 噎呛食材必须 needs_processing
    for n in ("蓝莓", "豌豆", "玉米"):
        ing = db_session.query(Ingredient).filter_by(name=n).one()
        assert ing.choking_hazard_level == ChokingHazardLevel.needs_processing, f"{n} 未标 needs_processing"
```

- [ ] **Step 2: 跑确认失败**

`cd backend && conda run -n py311 pytest tests/seed -q`
Expected: FAIL(新食材不存在)。

- [ ] **Step 3: 加入 ~20 个食材(完整 JSON,权威月龄/致敏/噎呛/nutrition/safety_notes)**

在 `ingredients.json` 数组末尾追加(每个对象一行段;nutrition 取标准食物成分,每 100g 量级;致敏/噎呛判定遵循《膳食指南 2022》+ AAP):
```json
{"name":"鸡肝","category":"肉类","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":165,"protein_g":24,"iron_mg":8,"zinc_mg":4,"vit_a_ug":15000},"safety_notes":"富铁富维A;煮透制泥;每周1-2次防维A过量"},
{"name":"红薯","category":"薯类","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":86,"carb_g":20,"vit_a_ug":707,"fiber_g":3},"safety_notes":"蒸软去皮制泥;富含膳食纤维与β-胡萝卜素"},
{"name":"紫薯","category":"薯类","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":82,"carb_g":18,"fiber_g":2.5},"safety_notes":"蒸软制泥;富含花青素"},
{"name":"山药","category":"薯类","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":56,"carb_g":12,"protein_g":1.9},"safety_notes":"蒸透制泥;去皮戴手套防皮肤刺激"},
{"name":"燕麦","category":"谷类","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":389,"carb_g":66,"protein_g":17,"fiber_g":10,"iron_mg":4.2},"safety_notes":"选纯燕麦片/粉,煮烂成糊;注意麸质交叉污染,对小麦过敏者慎用"},
{"name":"玉米","category":"谷类","min_age_months":6,"allergen_group":null,"choking_hazard_level":"needs_processing","nutrition":{"kcal":86,"carb_g":19,"protein_g":3.2,"fiber_g":2.7},"safety_notes":"整粒玉米噎呛风险,必须磨粉或打泥;仅用于泥/糊质地"},
{"name":"小米","category":"谷类","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":358,"carb_g":75,"protein_g":9,"iron_mg":3,"folate_ug":15},"safety_notes":"煮成软烂小米粥;富含B族"},
{"name":"香蕉","category":"水果","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":89,"carb_g":23,"potassium_mg":358,"fiber_g":2.6},"safety_notes":"选熟透香蕉压泥;富含钾"},
{"name":"牛油果","category":"水果","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":160,"fat_g":15,"carb_g":9,"potassium_mg":485,"fiber_g":7},"safety_notes":"富含单不饱和脂肪,直接压泥即可,无需烹调"},
{"name":"蓝莓","category":"水果","min_age_months":6,"allergen_group":null,"choking_hazard_level":"needs_processing","nutrition":{"kcal":57,"carb_g":14,"vit_c_mg":9,"fiber_g":2.4},"safety_notes":"整颗噎呛风险,必须压碎或打泥;富含花青素"},
{"name":"番茄","category":"蔬菜","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":18,"carb_g":3.9,"vit_c_mg":14,"lycopene_mg":2.5},"safety_notes":"去皮去籽煮软;酸性可能致口周红疹(非过敏)"},
{"name":"豌豆","category":"蔬菜","min_age_months":6,"allergen_group":null,"choking_hazard_level":"needs_processing","nutrition":{"kcal":81,"protein_g":5.4,"carb_g":14,"fiber_g":5,"iron_mg":1.5},"safety_notes":"整粒噎呛风险,需压碎或打泥"},
{"name":"洋葱","category":"蔬菜","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":40,"carb_g":9,"fiber_g":1.7},"safety_notes":"炒软煮烂去辛辣,作调味基底少量使用"},
{"name":"虾","category":"鱼虾","min_age_months":8,"allergen_group":"甲壳","choking_hazard_level":"none","nutrition":{"kcal":99,"protein_g":24,"iron_mg":0.5,"zinc_mg":1.3,"iodine_ug":35},"safety_notes":"高致敏(甲壳类);去壳去虾线,煮透剁碎或打泥;首次少量观察3天"},
{"name":"奶酪","category":"奶类","min_age_months":8,"allergen_group":"牛奶","choking_hazard_level":"none","nutrition":{"kcal":350,"protein_g":25,"calcium_mg":700,"fat_g":27,"sodium_mg":650},"safety_notes":"高致敏(牛奶);选低钠巴氏杀菌儿童奶酪;8月龄起少量;勿用高钠/霉菌奶酪"},
{"name":"核桃油","category":"油脂","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":884,"fat_g":100,"omega3_g":9,"omega6_g":60},"safety_notes":"选精炼核桃油(过敏蛋白基本去除);冷拌或拌入米糊,勿高温;助脂溶维生素吸收"},
{"name":"亚麻籽油","category":"油脂","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":884,"fat_g":100,"omega3_g":53},"safety_notes":"富含α-亚麻酸;冷拌使用勿加热;开封冷藏"},
{"name":"羊肉","category":"肉类","min_age_months":7,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":203,"protein_g":20,"fat_g":14,"iron_mg":2,"zinc_mg":4},"safety_notes":"选瘦部位,充分炖烂去筋膜制泥/碎;膻味可用姜葱水(用后弃)处理"},
{"name":"紫菜","category":"蔬菜","min_age_months":10,"allergen_group":null,"choking_hazard_level":"needs_processing","nutrition":{"kcal":207,"protein_g":26,"iodine_ug":4323,"iron_mg":2.8},"safety_notes":"磨成细粉/碎末作汤底;注意钠含量,少量使用;仅用于粗颗粒及以上质地"},
{"name":"柠檬","category":"水果","min_age_months":6,"allergen_group":null,"choking_hazard_level":"none","nutrition":{"kcal":29,"vit_c_mg":53},"safety_notes":"仅取汁去腥调味(用后弃果肉),不直接喂食果肉/汁;酸性水果少量"}
```
> 实现时核对:每个新食材在合成前自过一次规则心智检查(月龄/致敏/噎呛)。`玉米/蓝莓/豌豆/紫菜` 标 `needs_processing` → 仅用于 puree/mash(紫菜 min_age 10 + coarse 起,但 needs_processing 限制纯泥/糊 → 紫菜只能进 mash 质地食谱;若需 coarse 以上,改紫菜为 `none` 并在 safety_notes 强调磨粉;**实现时二选一并在报告里说明**)。

- [ ] **Step 4: 跑测试确认通过**

`cd backend && conda run -n py311 pytest tests/seed -q`
Expected: PASS(新食材入库,致敏/噎呛标注正确)。

- [ ] **Step 5: 全量 + commit**

`cd backend && conda run -n py311 pytest -q` → 全绿。
```bash
git add backend/app/seed/data/ingredients.json backend/tests/seed/test_ingredients_extended.py
git commit -m "feat(seed): expand ingredient pool 20→~40 (authoritative ages/allergen/choking/nutrition)"
```

---

### Task 2: deep-research 权威原则奠基

**Files:** Create `docs/superpowers/research/2026-07-19-complementary-feeding-principles.md`。
**Interfaces:** Produces 一份权威原则报告,被 T3–T6 合成引用。报告须含可查引用 + 证据等级标注(官方/二次文献/既有共识)。

- [ ] **Step 1: 跑 deep-research(本步是调研,产出报告;不是写代码)**

调用 `deep-research` skill,研究问题(精确化后):
> "6–24 月龄婴幼儿辅食喂养的权威原则:① 致敏食物(蛋/花生/鱼/甲壳/坚果/大豆/小麦/奶)的引入时序与"早引入不推迟"现行共识;② 质地进阶阶梯(泥/糊/粗颗粒/小块/块状)的月龄映射 + 手指食物引入时机;③ 各月龄(6-8/9-11/12-24)每日餐次与份量参考;④ 关键营养素(铁/锌/钙/维C/维A/DHA/叶酸)的优先级与主要食物来源,尤其是 6-12 月缺铁性贫血防控;⑤ 安全红线(蜂蜜/盐/糖/咖啡因/噎呛食材)的月龄阈值。来源:WHO Guiding Principles for Complementary Feeding、AAP、ESPGHAN、中国营养学会《中国居民膳食指南 2022》婴幼儿/幼儿部分、卫健委《婴幼儿喂养与营养指南》。给出可查引用与证据等级。"

产出落 `docs/superpowers/research/2026-07-19-complementary-feeding-principles.md`。

- [ ] **Step 2: 自检报告覆盖 §3 五维度**

读报告,确认含:致敏时序表、质地阶梯表、份量参考表、关键营养素表、安全红线表。缺则补。

- [ ] **Step 3: commit**

```bash
git add docs/superpowers/research/2026-07-19-complementary-feeding-principles.md
git commit -m "docs(research): authoritative complementary-feeding principles (6-24mo) foundation"
```

> 中文官方原文(膳食指南 PDF/卫健委)可能因 WebSearch 区域限制抓不全 —— 拿不到的用 WHO/AAP/ESPGHAN + 可访问二次文献 + 既有共识补齐,并在报告里标证据等级。该报告是 T3–T6 合成的唯一原则依据。

---

### Task 3: 6–9 月批(16,严格官方权威)

**Files:** Modify `recipes.json`;Test `tests/seed/test_recipe_coverage.py`(加 6–9 band 断言)。
**Interfaces:** Consumes T1 食材池 + T2 报告。Produces 16 个 6–9mo puree 食谱(早4/午4/晚4/加餐4)。

- [ ] **Step 1: 写失败测试(6–9 band 覆盖 + 规则合规)**

追加到 `tests/seed/test_recipe_coverage.py`(顶部 import 补:`from sqlalchemy import select`、`from app.models.food import Recipe`、`from app.models.enums import Texture`;`MealType` 已 import):
```python
def _band_recipes(session, meal, min_a, max_a):
    return session.execute(
        select(Recipe).where(Recipe.meal_type == meal, Recipe.min_age == min_a, Recipe.max_age == max_a)
    ).scalars().all()

def test_band_6_9_has_4_per_meal_all_puree_and_rule_clean(seed_data):
    for meal in MealType:
        rows = _band_recipes(seed_data, meal, 6, 9)
        assert len(rows) >= 4, f"6-9mo {meal.value} 仅 {len(rows)} 个,需≥4"
        for r in rows:
            assert r.texture == Texture.puree, f"{r.name} 非 puree(6-9mo 应为泥)"
            assert r.source_note, f"{r.name} 缺 source_note"
```

- [ ] **Step 2: 跑确认失败**

`cd backend && conda run -n py311 pytest tests/seed/test_recipe_coverage.py -q`
Expected: FAIL(6-9 每餐不足 4)。

- [ ] **Step 3: 合成 16 个 6–9mo 食谱(早4/午4/晚4/加餐4,全 puree,严格官方)**

照「食谱合成契约」+ T2 报告 6–9mo 部分,合成 16 个。要点:
- 全部 `texture=puree`、`min_age=6/max_age=9`、`source_note` 引《膳食指南 2022》婴儿喂养。
- 食材多样(用 T1 后的 ~40 种,避免每餐都是西兰花+肉):如 红薯米糊、山药苹果泥、香蕉牛油果泥、玉米糊(玉米 needs_processing→puree ✓)、小米南瓜粥(打泥)、蓝莓香蕉泥(蓝莓 needs_processing→puree ✓)、鸡肝蔬菜泥(补铁,首次少量注意维A)、鳕鱼番茄泥 等。
- 补铁为重:≥5 个食谱主打铁(强化铁米粉/牛肉/鸡肝/蛋黄)。
- 致敏食材(蛋/鱼/花生/大豆/甲壳)组合 → `tags` 加「高致敏-首次少量」。
- 已有 6-9mo(米粉糊/苹果泥/西兰花牛肉泥/胡萝卜南瓜泥/蛋黄强化铁米粉/梨泥/鳕鱼胡萝卜泥/花生酱米糊)保留(T7 校准),本批**补足到每餐 4 个**(早需+3,午需+3,晚需+2,加餐需+2 = 10 新?核对:现有早2午1晚2加餐2=7,目标每餐4=16,需+9;以实际现有计数为准补差,达到每餐≥4)。
- 完整 JSON 对象逐个写入 `recipes.json`(沿用契约模板)。

- [ ] **Step 4: 校验(seed 拒绝清单为空)+ 测试通过**

```bash
cd backend && conda run -n py311 python -c "from app.db.session import SessionLocal; from app.seed import loader; s=SessionLocal(); print(loader.load_ingredients(s)); print(loader.load_recipes(s)); s.commit(); s.close()"
```
Expected: `load_recipes` 返回 `(N, [])` —— `rejected` 必须为 `[]`。非空则按拒绝原因修。
`cd backend && conda run -n py311 pytest tests/seed/test_recipe_coverage.py -q` → PASS。

- [ ] **Step 5: 全量 + commit**

`cd backend && conda run -n py311 pytest -q` → 全绿。
```bash
git add backend/app/seed/data/recipes.json backend/tests/seed/test_recipe_coverage.py
git commit -m "feat(seed): 6-9mo recipes to 16 (strict authoritative, iron-focused, puree)"
```

> **批量过大的拆分约定**:本批 16 个。若单 subagent 质量下降,controller 按「早+午 / 晚+加餐」拆成两个子任务,各用同一契约 + 对应 meal 子集。

---

### Task 4: 9–12 月批(20,严格官方)

**Files:** Modify `recipes.json`;Test `test_recipe_coverage.py`(加 9–12 band 断言)。
**Interfaces:** 同 T3。Produces 20 个 9–12mo(mash/coarse)食谱(每餐 5)。

- [ ] **Step 1: 写失败测试**
```python
def test_band_9_12_has_5_per_meal_and_rule_clean(seed_data):
    for meal in MealType:
        rows = _band_recipes(seed_data, meal, 9, 12)
        assert len(rows) >= 5, f"9-12mo {meal.value} 仅 {len(rows)} 个,需≥5"
        for r in rows:
            assert r.texture in (Texture.mash, Texture.coarse), f"{r.name} 质地不符 9-12mo"
            assert r.source_note, f"{r.name} 缺 source_note"
```

- [ ] **Step 2: 跑确认失败** → FAIL。

- [ ] **Step 3: 合成 20 个 9–12mo 食谱(每餐 5,mash/coarse,严格官方)**

照契约 + T2 报告 9–12mo。质地 `mash`/`coarse`(过渡颗粒感)。食材进阶:引入 豆腐/奶酪(8mo+,奶/大豆致敏)、羊肉(7mo+)、紫菜(10mo+,但 needs_processing→只能 mash)、豌豆泥/玉米泥(needs_processing→mash ✓)。补铁补钙补DHA 组合多样。现有 9-12mo(鸡肉西兰花糊/三文鱼大米泥/豆腐蔬菜粗颗粒/核桃粉苹果泥/蛋黄胡萝卜粥)保留,补足每餐 5。

- [ ] **Step 4: 校验(rejected [])+ 测试 PASS**。
- [ ] **Step 5: 全量 + commit** `feat(seed): 9-12mo recipes to 20 (authoritative, texture transition)`。

---

### Task 5: 12–18 月批(28,权威基础 + 花样)

**Files:** Modify `recipes.json`;Test `test_recipe_coverage.py`(加 12–18 band 断言)。
**Interfaces:** 同 T3。Produces 28 个 12–18mo(coarse/chunk)食谱(每餐 7)。

- [ ] **Step 1: 写失败测试**
```python
def test_band_12_18_has_7_per_meal_and_rule_clean(seed_data):
    for meal in MealType:
        rows = _band_recipes(seed_data, meal, 12, 18)
        assert len(rows) >= 7, f"12-18mo {meal.value} 仅 {len(rows)} 个,需≥7"
        for r in rows:
            assert r.texture in (Texture.coarse, Texture.chunk), f"{r.name} 质地不符 12-18mo"
            assert r.source_note, f"{r.name} 缺 source_note"
```

- [ ] **Step 2: 跑确认失败** → FAIL。

- [ ] **Step 3: 合成 28 个 12–18mo 食谱(每餐 7,coarse/chunk,权威+花样)**

照契约 + T2 报告 12–18mo。引入手指食物(软饼/小饭团/蒸糕)、咀嚼练习、向家庭餐过渡。`chunk` 质地可用更多食材组合(仍过规则:此时 盐<12mo 已允许?——**注意:规则引擎盐<12mo 拦截,12mo+ 允许少量,但本应用为健康仍建议无盐;食谱中不主动加盐**,保持清淡)。食材花样:虾(8mo+,12mo+ 更稳)、奶酪、羊肉、各色蔬菜水果组合。现有 12-18mo(鸡肉胡萝卜小块/酸奶水果碗/鸡肉菠菜粥/鳕鱼蔬菜粥)保留,补足每餐 7。

- [ ] **Step 4: 校验(rejected [])+ 测试 PASS**。
- [ ] **Step 5: 全量 + commit** `feat(seed): 12-18mo recipes to 28 (authoritative foundation + variety)`。

> 28 个偏多,controller 可按「早+午 / 晚+加餐」拆两个子任务。

---

### Task 6: 18–24 月批(36,花样最多)

**Files:** Modify `recipes.json`;Test `test_recipe_coverage.py`(加 18–24 band 断言)。
**Interfaces:** 同 T3。Produces 36 个 18–24mo(chunk)食谱(每餐 9)。

- [ ] **Step 1: 写失败测试**
```python
def test_band_18_24_has_9_per_meal_and_rule_clean(seed_data):
    for meal in MealType:
        rows = _band_recipes(seed_data, meal, 18, 24)
        assert len(rows) >= 9, f"18-24mo {meal.value} 仅 {len(rows)} 个,需≥9"
        for r in rows:
            assert r.texture == Texture.chunk, f"{r.name} 非 chunk(18-24mo)"
            assert r.source_note, f"{r.name} 缺 source_note"
```

- [ ] **Step 2: 跑确认失败** → FAIL。

- [ ] **Step 3: 合成 36 个 18–24mo 食谱(每餐 9,chunk,花样最多,家庭餐过渡)**

照契约 + T2 报告 18–24mo。最大花样:手指食物、小炒/焖/烩饭/面/饼/丸子/蒸糕、多样食材组合(含虾/奶酪/羊肉/各色蔬果)、向家庭餐过渡(仍清淡、小块、无整粒噎呛食材、无蜂蜜<12mo 已过✓但糖<24mo 仍禁——**不加糖**)。`source_note` 引《膳食指南 2022》幼儿喂养 + 注「在权威基础上多样化搭配」。现有 18-24mo(猪肉面条/蛋黄蔬菜软饼/猪肉西兰花软饭)保留,补足每餐 9。

- [ ] **Step 4: 校验(rejected [])+ 测试 PASS**。
- [ ] **Step 5: 全量 + commit** `feat(seed): 18-24mo recipes to 36 (max variety, family-food transition)`。

> 36 个最多,controller 必要时按「早+午 / 晚+加餐」或按单餐拆 2-4 个子任务。

---

### Task 7: 校准现有 20 个

**Files:** Modify `recipes.json`(现有 20 条的微调,不加新)。
**Interfaces:** Consumes T2 报告(对照权威)。无新接口。

- [ ] **Step 1: 逐个核对 20 个现有食谱(对照 T2 报告)**

核对清单(每条):
1. `nutrition` 值合理性(kcal 30–320、protein 0.5–22、主打微量存在且量级对)。
2. `portions_by_age` 随月龄递增、与 `nutrition` 量级自洽。
3. `steps` 可执行、含质地/晾温/安全处理(去骨去刺/焯水/观察3天)。
4. 致敏食材组合 → `tags` 含「高致敏-首次少量」(查 蛋黄强化铁米粉/鳕鱼胡萝卜泥/花生酱米糊/豆腐蔬菜粗颗粒 等已有,核对)。
5. `source_note` 分层合规(6–12 月官方 / 12–24 月官方+泛化)。
6. `min_age/max_age/texture/meal_type` 与月龄段一致。

对不上处**小修**(改值/补字段/补 tag),不重写。把改动逐条记入报告。

- [ ] **Step 2: 校验(rejected [])+ 全量测试**

`cd backend && conda run -n py311 python -c "...loader.load_recipes..."` → `(N, [])`。
`cd backend && conda run -n py311 pytest -q` → 全绿。

- [ ] **Step 3: commit**

```bash
git add backend/app/seed/data/recipes.json
git commit -m "chore(seed): calibrate existing 20 recipes against authoritative principles"
```

---

### Task 8: 回归 —— 覆盖矩阵 + 去重 + 营养 sanity + 全量重载

**Files:** Test `tests/seed/test_recipe_coverage.py`(加全矩阵 + 去重 + sanity);可能新建 `tests/seed/test_recipe_quality.py`。
**Interfaces:** Consumes 全部 100 食谱。验证 spec §8。

- [ ] **Step 1: 写失败/增强测试**

`tests/seed/test_recipe_quality.py`:
```python
from collections import Counter
from app.models.food import Recipe
from app.models.enums import MealType

def test_total_100_recipes(seed_data):
    n = seed_data.query(Recipe).count()
    assert n == 100, f"期望 100 个食谱,实际 {n}"

def test_names_unique(seed_data):
    names = [r.name for r in seed_data.query(Recipe).all()]
    dup = [k for k, v in Counter(names).items() if v > 1]
    assert not dup, f"重名食谱: {dup}"

def test_no_high_jaccard_within_cell(seed_data):
    """同(月龄段×餐次)格内,任意两食谱主食材集合 Jaccard < 0.6"""
    from itertools import combinations
    bands = [(6, 9), (9, 12), (12, 18), (18, 24)]
    for (a, b) in bands:
        for meal in MealType:
            rows = seed_data.query(Recipe).filter(
                Recipe.min_age == a, Recipe.max_age == b, Recipe.meal_type == meal
            ).all()
            sets = [{ri.name for ri in r.ingredients} for r in rows]
            for s1, s2 in combinations(sets, 2):
                inter = len(s1 & s2); union = len(s1 | s2)
                if union and inter / union >= 0.6:
                    assert False, f"{(a,b)} {meal.value} 有食材组合高度雷同 Jaccard={inter/union:.2f}"

def test_nutrition_sanity(seed_data):
    for r in seed_data.query(Recipe).all():
        n = r.nutrition or {}
        kcal = n.get("kcal"); pro = n.get("protein_g")
        assert kcal is not None and 30 <= kcal <= 320, f"{r.name} kcal={kcal} 越界"
        assert pro is not None and 0.5 <= pro <= 22, f"{r.name} protein_g={pro} 越界"

def test_every_recipe_has_source_note(seed_data):
    bad = [r.name for r in seed_data.query(Recipe).all() if not r.source_note]
    assert not bad, f"缺 source_note: {bad}"
```

- [ ] **Step 2: 跑(部分应为 PASS,有缺陷则 RED → 回对应 task 修)**

`cd backend && conda run -n py311 pytest tests/seed -q`。若去重/sanity RED,回 T3–T6/T7 修到 GREEN。

- [ ] **Step 3: 扩展全矩阵覆盖断言**

在 `test_recipe_coverage.py` 把现有「每 meal×age ≥1」升级为「每(月龄段×餐次)格达标」(6-9≥4 / 9-12≥5 / 12-18≥7 / 18-24≥9)——已在 T3–T6 各加 band 断言;此处确保全矩阵通过:
```python
def test_full_matrix_meets_targets(seed_data):
    targets = {(6,9):4, (9,12):5, (12,18):7, (18,24):9}
    for (a,b), need in targets.items():
        for meal in MealType:
            n = len(_band_recipes(seed_data, meal, a, b))
            assert n >= need, f"{a}-{b}mo {meal.value} {n} < {need}"
```

- [ ] **Step 4: 全量重载验证 + 全测试绿**

```bash
cd backend && conda run -n py311 python -c "from app.db.session import SessionLocal; from app.seed import loader; s=SessionLocal(); print(loader.load_ingredients(s)); print(loader.load_recipes(s)); s.commit(); s.close()"
cd backend && conda run -n py311 pytest -q
```
Expected: `load_recipes` `(100, [])`;全测试绿。

- [ ] **Step 5: commit**

```bash
git add backend/tests/seed/
git commit -m "test(seed): coverage matrix + dedup + nutrition sanity for 100 recipes"
```

---

## 实施备忘(给 reviewer/controller)

- **安全兜底**:`load_recipes` 的 `rejected` 必须每 task 收尾为 `[]` —— 这是规则引擎硬底线,任何违规食谱进不了 DB。
- **权威分层是硬约束**:6–12 月 `source_note` 必引官方;T3/T4 reviewer 核对。
- **大批可拆**:T5(28)/T6(36)按「早+午 / 晚+加餐」拆子任务,controller 视 subagent 质量决定。
- **T2 报告是唯一原则依据**:T3–T6 合成必须引用,不臆造营养值。
- **去重 + sanity 在 T8 兜底**:Jaccard<0.6、kcal/protein 区间、唯一名。
- **不改模型/迁移/管线/规则** —— 只动两个 JSON + 测试。
- **全 opus**(CLAUDE.md:subagent 用最强模型)。
