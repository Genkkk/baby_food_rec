import {
  ALLERGEN_LABELS,
  type AllergenExposure,
  type AllergenGroup,
  type BabyProfile,
  type Food,
  type Recipe,
  type SafetyVerdict,
} from "./types";

/**
 * TinyTable safety engine — hard redlines run before any recommendation is
 * shown, and again on every final pick (guardrail). Ported from the original
 * Chinese-market rules engine and re-based on US/UK guidance:
 * AAP, FDA Closer to Zero, NHS Start4Life, CDC.
 *
 * Philosophy: data flags drive filtering, but hard age floors are enforced in
 * code so a data-entry mistake can never reach a baby.
 */

// ---- Code-level backstops (independent of the food database) -------------

/** Infant botulism: FDA/AAP say no honey before 12 months. Product owner rule (2026-11-29): TinyTable waits until 24 months. */
export const HONEY_MIN_AGE = 24;
/** Developing kidneys — no added salt in the first year. */
export const SALT_MIN_AGE = 12;
/** Added sugar — AAP: avoid before 24 months. */
export const SUGAR_MIN_AGE = 24;
/** No caffeine at all in the first two years. */
export const CAFFEINE_MAX_AGE = 24;
/** Juice is not recommended under 12 months (AAP). */
export const JUICE_MIN_AGE = 12;

const HONEY_IDS = new Set(["honey"]);
const ADDED_SALT_IDS = new Set(["salt", "soy-sauce", "stock-broth", "bacon", "ham", "sausage", "deli-meat", "feta"]);
const ADDED_SUGAR_IDS = new Set(["sugar", "maple-syrup", "brown-sugar", "jam", "chocolate", "juice"]);
const CAFFEINE_IDS = new Set(["tea", "coffee", "chocolate", "matcha"]);
const ALCOHOL_IDS = new Set(["wine", "beer", "cooking-wine", "vanilla-extract"]);
/** FDA "fish to avoid" for young children — high mercury. */
const HIGH_MERCURY_IDS = new Set([
  "shark",
  "swordfish",
  "king-mackerel",
  "tilefish",
  "bigeye-tuna",
  "orange-roughy",
  "marlin",
]);
/** Never for babies: raw/unpasteurized risk items. */
const ALWAYS_FORBIDDEN_IDS = new Set([
  ...ALCOHOL_IDS,
  ...HIGH_MERCURY_IDS,
  "raw-fish-sushi",
  "raw-egg",
  "unpasteurized-milk",
  "unpasteurized-cheese",
  "raw-sprouts",
]);
/** Rice-based ids (arsenic rotation) — plus the "rice-based" food tag. */
const RICE_IDS = new Set(["white-rice", "brown-rice", "rice-cereal", "rice", "rice-cakes"]);

/**
 * Backstop id match that tolerates database variants: exact hit, or a
 * prefix relationship in either direction ("choc" ~ "chocolate",
 * "juice" ~ "juice-apple"). Guards against a renamed row silently
 * dodging a redline.
 */
function idMatches(id: string, canonical: string): boolean {
  if (id === canonical) return true;
  if (canonical.length >= 3 && id.startsWith(canonical)) return true;
  if (id.length >= 3 && canonical.startsWith(id)) return true;
  return false;
}

function inSet(id: string, set: Set<string>): boolean {
  // Foods that merely *contain* a redline word but are safe (e.g. sugar snap
  // peas are a vegetable, not added sugar).
  if (EXEMPT_IDS.has(id)) return false;
  for (const c of set) if (idMatches(id, c)) return true;
  return false;
}

const EXEMPT_IDS = new Set(["sugar-snap-peas", "sun-dried-tomatoes"]);

/** Textures in which a needs-processing food is safe (already ground up). */
const SAFE_TEXTURES_FOR_PROCESSING = new Set(["puree", "mash"]);

export interface SafetyContext {
  ageMonths: number;
  profile: Pick<BabyProfile, "allergenAvoid">;
  exposures: AllergenExposure[];
}

interface Violation {
  code: string;
  block: boolean;
  message: string;
}

function ingFood(recipe: Recipe, foods: Map<string, Food>): Food[] {
  return recipe.ingredients
    .map((i) => foods.get(i.foodId))
    .filter((f): f is Food => f != null);
}

/**
 * Full verdict for one recipe against one baby. Also returns warnings for
 * non-blocking but important notes (e.g. first allergen taste).
 */
export function checkRecipe(
  recipe: Recipe,
  foods: Map<string, Food>,
  ctx: SafetyContext,
): SafetyVerdict {
  const violations: Violation[] = [];
  const { ageMonths } = ctx;
  const ings = ingFood(recipe, foods);
  const ingIds = new Set(recipe.ingredients.map((i) => i.foodId));
  const unknown = [...ingIds].filter((id) => !foods.has(id));
  for (const id of unknown) {
    violations.push({
      code: "unknown_ingredient",
      block: true,
      message: `Unknown ingredient "${id}": blocked pending database review.`,
    });
  }

  // 1. Age window of the recipe itself
  if (ageMonths < recipe.minAgeMonths || ageMonths > recipe.maxAgeMonths) {
    violations.push({
      code: "recipe_age_out_of_range",
      block: true,
      message: `Suited to ${recipe.minAgeMonths}–${recipe.maxAgeMonths} months; your baby is ${ageMonths} months.`,
    });
  }

  // 2. Hard redlines by ingredient id (code backstop)
  for (const id of ingIds) {
    if (inSet(id, HONEY_IDS) && ageMonths < HONEY_MIN_AGE) {
      violations.push({
        code: "honey_under_24m",
        block: true,
        message: "No honey before 2 years. Medical guidance sets the minimum at 12 months (infant botulism risk); TinyTable waits until age 2 to be extra careful.",
      });
    }
    if (inSet(id, ADDED_SALT_IDS) && ageMonths < SALT_MIN_AGE) {
      violations.push({
        code: "added_salt_under_12m",
        block: true,
        message: "Added salt isn't used in the first year: baby kidneys can't handle it yet.",
      });
    }
    if (inSet(id, ADDED_SUGAR_IDS) && ageMonths < SUGAR_MIN_AGE) {
      violations.push({
        code: "added_sugar_under_24m",
        block: true,
        message: "Added sugar is kept out before 24 months (AAP guidance).",
      });
    }
    if (inSet(id, CAFFEINE_IDS) && ageMonths <= CAFFEINE_MAX_AGE) {
      violations.push({
        code: "caffeine",
        block: true,
        message: "Caffeine (tea, coffee, chocolate) isn't for under-2s.",
      });
    }
    if (inSet(id, ALWAYS_FORBIDDEN_IDS)) {
      const reason = inSet(id, HIGH_MERCURY_IDS)
        ? "High-mercury fish: the FDA lists it as 'avoid' for children."
        : "Not safe for babies (raw, unpasteurized or alcohol).";
      violations.push({ code: "always_forbidden", block: true, message: reason });
    }
    if (inSet(id, new Set(["juice"])) && ageMonths < JUICE_MIN_AGE) {
      violations.push({
        code: "juice_under_12m",
        block: true,
        message: "No juice before 12 months (AAP): mashed fruit or water instead.",
      });
    }
  }

  // 3. Ingredient minimum ages + allergen avoidance
  const avoid = new Set(ctx.profile.allergenAvoid);
  for (const f of ings) {
    if (ageMonths < f.minAgeMonths) {
      violations.push({
        code: "food_under_min_age",
        block: true,
        message: `${f.name} starts at ${f.minAgeMonths} months; your baby is ${ageMonths} months.`,
      });
    }
    if (f.allergenGroup && avoid.has(f.allergenGroup)) {
      violations.push({
        code: "allergen_match",
        block: true,
        message: `${f.name} is on your avoid list${f.allergenGroup ? ` (${ALLERGEN_LABELS[f.allergenGroup]})` : ""}.`,
      });
    }
  }

  // 4. Choking hazards
  for (const f of ings) {
    if (f.chokingHazard === "needs_processing") {
      const safeShape = SAFE_TEXTURES_FOR_PROCESSING.has(recipe.texture) ||
        recipe.tags.includes("shape-safe-prep");
      if (!safeShape) {
        violations.push({
          code: "choking_needs_processing",
          block: true,
          message: `${f.name} is a choking hazard unless fully puréed/mashed, this recipe isn't.`,
        });
      }
    }
    if (f.chokingHazard === "age_shape_rule") {
      const handled =
        SAFE_TEXTURES_FOR_PROCESSING.has(recipe.texture) ||
        recipe.tags.includes("shape-safe-prep");
      if (!handled) {
        violations.push({
          code: "choking_shape_rule",
          block: true,
          message: f.shapeRule
            ? `${f.name}: ${f.shapeRule}`
            : `${f.name} needs a specific safe cut for young eaters.`,
        });
      }
    }
  }

  // 5. Warnings (non-blocking)
  const warnings: string[] = [];
  const triedGroups = new Set(ctx.exposures.map((e) => e.group));
  const reacting = new Set(
    ctx.exposures.filter((e) => e.status === "reacted").map((e) => e.group),
  );
  for (const f of ings) {
    if (f.allergenGroup && !triedGroups.has(f.allergenGroup) && !avoid.has(f.allergenGroup)) {
      warnings.push(
        `First ${ALLERGEN_LABELS[f.allergenGroup].toLowerCase()} taste: start small (½ tsp) early in the day and watch closely.`,
      );
      break; // one warning per recipe is enough
    }
  }
  if (
    ageMonths < 24 &&
    ings.some((f) => inSet(f.id, RICE_IDS) || f.tags?.includes("rice-based"))
  ) {
    warnings.push("Rice-based: vary grains across the day to keep arsenic intake low (FDA advice).");
  }
  if (reacting.size > 0) {
    const names = [...reacting].map((g) => ALLERGEN_LABELS[g].toLowerCase()).join(", ");
    warnings.push(`You logged a reaction to ${names}. Double-check ingredients with your pediatrician.`);
  }

  const blocking = violations.filter((v) => v.block);
  return {
    blocked: blocking.length > 0,
    codes: blocking.map((v) => v.code),
    messages: blocking.map((v) => v.message),
    warnings,
  };
}

/** Groups introduced by a recipe that the baby has never tried. */
export function introducedAllergens(
  recipe: Recipe,
  foods: Map<string, Food>,
  exposures: AllergenExposure[],
  avoid: AllergenGroup[],
): AllergenGroup[] {
  const tried = new Set(exposures.map((e) => e.group));
  const avoidSet = new Set(avoid);
  const out = new Set<AllergenGroup>();
  for (const ing of recipe.ingredients) {
    const f = foods.get(ing.foodId);
    if (
      f?.allergenGroup &&
      !tried.has(f.allergenGroup) &&
      !avoidSet.has(f.allergenGroup)
    ) {
      out.add(f.allergenGroup);
    }
  }
  return [...out];
}
