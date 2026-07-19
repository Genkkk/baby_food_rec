from app.models.enums import ChokingHazardLevel
from app.models.food import Ingredient
from app.seed.loader import load_ingredients

NEW_INGREDIENTS = [
    "鸡肝", "红薯", "紫薯", "山药", "燕麦", "玉米", "小米", "香蕉", "牛油果", "蓝莓",
    "番茄", "豌豆", "洋葱", "虾", "奶酪", "核桃油", "亚麻籽油", "羊肉", "紫菜", "柠檬",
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
        assert ing.choking_hazard_level == ChokingHazardLevel.needs_processing, (
            f"{n} 未标 needs_processing"
        )
