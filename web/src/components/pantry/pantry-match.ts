/**
 * "Cook from what you have": pure matching of the recipe library against
 * the foods on hand. Uses the same personal gates as the library (feeding
 * approach + diet style via filterRecipes) and drops anything the safety
 * engine blocks for this baby, so nothing here contradicts the planner.
 */

import { DEFAULT_LIBRARY_FILTERS, FOOD_INDEX, allRecipes, filterRecipes } from "@/components/explore/lookup-engine";
import { checkRecipe, type SafetyContext } from "@/lib/domain/safety";
import type { BabyProfile, Recipe } from "@/lib/domain/types";

export interface PantryMatch {
  recipe: Recipe;
  /** Ingredient food ids not on hand, in recipe order. */
  missing: string[];
}

/**
 * Recipes you can make now (nothing missing) and ones a single item away,
 * ready first, then by fewest missing, then quickest. Empty pantry → [].
 */
export function matchPantry(
  pantryIds: readonly string[],
  profile: BabyProfile | null,
  ctx: SafetyContext | null,
  maxMissing = 1,
): PantryMatch[] {
  if (pantryIds.length === 0) return [];
  const have = new Set(pantryIds);
  const out: PantryMatch[] = [];
  for (const recipe of filterRecipes(allRecipes(), DEFAULT_LIBRARY_FILTERS, FOOD_INDEX, profile)) {
    const ids = recipe.ingredients.map((i) => i.foodId).filter((id, i, arr) => arr.indexOf(id) === i);
    const missing = ids.filter((id) => !have.has(id));
    if (missing.length > maxMissing) continue;
    // Must use at least one thing you actually have.
    if (missing.length === ids.length) continue;
    if (ctx && checkRecipe(recipe, FOOD_INDEX, ctx).blocked) continue;
    out.push({ recipe, missing });
  }
  return out.sort(
    (a, b) =>
      a.missing.length - b.missing.length ||
      a.recipe.prepMin + a.recipe.cookMin - (b.recipe.prepMin + b.recipe.cookMin),
  );
}
