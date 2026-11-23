import type { ChipTone } from "@/components/ui/chip";
import {
  ALLERGEN_LABELS,
  type AllergenGroup,
  type MealSlot,
  type Recipe,
} from "@/lib/domain/types";

/**
 * Small shared facts about a slot/recipe that both the meal cards and the
 * day summary strip render: the slot palette tone and the iron-rich /
 * first-taste badge rules (brief §4.1). Pure — no React.
 */

/** Slot accent tones, matching the timeline dots: breakfast butter, lunch peach, snack mint, dinner lilac. */
export const SLOT_TONE: Record<MealSlot, "butter" | "peach" | "mint" | "lilac"> = {
  breakfast: "butter",
  lunch: "peach",
  snack: "mint",
  dinner: "lilac",
};

/** Background utility per slot tone (timeline dots). */
export const SLOT_DOT: Record<MealSlot, string> = {
  breakfast: "bg-butter",
  lunch: "bg-peach",
  snack: "bg-mint",
  dinner: "bg-lilac",
};

/** Face accent per log amount, matching the palette roles: loved mint · some sky · none berry. */
export const AMOUNT_TONE: Record<"loved" | "some" | "none", { chip: ChipTone; border: string; ring: string }> = {
  loved: { chip: "mint", border: "border-mint", ring: "ring-mint" },
  some: { chip: "sky", border: "border-sky", ring: "ring-sky" },
  none: { chip: "berry", border: "border-berry", ring: "ring-berry" },
};

/** Iron-rich badge rule, identical to the planner’s day summary: iron ≥ 1.5 mg per serving or the "iron-rich" tag. */
export function isIronRichRecipe(recipe: Recipe): boolean {
  return (recipe.nutritionPerServing.ironMg ?? 0) >= 1.5 || recipe.tags.includes("iron-rich");
}

/** "peanut" · "tree nut" · "milk" — the short lowercase name used inside first-taste badges. */
export function shortAllergen(group: AllergenGroup): string {
  return ALLERGEN_LABELS[group].split(" (")[0].trim().toLowerCase();
}