from datetime import date
from app.schemas import BabyCreate, BabyUpdate, AllergenUpdate, PreferenceUpdate


def test_baby_create():
    b = BabyCreate(name="小宝", birth_date=date(2025, 11, 5))
    assert b.name == "小宝"
    assert b.gender is None


def test_baby_update_partial():
    u = BabyUpdate(name="大宝")
    assert u.name == "大宝"
    assert u.birth_date is None


def test_allergen_update():
    a = AllergenUpdate(confirmed=["蛋"], avoidance=["鱼"])
    assert a.confirmed == ["蛋"]


def test_preference_update():
    p = PreferenceUpdate(liked=["牛肉"], disliked=["胡萝卜"])
    assert p.disliked == ["胡萝卜"]
