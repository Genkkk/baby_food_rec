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

/** How urgent a safety note reads: hazards first, then first-taste watch notes, then tips. */
function safetyWeight(note: string): number {
  if (/chok|never|do not|don't|avoid|not safe|honey|whole (nut|grape)|hazard|swallow/i.test(note)) return 3;
  if (/first .*taste|allergen|reaction|watch/i.test(note)) return 2;
  return 1;
}

/**
 * One callout per meal (simplification plan): de-duplicate the pick's safety
 * notes and order them by urgency. `lead` goes in the Callout; `rest` stays
 * on the card as plain lines. Every note is kept verbatim; nothing is dropped.
 */
export function prioritizeSafety(notes: readonly string[]): { lead: string | null; rest: string[] } {
  const seen = new Set<string>();
  const unique = notes.filter((n) => {
    const key = n.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const ordered = unique
    .map((note, i) => ({ note, i, w: safetyWeight(note) }))
    .sort((a, b) => b.w - a.w || a.i - b.i)
    .map((x) => x.note);
  return { lead: ordered[0] ?? null, rest: ordered.slice(1) };
}
