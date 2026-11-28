import {
  ALLERGEN_LABELS,
  type AllergenGroup,
  type MealSlot,
  type Recipe,
} from "@/lib/domain/types";

/**
 * Small shared facts about a slot/recipe that the meal cards, the day
 * summary and the shared table render: legacy slot tones (still imported by
 * other screens), the iron-rich / first-taste rules (brief §4.1) and prep
 * time. Pure: no React.
 */

/** Legacy v4 slot tones. Kept for screens that still import them; v5 uses the slot name as the Dish/Badge tone. */
export const SLOT_TONE: Record<MealSlot, "butter" | "peach" | "mint" | "plum"> = {
  breakfast: "butter",
  lunch: "peach",
  snack: "mint",
  dinner: "plum",
};

/** Legacy v4 dot utility per slot. Kept for importers outside Today. */
export const SLOT_DOT: Record<MealSlot, string> = {
  breakfast: "bg-butter",
  lunch: "bg-peach",
  snack: "bg-mint",
  dinner: "bg-plum",
};

/** Iron-rich badge rule, identical to the planner's day summary: iron >= 1.5 mg per serving or the "iron-rich" tag. */
export function isIronRichRecipe(recipe: Recipe): boolean {
  return (recipe.nutritionPerServing.ironMg ?? 0) >= 1.5 || recipe.tags.includes("iron-rich");
}

/** "peanut" · "tree nut" · "milk": the short lowercase name used inside first-taste badges. */
export function shortAllergen(group: AllergenGroup): string {
  return ALLERGEN_LABELS[group].split(" (")[0].trim().toLowerCase();
}

/** Hands-on plus cooking time, in minutes. */
export function totalMinutes(recipe: Recipe): number {
  return recipe.prepMin + recipe.cookMin;
}
