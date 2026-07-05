# P2: 规则引擎 + 种子数据 设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-05
> **依赖**:P1(后端骨架 + DB schema,已合并 `main`)。复用 P1 的 `Ingredient`/`Recipe`/`RecipeIngredient` 模型与 `ChokingHazardLevel` 等枚举。

---

## 1. 目标与范围

**目标**:为推荐系统建立**安全底线**(规则引擎)与**事实源数据**(种子库),供 P3 推荐流水线消费。

**P2 交付两件事:**
1. **规则引擎**:把 spec §7 的禁忌红线落成可单测、可审计、可被 P3/seed 复用的纯函数库。
2. **种子数据**:`~20 食材 + ~15 食谱` 的原创结构化库(联网查权威依据),通过幂等 seed CLI 入库,入库前经规则引擎校验。

**架构原则:便于后续扩充**("先小后扩")——加数据 = 编辑 JSON,加规则 = 加一个纯函数。

### 1.1 P2 不做(YAGNI / 留给后续阶段)

- 推荐流水线本身(过滤→评分→LLM→守门→缓存)→ **P3**
- 鉴权 + 宝宝档案/反馈 API → **P4**
- 新食材"每日1新"的日级 pacing 逻辑 → **P3**(P2 只提供 `new_high_allergen` 谓词)
- 前端 / 合规内容 → **P5 / P6**

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **种子规模** | 先小后扩:~20 食材 + ~15 食谱 | 够测规则 + 跑通 P3;架构支持后续扩充 |
| **数据加载** | JSON 文件 + 幂等 seed CLI(`python -m app.seed load`) | 数据与代码分离;扩数据=编辑 JSON;upsert 幂等 |
| **入库校验** | 每条食谱入库前过 `validate_recipe_structure`,违规拒绝 | 保证 DB 里永远是合法数据 |
| **规则引擎架构** | 纯函数规则库(每条红线一个纯函数,返回 `Violation`) | 可单测(满足 spec §11 100% 覆盖)、可审计、被 P3/seed 复用 |
| **规则统一输入** | `BabyContext` 数据类 | 月龄 + 过敏 + 忌口 + 已尝试,一个对象传遍所有规则 |

---

## 3. 数据驱动 vs 显式规则(核心原则)

> **判断标准:如果数据里 `min_age_months` 填错了,宝宝会不会受害?**

- **数据驱动**(普通食材):约束活在食材的 `min_age_months` 字段里,`age_rule` 是一个通用函数读它。改时机=改数据,不动代码。覆盖 ~90% 食材。
- **显式规则**(红线食材):约束写在代码里,独立于数据、能兜底数据填错。纵深防御,数据打不破。

---

## 4. 文件结构(新增,复用 P1)

```
backend/app/
  rules/
    __init__.py
    context.py        # BabyContext 数据类
    redlines.py       # 红线常量 + 每条规则的纯函数(返回 Violation)
    engine.py         # 组合规则:ingredient_violations / recipe_violations / is_recipe_allowed / filter_recipes
    seed_validate.py  # validate_recipe_structure(无 baby 上下文,seed 加载时用)
  seed/
    __init__.py
    data/ingredients.json
    data/recipes.json
    loader.py         # 幂等 upsert;name→ID 解析;入库前规则校验,违规拒绝
    __main__.py       # `python -m app.seed load`
```

每个文件单一职责:`context.py` 只定义输入;`redlines.py` 只放单条规则;`engine.py` 只组合;`seed_validate.py` 只做无 baby 的结构校验;`loader.py` 只做数据入库。

---

## 5. 规则引擎

### 5.1 数据类(`context.py`)

```python
@dataclass(frozen=True)
class BabyContext:
    age_months: int
    confirmed_allergens: frozenset[str]   # allergen_group 字符串
    avoidance: frozenset[str]
    tried_ingredient_ids: frozenset[int] = frozenset()  # 新食材规则用

@dataclass(frozen=True)
class Violation:
    rule: str            # 规则标识,如 "honey_under_12m"
    severity: str        # "block" | "warn"
    reason: str          # 人类可读原因
```

### 5.2 引擎 API(`engine.py`)—— P3 Stage ①/④ 直接消费

```python
def ingredient_violations(ing: Ingredient, ctx: BabyContext) -> list[Violation]
    # 应用所有"食材级"规则(只看食材本身 + ctx)
def recipe_violations(recipe: Recipe, ctx: BabyContext) -> list[Violation]
    # 食谱级规则 + 对每个食材调 ingredient_violations
def is_recipe_allowed(recipe: Recipe, ctx: BabyContext) -> bool
    # 无 severity="block" 的违规
def filter_recipes(recipes: list[Recipe], ctx: BabyContext) -> list[Recipe]
    # Stage ① 硬过滤:[r for r in recipes if is_recipe_allowed(r, ctx)]
```

**规则层级(决定它进 `ingredient_violations` 还是 `recipe_violations`):**
- **食材级**(只需 `ing` + `ctx`):`age_rule`、`honey_rule`、`salt_sugar_rule`、`caffeine_rule`、`forbidden_ingredients_rule`、`allergen_rule`、`new_high_allergen_rule`
- **食谱级**(需要 `recipe` 本身,如 texture/min_age/max_age):`recipe_age_range_rule`、`choking_rule`(needs_processing 分支要对照 `recipe.texture` 判断)

### 5.3 红线清单(`redlines.py` 的纯函数)

| 规则 | 类型 | 逻辑 | 严重度 |
|---|---|---|---|
| `age_rule` | 数据驱动 | `age < ingredient.min_age_months` → block | block |
| `honey_rule` | 显式 | 名称=蜂蜜 & age<12 → block | block |
| `salt_sugar_rule` | 显式 | 盐 & age<12 / 糖 & age<24 → block | block |
| `caffeine_rule` | 显式 | 茶叶/咖啡/巧克力 & age∈6–24 月全阶段 → block(全禁) | block |
| `forbidden_ingredients_rule` | 显式 | 高汞鱼(鲨/剑/大金枪鱼)/河豚 → 任何月龄 block | block |
| `allergen_rule` | 数据驱动 | `ingredient.allergen_group ∈ confirmed_allergens ∪ avoidance` → block | block |
| `choking_rule` | 显式 | `choking_hazard_level=forbidden` → block;`=needs_processing` 仅允许出现在 texture∈{puree,mash} 的食谱 | block |
| `recipe_age_range_rule` | 数据驱动 | `recipe.min_age ≤ age ≤ recipe.max_age` 否则 block | block |
| `new_high_allergen_rule` | 谓词(warn) | 高致敏组 & `ingredient.id ∉ tried_ingredient_ids` → warn"新食材首次少量·观察3天" | warn |

**高致敏组常量**(`HIGH_ALLERGEN_GROUPS`):蛋、花生、鱼、甲壳、小麦、大豆、坚果。
**绝对禁止食材常量**(`FORBIDDEN_INGREDIENTS`):鲨鱼、剑鱼、大金枪鱼、河豚、茶叶、咖啡、巧克力、酒精(注:茶/咖啡/巧克力也可由 `caffeine_rule` 覆盖,双重保险)。

> **阈值实锤**:蜂蜜 12、盐 12、糖 24、咖啡因[6,24)全禁等具体数值,在实现阶段用 WebSearch 查中国营养学会《膳食指南》/WHO/儿科指南确认,不靠记忆。

### 5.4 Seed 结构校验(`seed_validate.py`,无 baby 上下文)

```python
def validate_recipe_structure(recipe) -> list[Violation]:
    # 不依赖某个宝宝的全局安全检查:
    #  - 食谱声称 min_age=6 却含蜂蜜 → 数据自相矛盾,block
    #  - needs_processing 食材出现在 chunk 质地食谱 → 结构性不安全,block
    #  - recipe.min_age > recipe.max_age → 数据错误
    #  - 引用了不存在的食材 name → 数据错误
    #  - 含 FORBIDDEN_INGREDIENTS → block
```
seed loader 调它:任何 block 级违规 → **拒绝入库**并打印原因。

---

## 6. 种子数据(JSON + 幂等 loader)

### 6.1 JSON 结构

`ingredients.json`(数组,每项):
```json
{
  "name": "牛肉",
  "category": "肉类",
  "min_age_months": 6,
  "allergen_group": null,
  "choking_hazard_level": "none",
  "nutrition": {"iron_mg": 3.0, "protein_g": 20.0},
  "safety_notes": "必须充分加热"
}
```

`recipes.json`(数组,每项;食材按 name 引用,loader 解析为 ingredient_id):
```json
{
  "name": "西兰花牛肉泥",
  "min_age": 6, "max_age": 9,
  "texture": "puree", "meal_type": "lunch",
  "steps": ["蒸熟牛肉", "打成泥", "拌入米粉"],
  "portions_by_age": {"6": "30g", "8": "60g"},
  "nutrition": {"iron_mg": 4.0},
  "prep_min": 5, "cook_min": 15,
  "source_note": "参考中国营养学会膳食指南",
  "tags": ["补铁"],
  "ingredients": [{"name": "牛肉", "amount": "30", "unit": "g"}]
}
```

### 6.2 Loader(`loader.py` + `__main__.py`)

- `load_ingredients(session)`:按 `name` upsert(幂等,重跑不重复)
- `load_recipes(session)`:按 `name` upsert;解析食材 name→ID;每条过 `validate_recipe_structure`;**违规拒绝入库并记日志**;通过的插入
- CLI:`python -m app.seed load` → 打印汇总(`N 食材 / M 食谱入库 / K 条违规拒绝`)
- 用 P1 的 `SessionLocal` 连库

### 6.3 覆盖范围(~20 食材 + ~15 食谱)

食材覆盖:谷类(米粉/米)、蔬菜(西兰花/胡萝卜/南瓜)、水果(苹果/梨)、肉类(牛肉/鸡肉/猪肉)、蛋(蛋黄)、鱼虾(鳕鱼/三文鱼)、豆(豆腐)、坚果(磨碎形式)。包含至少 1 个高致敏组代表(蛋/鱼/豆)、1 个 needs_processing(坚果粉)、避免 forbidden(蜂蜜/盐/糖/茶/咖啡/巧克力/高汞鱼)在 < 阈值月龄出现。

食谱覆盖 6–9 / 9–12 / 12–18 / 18–24 各月龄段、puree/mash/coarse/chunk 各质地、早/午/晚/加餐各餐次。

---

## 7. 测试策略(spec §11:红线 100% 覆盖)

**红线(每组规则一个测试文件,参数化):**
- `test_age.py`:数据驱动 age_rule 的边界
- `test_honey.py`:蜂蜜 @6m=block、@12m=ok、@18m=ok
- `test_salt_sugar.py`:盐 @6m=block、@12m=ok;糖 @18m=block、@24m=ok
- `test_caffeine.py`:茶/咖啡/巧克力 @6/12/24m =block(全阶段)
- `test_forbidden.py`:高汞鱼/河豚 任意月龄=block
- `test_allergen.py`:命中 confirmed/avoidance=block;不命中=ok
- `test_choking.py`:forbidden=block;needs_processing+puree=ok、+chunk=block
- `test_recipe_age_range.py`:范围内=ok、超龄/低龄=block
- `test_new_high_allergen.py`:未尝试=warn、已尝试=ok

**engine**:组合测试(一个食材违规→整食谱 block;`filter_recipes` 只返回 allowed)

**seed_validate**:结构错误食谱(蜂蜜+min_age6 / needs_processing+chunk / min_age>max_age / 引用不存在食材)→ 违规

**loader**:`JSON→入库`、违规拒绝、`幂等重跑`(第二次运行不产生重复行)

**安全断言**:对每个年龄段(6/9/12/18/24m),DB 中不存在任何"违规食谱"(全量扫库 + 规则引擎)

---

## 8. 实现活动(非设计决策)

- **联网查权威依据**:实现阶段用 WebSearch 查中国营养学会《中国居民膳食指南》婴儿卷、WHO 婴幼儿喂养建议、儿科指南,实锤红线阈值 + 食材 min_age + 食谱搭配思路。种子数据为**原创重写**(参考来源标注 `source_note`),不复制原文。
- **Python 解释器**:沿用 P1 的 conda `py311`(绝对路径,见记忆 `env-setup`)。新依赖:无(JSON 标准库;`pyyaml` 不需要)。

---

## 9. P2 完成标准(Definition of Done)

- `python -m app.seed load` 把 ~20 食材 + ~15 食谱入库(违规条目拒绝并打印)
- 规则引擎红线单测全绿,每组规则边界覆盖
- `filter_recipes` 对任意 BabyContext 只返回合法食谱
- 全量扫库:任何年龄段都无违规食谱
- 全测试套件(P1 + P2)绿
- 代码 commit 到 `main`(走 P1 同款 SDD 流程)
