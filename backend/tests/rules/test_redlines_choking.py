from app.models.enums import ChokingHazardLevel, Texture
from app.rules.context import ResolvedRecipe
from app.rules.redlines import choking_rule


def test_forbidden_level_blocked(ingredient, recipe, ctx):
    nut = ingredient(name="整粒花生", choking_hazard_level=ChokingHazardLevel.forbidden)
    rr = ResolvedRecipe(recipe=recipe(texture=Texture.puree), ingredients=[nut])
    v = choking_rule(rr, ctx(age_months=12))
    assert len(v) == 1 and v[0].rule == "choking_forbidden" and v[0].severity == "block"


def test_needs_processing_ok_in_puree(ingredient, recipe, ctx):
    pb = ingredient(name="花生酱", choking_hazard_level=ChokingHazardLevel.needs_processing)
    rr = ResolvedRecipe(recipe=recipe(texture=Texture.puree), ingredients=[pb])
    assert choking_rule(rr, ctx(age_months=8)) == []


def test_needs_processing_ok_in_mash(ingredient, recipe, ctx):
    pb = ingredient(name="花生酱", choking_hazard_level=ChokingHazardLevel.needs_processing)
    rr = ResolvedRecipe(recipe=recipe(texture=Texture.mash), ingredients=[pb])
    assert choking_rule(rr, ctx(age_months=9)) == []


def test_needs_processing_blocked_in_chunk(ingredient, recipe, ctx):
    pb = ingredient(name="花生酱", choking_hazard_level=ChokingHazardLevel.needs_processing)
    rr = ResolvedRecipe(recipe=recipe(texture=Texture.chunk), ingredients=[pb])
    v = choking_rule(rr, ctx(age_months=18))
    assert len(v) == 1 and v[0].rule == "choking_needs_processing"


def test_none_level_ok_in_any_texture(ingredient, recipe, ctx):
    rice = ingredient(name="米粉", choking_hazard_level=ChokingHazardLevel.none)
    rr = ResolvedRecipe(recipe=recipe(texture=Texture.chunk), ingredients=[rice])
    assert choking_rule(rr, ctx(age_months=18)) == []
