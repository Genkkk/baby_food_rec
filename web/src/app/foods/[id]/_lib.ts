import { FOODS, foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { lookupRecipe, sourcesForCode, sourcesForWarning } from "@/components/explore/lookup-engine";
import type { FaqEntry } from "@/components/landing/faq";
import { checkRecipe } from "@/lib/domain/safety";
import type { Food, Recipe } from "@/lib/domain/types";
import type { SourceKey } from "@/components/source-badge";

/**
 * Pure helpers behind the programmatic food guides (TT-19).
 *
 * Each /foods/<id> page is fully static: the verdicts below are the SAME
 * engine call the app makes at plan time (checkRecipe on the synthetic
 * single-ingredient recipe), run for five AAP well-visit ages with a
 * neutral profile — no avoid list, no exposures. Age rules and redlines
 * therefore can never disagree between the guide and the app.
 */

export const AGE_BANDS = [6, 9, 12, 18, 24] as const;

export type BandVerdict = "safe" | "not_yet" | "never";

export interface AgeRow {
  ageMonths: number;
  verdict: BandVerdict;
  /** Strongest engine message, verbatim (null when safe). */
  message: string | null;
  sources: SourceKey[];
}

const INDEX = foodIndex();

const NEVER_CODES = new Set(["always_forbidden"]);

/** Most specific violation first — one line per age band. */
const CODE_PRIORITY = [
  "always_forbidden",
  "honey_under_24m",
  "added_salt_under_12m",
  "added_sugar_under_24m",
  "caffeine",
  "juice_under_12m",
  "choking_needs_processing",
  "choking_shape_rule",
  "allergen_match",
  "food_under_min_age",
  "recipe_age_out_of_range",
  "unknown_ingredient",
];

function verdictAtAge(food: Food, ageMonths: number): AgeRow {
  const verdict = checkRecipe(lookupRecipe(food), INDEX, {
    ageMonths,
    profile: { allergenAvoid: [] },
    exposures: [],
  });
  if (!verdict.blocked) {
    return { ageMonths, verdict: "safe", message: null, sources: [] };
  }
  const code = CODE_PRIORITY.find((c) => verdict.codes.includes(c)) ?? verdict.codes[0];
  const message = verdict.messages[verdict.codes.indexOf(code)] ?? null;
  return {
    ageMonths,
    verdict: NEVER_CODES.has(code) ? "never" : "not_yet",
    message,
    sources: sourcesForCode(code),
  };
}

/** The verdict table for one food: AAP well-visit ages 6–24 months. */
export function verdictRows(food: Food): AgeRow[] {
  return AGE_BANDS.map((age) => verdictAtAge(food, age));
}

/** First band at which the food is safe (null = never in the 6–24 window). */
export function firstSafeAge(food: Food): number | null {
  return verdictRows(food).find((r) => r.verdict === "safe")?.ageMonths ?? null;
}

/** Choking guidance: the food's own shape rule, or the processing rule. */
export function chokingGuidance(food: Food): string | null {
  if (food.chokingHazard === "age_shape_rule") {
    return food.shapeRule ?? food.name + " needs a specific safe cut for young eaters.";
  }
  if (food.chokingHazard === "needs_processing") {
    return (
      food.name +
      " is a choking hazard unless fully puréed, mashed or spread thin. Never serve it whole or as a glop."
    );
  }
  return null;
}

/**
 * First-taste guidance for Big-9 allergens: the engine's own warning line,
 * verbatim (it fires because the neutral profile has no exposures).
 */
export function firstTasteGuidance(food: Food): string | null {
  if (food.allergenGroup === null) return null;
  const verdict = checkRecipe(lookupRecipe(food), INDEX, {
    ageMonths: 12,
    profile: { allergenAvoid: [] },
    exposures: [],
  });
  return verdict.warnings.find((w) => w.startsWith("First ")) ?? null;
}

/** Source badges for the first-taste line (LEAP + AAP). */
export function firstTasteSources(food: Food): SourceKey[] {
  const warning = firstTasteGuidance(food);
  return warning !== null ? sourcesForWarning(warning) : [];
}

/** Recipes that put this food on the table, data order, capped. */
export function relatedRecipes(food: Food, limit = 6): Recipe[] {
  return RECIPES.filter((r) => r.ingredients.some((i) => i.foodId === food.id)).slice(0, limit);
}

/** "Strawberries" / "Peanut butter" — names trimmed for headings. */
export function shortName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}

/** One-line answer for the H1 sub and the FAQ (derived from the engine). */
export function summaryLine(food: Food): string {
  const rows = verdictRows(food);
  const first = firstSafeAge(food);
  if (first === null) {
    const never = rows.find((r) => r.verdict === "never");
    return (never?.message ?? shortName(food.name) + " isn't served to babies in the first two years.");
  }
  if (first === AGE_BANDS[0]) {
    return "Yes, " + shortName(food.name).toLowerCase() + " works from " + food.minAgeMonths + " months.";
  }
  return first >= 24 ? "Yes, from " + first / 12 + " years." : "Yes, from about " + first + " months.";
}

export function metaFor(food: Food): { title: string; description: string } {
  const name = shortName(food.name);
  return {
    title: "Can baby eat " + name.toLowerCase() + "?",
    description:
      "Can babies eat " +
      name.toLowerCase() +
      "? " +
      summaryLine(food) +
      " Age-by-age verdicts, safe serving shapes, nutrition and easy recipes from TinyTable's safety engine.",
  };
}

/** Two Q&As per food for the FAQPage JSON-LD. */
export function foodFaqs(food: Food): FaqEntry[] {
  const name = shortName(food.name);
  const lower = name.toLowerCase();
  const q1 =
    "Can babies eat " + lower + "?";
  const a1 = summaryLine(food) + " Educational guidance from TinyTable's safety engine. Always check with your pediatrician.";
  const shape = chokingGuidance(food);
  const a2 = shape !== null
    ? shape
    : "Serve " + lower + " soft, small and squishable: pieces that pass the squeeze test between two fingers are the right size for little eaters.";
  return [
    { question: q1, answer: a1 },
    { question: "How should I serve " + lower + " to my baby?", answer: a2 },
  ];
}

/** Food by id (for the page + tests). */
export function foodById(id: string): Food | undefined {
  return FOODS.find((f) => f.id === id);
}
