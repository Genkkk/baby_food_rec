/**
 * Explore's lookup + filtering helpers — pure, no React.
 *
 * The "Can baby eat X?" answer is computed by the *safety engine itself*:
 * we wrap the food in a synthetic single-ingredient recipe and run
 * checkRecipe, so the Explore answer can never drift from the rules the
 * planner enforces. Library filtering mirrors the agent's diet/approach
 * gates as closely as practical client-side.
 */

import { monthsLabel } from "@/lib/format";
import { FOODS, foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import type { SourceKey } from "@/components/source-badge";
import { timeStated } from "@/components/recipes/recipe-source";
import { checkRecipe, type SafetyContext } from "@/lib/domain/safety";
import type {
  BabyProfile,
  Food,
  MealSlot,
  Recipe,
  SafetyVerdict,
  StageId,
} from "@/lib/domain/types";

/** Shared food index for verdicts (built once per module). */
export const FOOD_INDEX: Map<string, Food> = foodIndex();

/** The engine's blocking redline codes (see safety.ts) — shown in berry. */
const REDLINE_CODES = new Set([
  "honey_under_24m",
  "added_salt_under_12m",
  "added_sugar_under_24m",
  "caffeine",
  "juice_under_12m",
  "always_forbidden",
]);

/** Minimum age each redline lifts at (null = never for babies). */
const REDLINE_MIN_AGE: Record<string, number | null> = {
  honey_under_24m: 24,
  added_salt_under_12m: 12,
  juice_under_12m: 12,
  added_sugar_under_24m: 24,
  caffeine: 24,
  always_forbidden: null,
};

/** Source badges per engine code — one set per redline (brief §8). */
const CODE_SOURCES: Record<string, SourceKey[]> = {
  honey_under_24m: ["FDA", "AAP"],
  added_salt_under_12m: ["NHS"],
  added_sugar_under_24m: ["AAP"],
  caffeine: ["AAP"],
  juice_under_12m: ["AAP"],
  always_forbidden: ["FDA"],
  food_under_min_age: ["AAP"],
  recipe_age_out_of_range: ["AAP"],
  choking_needs_processing: ["AAP"],
  choking_shape_rule: ["AAP"],
  allergen_match: [],
};

export function sourcesForCode(code: string): SourceKey[] {
  return CODE_SOURCES[code] ?? [];
}

/** Sources for a warn-level string (matched on the engine's own wording). */
export function sourcesForWarning(warning: string): SourceKey[] {
  if (warning.startsWith("First ")) return ["LEAP", "AAP"];
  if (warning.startsWith("Rice-based")) return ["FDA"];
  return [];
}

/** Badges for a recipe's sourceNote, matched on its guidance body. */
export function sourcesForText(text: string): SourceKey[] {
  const t = text.toLowerCase();
  const out: SourceKey[] = [];
  if (t.includes("nhs") || t.includes("start4life")) out.push("NHS");
  if (t.includes("leap") || t.includes("niaid")) out.push("LEAP");
  if (t.includes("fda")) out.push("FDA");
  if (t.includes("who")) out.push("WHO");
  if (t.includes("usda")) out.push("USDA");
  if (t.includes("aap")) out.push("AAP");
  return out;
}

/** Zip the verdict's parallel arrays so each message can carry its badges. */
export function verdictMessages(verdict: SafetyVerdict): { code: string; message: string }[] {
  return verdict.messages.map((message, i) => ({ code: verdict.codes[i] ?? "", message }));
}

/**
 * The synthetic single-ingredient recipe that lets the safety engine answer
 * "can baby eat X?": one serving, puree texture (so the engine's redline and
 * age rules speak; the choking-shape guidance comes from the food row).
 */
export function lookupRecipe(food: Food): Recipe {
  return {
    id: "lookup-" + food.id,
    name: food.name,
    minAgeMonths: food.minAgeMonths,
    maxAgeMonths: 24,
    stage: 1,
    texture: "puree",
    mealSlots: [],
    approach: ["puree", "blw", "mixed"],
    prepMin: 0,
    cookMin: 0,
    steps: [],
    ingredients: [{ foodId: food.id, amountUs: "", amountMetric: "" }],
    nutritionPerServing: {},
    tags: [],
    // Synthetic: not a published recipe, so it points at its own food guide.
    source: { publisher: "TinyTable", title: food.name, url: "/foods/" + food.id, accessed: "" },
  };
}

export type LookupKind = "yes" | "not_yet" | "avoided" | "redline";

export interface LookupAnswer {
  kind: LookupKind;
  /** The chip line, e.g. "Yes, from 6 months". */
  headline: string;
  verdict: SafetyVerdict;
}

/** The personal answer for one food, from the engine for this baby. */
export function answerFor(food: Food, ctx: SafetyContext): LookupAnswer {
  const verdict = checkRecipe(lookupRecipe(food), FOOD_INDEX, ctx);
  if (!verdict.blocked) {
    return { kind: "yes", headline: "Yes, from " + food.minAgeMonths + " months", verdict };
  }
  if (verdict.codes.includes("allergen_match")) {
    return { kind: "avoided", headline: "On your avoid list", verdict };
  }
  const redline = verdict.codes.find((c) => REDLINE_CODES.has(c));
  if (redline !== undefined) {
    const minAge = REDLINE_MIN_AGE[redline];
    return {
      kind: "redline",
      headline: minAge === null ? "Not for babies" : "Not before " + monthsLabel(minAge),
      verdict,
    };
  }
  return { kind: "not_yet", headline: "Not yet: starts at " + food.minAgeMonths + " months", verdict };
}

/** Search FOODS by name substring, top 6, data order. */
export function searchFoods(query: string, limit = 6): Food[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return FOODS.filter((f) => f.name.toLowerCase().includes(q)).slice(0, limit);
}

// ---------- library filtering ----------

/**
 * Client-side mirror of agent.ts's private violatesDietStyle — kept
 * line-for-line so the library shows the same recipes the planner may pick.
 */
export function violatesDietStyle(
  recipe: Recipe,
  foods: ReadonlyMap<string, Food>,
  style: BabyProfile["dietStyle"],
): boolean {
  if (style === "none") return false;
  const ings = recipe.ingredients.map((i) => foods.get(i.foodId)).filter(Boolean) as Food[];
  const cats = new Set(ings.map((f) => f.category));
  const hasMeat = ings.some((f) => f.category === "meat");
  const hasFish = ings.some((f) => f.category === "fish");
  const hasDairy = ings.some((f) => f.category === "dairy");
  const hasEgg = ings.some((f) => f.category === "egg");
  const hasPork = recipe.ingredients.some(
    (i) => i.foodId === "pork" || i.foodId === "bacon" || i.foodId === "ham" || i.foodId === "sausage",
  );
  const hasShellfish = ings.some((f) => f.allergenGroup === "shellfish");
  const hasGluten = ings.some((f) => f.allergenGroup === "wheat");

  switch (style) {
    case "vegetarian":
      return hasMeat || hasFish;
    case "vegan":
      return (
        hasMeat || hasFish || hasDairy || hasEgg ||
        recipe.ingredients.some((i) => i.foodId === "honey")
      );
    case "pescatarian":
      return hasMeat;
    case "halal":
      return hasPork;
    case "kosher":
      return hasPork || hasShellfish || (hasMeat && hasDairy);
    case "gluten_free":
      return (
        hasGluten ||
        (cats.has("grain") &&
          recipe.ingredients.some((i) => {
            const f = foods.get(i.foodId);
            return (
              f?.id === "bread-whole-wheat" || f?.id === "pasta-small" ||
              f?.id === "couscous" || f?.id === "flour-tortilla"
            );
          }))
      );
  }
  return false;
}

export interface LibraryFilters {
  stage: StageId | "all";
  slot: MealSlot | "any";
  /** ≤ 15 min prep + cook. */
  quick: boolean;
  iron: boolean;
  freezer: boolean;
  vegetarian: boolean;
  query: string;
}

export const DEFAULT_LIBRARY_FILTERS: LibraryFilters = {
  stage: "all",
  slot: "any",
  quick: false,
  iron: false,
  freezer: false,
  vegetarian: false,
  query: "",
};

/** Iron-rich test shared with the planner/tracker semantics. */
export function isIronRichRecipe(recipe: Recipe): boolean {
  return recipe.tags.includes("iron-rich") || (recipe.nutritionPerServing.ironMg ?? 0) >= 1.5;
}

/**
 * Filter the recipe library. The profile's feeding approach and diet style
 * are ALWAYS applied (they mirror the planner's gates); the chip filters and
 * search narrow on top. A null profile skips the personal gates only.
 */
export function filterRecipes(
  recipes: Recipe[],
  filters: LibraryFilters,
  foods: ReadonlyMap<string, Food>,
  profile: BabyProfile | null,
): Recipe[] {
  const q = filters.query.trim().toLowerCase();
  return recipes.filter((r) => {
    if (profile && !r.approach.includes(profile.feedingApproach)) return false;
    if (profile && violatesDietStyle(r, foods, profile.dietStyle)) return false;
    if (filters.stage !== "all" && r.stage !== filters.stage) return false;
    if (filters.slot !== "any" && !r.mealSlots.includes(filters.slot)) return false;
    // "15 min or less" needs a stated time: unknown (0) is not quick.
    if (filters.quick && (!timeStated(r) || r.prepMin + r.cookMin > 15)) return false;
    if (filters.iron && !isIronRichRecipe(r)) return false;
    if (filters.freezer && !r.tags.includes("freezer-friendly")) return false;
    if (filters.vegetarian && violatesDietStyle(r, foods, "vegetarian")) return false;
    if (q) {
      const inName = r.name.toLowerCase().includes(q);
      const inIngredient = r.ingredients.some((i) => {
        const f = foods.get(i.foodId);
        return f !== undefined && f.name.toLowerCase().includes(q);
      });
      if (!inName && !inIngredient) return false;
    }
    return true;
  });
}

/** All library recipes in data order. */
export function allRecipes(): Recipe[] {
  return RECIPES;
}
