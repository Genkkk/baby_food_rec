from app.models.enums import Texture

# 显式红线阈值(代码兜底,数据填错也拦得住)
HONEY = "蜂蜜"
SALT = "盐"
SUGAR = "糖"
HONEY_MIN_AGE = 12   # 蜂蜜 <12 月禁(肉毒杆菌)
SALT_MIN_AGE = 12    # 盐 <12 月不添加
SUGAR_MIN_AGE = 24   # 糖 <24 月禁

# 6–24 月全阶段禁(咖啡因)
CAFFEINE_INGREDIENTS = frozenset({"茶叶", "咖啡", "巧克力"})

# 任何月龄禁用(重金属/毒素/酒精)
FORBIDDEN_INGREDIENTS = frozenset({
    "鲨鱼", "剑鱼", "大金枪鱼", "河豚",
    "茶叶", "咖啡", "巧克力", "酒精",
})

# 高致敏组(渐进引入 + 首次少量观察)
HIGH_ALLERGEN_GROUPS = frozenset({"蛋", "花生", "鱼", "甲壳", "小麦", "大豆", "坚果"})

# needs_processing 食材仅可用于泥/糊质地(已磨碎形态)
SAFE_TEXTURES_FOR_PROCESSING = frozenset({Texture.puree, Texture.mash})
