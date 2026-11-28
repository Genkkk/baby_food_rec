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

/** Slot chip tones (v4 placemats): breakfast saffron, lunch persimmon, snack sage, dinner plum. */
export const SLOT_TONE: Record<MealSlot, "butter" | "peach" | "mint" | "plum"> = {
  breakfast: "butter",
  lunch: "peach",
  snack: "mint",
  dinner: "plum",
};

/** Background utility per slot tone (day-arc nodes, dots). */
export const SLOT_DOT: Record<MealSlot, string> = {
  breakfast: "bg-butter",
  lunch: "bg-peach",
  snack: "bg-mint",
  dinner: "bg-plum",
};

/**
 * The placemat: a full-bleed colour field per slot (spec §2, §6). `dark`
 * placemats (lunch persimmon, dinner plum) carry cream text; light ones ink.
 * Every pairing is ≥ 4.5:1 for body text.
 */
export interface Placemat {
  /** field background */
  bg: string;
  /** primary text on the field */
  ink: string;
  /** secondary text on the field */
  soft: string;
  /** a hairline / inset surface on the field */
  well: string;
  dark: boolean;
  /** Plate rim tint that reads on this field */
  plate: "butter" | "peach" | "mint" | "plum" | "paper";
}

export const SLOT_PLACEMAT: Record<MealSlot, Placemat> = {
  breakfast: { bg: "bg-butter", ink: "text-cocoa", soft: "text-cocoa/80", well: "bg-cocoa/[0.07]", dark: false, plate: "paper" },
  lunch: { bg: "bg-peach", ink: "text-white", soft: "text-white", well: "bg-white/[0.14]", dark: true, plate: "paper" },
  snack: { bg: "bg-mint", ink: "text-cocoa", soft: "text-cocoa/80", well: "bg-cocoa/[0.07]", dark: false, plate: "paper" },
  dinner: { bg: "bg-plum", ink: "text-cream", soft: "text-cream/80", well: "bg-white/[0.1]", dark: true, plate: "paper" },
};

/** Face accent per log amount: loved pink/berry · some butter · none sky. */
export const AMOUNT_TONE: Record<"loved" | "some" | "none", { chip: ChipTone; border: string; ring: string }> = {
  loved: { chip: "berry", border: "border-berry", ring: "ring-berry" },
  some: { chip: "butter", border: "border-butter", ring: "ring-butter" },
  none: { chip: "sky", border: "border-sky", ring: "ring-sky" },
};

/** Iron-rich badge rule, identical to the planner’s day summary: iron ≥ 1.5 mg per serving or the "iron-rich" tag. */
export function isIronRichRecipe(recipe: Recipe): boolean {
  return (recipe.nutritionPerServing.ironMg ?? 0) >= 1.5 || recipe.tags.includes("iron-rich");
}

/** "peanut" · "tree nut" · "milk" — the short lowercase name used inside first-taste badges. */
export function shortAllergen(group: AllergenGroup): string {
  return ALLERGEN_LABELS[group].split(" (")[0].trim().toLowerCase();
}