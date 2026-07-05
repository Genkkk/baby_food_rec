from app.rules.context import BabyContext, Violation, ResolvedRecipe
from app.rules import redlines as R
from app.models.enums import Texture


def test_babycontext_defaults_tried_empty():
    ctx = BabyContext(age_months=8, confirmed_allergens=frozenset(), avoidance=frozenset())
    assert ctx.tried_ingredient_ids == frozenset()


def test_violation_fields():
    v = Violation(rule="honey_under_12m", severity="block", reason="x")
    assert v.rule == "honey_under_12m"
    assert v.severity == "block"


def test_constants_present():
    assert R.HONEY_MIN_AGE == 12
    assert R.SALT_MIN_AGE == 12
    assert R.SUGAR_MIN_AGE == 24
    assert "茶叶" in R.CAFFEINE_INGREDIENTS
    assert "鲨鱼" in R.FORBIDDEN_INGREDIENTS
    assert "蛋" in R.HIGH_ALLERGEN_GROUPS
    assert Texture.puree in R.SAFE_TEXTURES_FOR_PROCESSING
    assert Texture.mash in R.SAFE_TEXTURES_FOR_PROCESSING
    assert Texture.chunk not in R.SAFE_TEXTURES_FOR_PROCESSING
