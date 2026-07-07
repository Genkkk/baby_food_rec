// Response types for the baby-food-rec backend.
// Shapes are derived from the FastAPI routers + pydantic schemas in
// backend/app/ (verified 2026-07-06). See lib/api.ts for the API surface.

export interface User {
  id: number;
  phone: string;
  nickname: string | null;
}

export interface Baby {
  id: number;
  name: string;
  birth_date: string;
  age_months: number;
  gender: string | null;
}

export interface Allergens {
  confirmed: string[];
  avoidance: string[];
}

export interface Preferences {
  liked: string[];
  disliked: string[];
}

/**
 * A recipe pick in its summary form — the shape the recommend pipeline returns
 * for each meal slot (recipe summary built in P5b Task 3). `texture` is null
 * when the recipe has no texture recorded; `tags` may be empty.
 */
export interface MealPick {
  recipe_id: number;
  name: string;
  texture: string | null;
  prep_min: number;
  cook_min: number;
  tags: string[];
}

/** A single day's plan: maps each meal slot to a recipe pick (or null when empty). */
export interface DailyMeals {
  [meal: string]: MealPick | null;
}

export interface RecommendResponse {
  meals: DailyMeals;
  llm_explanation: string | null;
}

export interface ByIngredientsResponse extends RecommendResponse {
  missing: string[];
}
