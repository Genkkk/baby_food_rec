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
 * Lightweight ingredient row for picker suggestions + tried-name lookup.
 * Mirrors `GET /api/ingredients` (P5c Task 1). `allergen_group` is null when
 * the ingredient is not part of a known allergen group (most foods).
 */
export interface Ingredient {
  id: number;
  name: string;
  category: string;
  allergen_group: string | null;
}

/**
 * A baby's first-tried record for one ingredient (read-only on the profile).
 * `status` matches the backend enum (`BabyTriedIngredientStatus`):
 *   - observing_3d — within the 3-day observation window after first exposure
 *   - cleared       — observation cleared with no adverse reaction
 *   - had_reaction  — a reaction was recorded during observation
 */
export interface TriedIngredient {
  ingredient_id: number;
  first_tried_date: string;
  status: "observing_3d" | "cleared" | "had_reaction";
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
  /** Daily free-quota remaining after this call (billing v1: 3/day). 0 → next call 402s. */
  remaining_free_calls: number;
}

export interface ByIngredientsResponse extends RecommendResponse {
  missing: string[];
}
