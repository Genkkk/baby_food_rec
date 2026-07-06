from datetime import date
from pydantic import BaseModel


class SendCodeRequest(BaseModel):
    phone: str


class LoginRequest(BaseModel):
    phone: str
    code: str


class BabyCreate(BaseModel):
    name: str
    birth_date: date
    gender: str | None = None


class BabyUpdate(BaseModel):
    name: str | None = None
    birth_date: date | None = None
    gender: str | None = None


class AllergenUpdate(BaseModel):
    confirmed: list[str]
    avoidance: list[str]


class PreferenceUpdate(BaseModel):
    liked: list[str]
    disliked: list[str]


class FeedbackRequest(BaseModel):
    recipe_id: int
    status: str
    rating: str | None = None
    note: str | None = None
    daily_plan_id: int | None = None


class SwapRequest(BaseModel):
    meal: str
    exclude_recipe_id: int


class ByIngredientsRequest(BaseModel):
    meal: str
    ingredients: list[str]
