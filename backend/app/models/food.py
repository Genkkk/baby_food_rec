from sqlalchemy import Enum, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import ChokingHazardLevel, MealType, Texture


class Ingredient(Base):
    __tablename__ = "ingredients"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    category: Mapped[str] = mapped_column(String(32), index=True)
    min_age_months: Mapped[int] = mapped_column(Integer)
    allergen_group: Mapped[str | None] = mapped_column(String(32), index=True)
    choking_hazard_level: Mapped[ChokingHazardLevel] = mapped_column(
        Enum(ChokingHazardLevel), default=ChokingHazardLevel.none
    )
    nutrition: Mapped[dict] = mapped_column(JSON, default=dict)
    safety_notes: Mapped[str | None] = mapped_column(String(512))


class Recipe(Base):
    __tablename__ = "recipes"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(128), index=True)
    min_age: Mapped[int] = mapped_column(Integer, index=True)
    max_age: Mapped[int] = mapped_column(Integer, index=True)
    texture: Mapped[Texture] = mapped_column(Enum(Texture), index=True)
    meal_type: Mapped[MealType] = mapped_column(Enum(MealType), index=True)
    steps: Mapped[list] = mapped_column(JSON, default=list)
    portions_by_age: Mapped[dict] = mapped_column(JSON, default=dict)
    nutrition: Mapped[dict] = mapped_column(JSON, default=dict)
    prep_min: Mapped[int] = mapped_column(Integer, default=0)
    cook_min: Mapped[int] = mapped_column(Integer, default=0)
    source_note: Mapped[str | None] = mapped_column(String(256))
    tags: Mapped[list] = mapped_column(JSON, default=list)

    ingredients: Mapped[list["RecipeIngredient"]] = relationship(
        back_populates="recipe", cascade="all, delete-orphan"
    )


class RecipeIngredient(Base):
    __tablename__ = "recipe_ingredients"

    recipe_id: Mapped[int] = mapped_column(
        ForeignKey("recipes.id", ondelete="CASCADE"), primary_key=True
    )
    ingredient_id: Mapped[int] = mapped_column(
        ForeignKey("ingredients.id", ondelete="CASCADE"), primary_key=True
    )
    amount: Mapped[str] = mapped_column(String(64))
    unit: Mapped[str] = mapped_column(String(32))

    recipe: Mapped["Recipe"] = relationship(back_populates="ingredients")
