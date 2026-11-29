import { foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { checkRecipe, introducedAllergens, type SafetyContext } from "./safety";
import { stageForAge } from "./stages";
import { timeStated } from "./recipe-time";
import {
  ALLERGEN_LABELS,
  TEXTURE_LABELS,
  type AllergenExposure,
  type AllergenGroup,
  type BabyProfile,
  type DayPlan,
  type Food,
  type MealSlot,
  type PlanHistoryEntry,
  type Recipe,
  type Texture,
} from "./types";

/**
 * TinyTable meal planner: rules first, then a fair coin.
 *
 *   1. Filter (hard rules): the recipe fits the slot and the feeding approach,
 *      its age window contains the baby's age, it passes the safety engine
 *      (age redlines, avoid list, choking shapes), the diet style, and it has
 *      no disliked food. While an allergen is under observation nothing new
 *      is introduced. Life modes (sick / travel) narrow to gentle, quick food.
 *   2. Narrow (soft rules, each skipped if it would empty the slot): pantry
 *      coverage, the weeknight time budget, at most one new allergen per day,
 *      a rest for recently refused recipes, and nothing served in the last
 *      2 days.
 *   3. Pick uniformly at random among what is left, never the same recipe
 *      twice in one day.
 *   4. Guardrail: every pick is re-checked by the safety engine.
 *
 * There is no AI and no scoring. `random` is injectable so tests are
 * deterministic.
 */

/** Injectable data sources: tests pass fixtures; prod uses the defaults. */
export interface AgentDeps {
  recipes: Recipe[];
  foods: Map<string, Food>;
}

export const defaultDeps: AgentDeps = {
  recipes: RECIPES,
  foods: foodIndex(),
};

export const ALL_MEAL_SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];

/** Days an allergen stays "observing" after first taste. */
export const OBSERVATION_DAYS = 2;

/** Anything served this many days back (or sooner) sits out when possible. */
export const RECENT_DAYS = 2;
/** A refused recipe rests this many days when possible. */
const REJECT_REST_DAYS = 10;

export interface AgentInput {
  profile: BabyProfile;
  date: string; // ISO date the plan is for
  history: PlanHistoryEntry[]; // recent served/swapped/rejected entries
  exposures: AllergenExposure[];
  /** Pantry mode: foods on hand. */
  pantryFoodIds?: string[];
  /** Swap mode: only refill this slot. */
  slotFocus?: MealSlot | null;
  /** Swap mode: recipe ids to exclude (e.g. the one being swapped away). */
  excludeRecipeIds?: string[];
  /** Weeknight time budget in minutes (TT-26): longer meals sit out when possible. */
  timeBudgetMin?: number;
  /** Texture step on the 9-month ladder (TT-22). Accepted for compatibility; selection is uniform. */
  textureStep?: 1 | 2 | 3;
  /** Life mode (TT-21 sick, TT-24 travel): gentle / no-cook picks only. */
  mode?: "sick" | "travel";
  /**
   * Daycare weeks (TT-10): weekdays 0=Sun..6=Sat. With `nutFree`, lunch on a
   * daycare day (the packed / daycare meal) never contains peanut or tree nuts.
   */
  daycare?: { days: number[]; nutFree: boolean } | null;
  /** Source of randomness in [0, 1). Defaults to Math.random. */
  random?: () => number;
}

export interface AgentOutput {
  plan: DayPlan;
  /** Per-slot notes (empty slots, relaxed time budget). */
  guardrailNotes: string[];
}

// ---------- diet style filtering ----------

const PORK_IDS = new Set(["pork", "bacon", "ham", "sausage"]);
const GLUTEN_GRAIN_IDS = new Set(["bread-whole-wheat", "pasta-small", "couscous", "flour-tortilla"]);

export function violatesDietStyle(recipe: Recipe, foods: Map<string, Food>, style: BabyProfile["dietStyle"]): boolean {
  if (style === "none") return false;
  const ings = recipe.ingredients.map((i) => foods.get(i.foodId)).filter((f): f is Food => f != null);
  const hasMeat = ings.some((f) => f.category === "meat");
  const hasFish = ings.some((f) => f.category === "fish");
  const hasDairy = ings.some((f) => f.category === "dairy");
  const hasEgg = ings.some((f) => f.category === "egg");
  const hasPork = recipe.ingredients.some((i) => PORK_IDS.has(i.foodId));
  const hasShellfish = ings.some((f) => f.allergenGroup === "shellfish");
  const hasGluten = ings.some((f) => f.allergenGroup === "wheat") ||
    recipe.ingredients.some((i) => GLUTEN_GRAIN_IDS.has(i.foodId));

  switch (style) {
    case "vegetarian":
      return hasMeat || hasFish;
    case "vegan":
      return hasMeat || hasFish || hasDairy || hasEgg || recipe.ingredients.some((i) => i.foodId === "honey");
    case "pescatarian":
      return hasMeat;
    case "halal":
      return hasPork;
    case "kosher":
      return hasPork || hasShellfish || (hasMeat && hasDairy);
    case "gluten_free":
      return hasGluten;
  }
  return false;
}

/** True when the recipe contains a food the parent (or the learning loop) marked as disliked. */
export function hasDislikedFood(recipe: Recipe, dislikedFoodIds: string[]): boolean {
  if (dislikedFoodIds.length === 0) return false;
  const disliked = new Set(dislikedFoodIds);
  return recipe.ingredients.some((i) => disliked.has(i.foodId));
}

// ---------- helpers ----------

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

/** Total minutes from the counter to the table. */
export const totalMinutes = (r: Recipe): number => r.prepMin + r.cookMin;
const isQuickTag = (r: Recipe): boolean => r.tags.includes("no-cook") || r.tags.includes("5-minute");

/** Textures each rung of the 9-month ladder covers (TT-22). Used by ladder.ts. */
export const TEXTURE_STEP_TEXTURES: Record<1 | 2 | 3, readonly Texture[]> = {
  1: ["puree", "mash"],
  2: ["mash", "soft_pieces"],
  3: ["soft_pieces", "finger_food", "chunks"],
};

/**
 * Life modes (TT-21 sick, TT-24 travel) as hard filters: gentle, quick
 * food only, and never a brand-new allergen while the week is already hard.
 */
export function fitsMode(
  r: Recipe,
  mode: AgentInput["mode"],
  foods: Map<string, Food>,
  exposures: AllergenExposure[],
  avoid: AllergenGroup[],
): boolean {
  if (!mode) return true;
  if (introducedAllergens(r, foods, exposures, avoid).length > 0) return false;
  // A recipe whose source states no time can't be shown to be quick.
  if (!timeStated(r)) return false;
  if (mode === "sick") return totalMinutes(r) <= 15 && (r.texture === "puree" || r.texture === "mash");
  return isQuickTag(r) || r.tags.includes("10-minute-prep") || totalMinutes(r) <= 10;
}

/** What to say when a mode leaves a slot empty (plain English, with the way out). */
export function modeEmptyNote(mode: NonNullable<AgentInput["mode"]>, slot: MealSlot): string {
  return mode === "sick"
    ? `Sick-week mode keeps meals to 15-minute purées and mashes. Nothing fits ${slot} right now. Turn the mode off to see everything.`
    : `Away mode keeps meals to no-cook and 10-minute picks. Nothing fits ${slot} right now. Turn the mode off to see everything.`;
}

/** Window extension for 25 to 36-month-olds (TT-20): stage-4 recipes stay on the table. */
const BIG_KID_MAX_AGE = 36;

const NUT_GROUPS: ReadonlySet<AllergenGroup> = new Set<AllergenGroup>(["peanut", "tree_nut"]);

/** True when the recipe contains a peanut or tree-nut food. */
export function containsNuts(recipe: Recipe, foods: Map<string, Food>): boolean {
  return recipe.ingredients.some((i) => {
    const g = foods.get(i.foodId)?.allergenGroup;
    return g != null && NUT_GROUPS.has(g);
  });
}

/** The slot that goes to daycare on a daycare day. */
export const DAYCARE_SLOT: MealSlot = "lunch";

/** Whether the nut-free daycare rule applies to this date. */
export function nutFreeDaycareDay(date: string, daycare: AgentInput["daycare"]): boolean {
  if (!daycare?.nutFree) return false;
  return daycare.days.includes(new Date(date + "T00:00:00Z").getUTCDay());
}

/** Uniform pick; tolerant of a random source that returns exactly 1. */
function pickUniform<T>(items: T[], random: () => number): T {
  const i = Math.min(items.length - 1, Math.max(0, Math.floor(random() * items.length)));
  return items[i];
}

/** Apply a soft rule: keep the narrowed list unless it would leave nothing. */
function prefer<T>(items: T[], keep: (x: T) => boolean): T[] {
  const narrowed = items.filter(keep);
  return narrowed.length > 0 ? narrowed : items;
}

function allergenWord(g: AllergenGroup): string {
  return ALLERGEN_LABELS[g].replace(/\s*\([^)]*\)/, "").toLowerCase();
}

const TEXTURE_REASON: Record<Texture, string> = {
  puree: "Smooth purée",
  mash: "Soft mash",
  soft_pieces: "Soft pieces",
  chunks: "Small soft chunks",
  finger_food: "Soft finger food",
};

/** Short, factual, rule-based reason for a pick. */
function buildReason(
  recipe: Recipe,
  ctx: { ageMonths: number; introduces: AllergenGroup[]; pantryCovered: boolean },
): string {
  const parts: string[] = [];
  if (ctx.introduces.length > 0) parts.push(`First taste of ${allergenWord(ctx.introduces[0])}.`);
  parts.push(`${TEXTURE_REASON[recipe.texture] ?? TEXTURE_LABELS[recipe.texture]}, suited to ${ctx.ageMonths} months.`);
  const iron = recipe.nutritionPerServing.ironMg ?? 0;
  if (iron >= 1.5 || recipe.tags.includes("iron-rich")) parts.push("Iron-rich.");
  if (ctx.pantryCovered) parts.push("Uses only what you have.");
  else if (timeStated(recipe) && totalMinutes(recipe) <= 10) parts.push(`Ready in ${totalMinutes(recipe)} minutes.`);
  return parts.slice(0, 3).join(" ");
}

function ageOn(birthDate: string, date: string): number {
  const b = new Date(birthDate + "T00:00:00Z");
  const t = new Date(date + "T00:00:00Z");
  let m = (t.getUTCFullYear() - b.getUTCFullYear()) * 12 + (t.getUTCMonth() - b.getUTCMonth());
  if (t.getUTCDate() < b.getUTCDate()) m -= 1;
  return Math.max(m, 0);
}

// ---------- main entry ----------

export function generatePlan(input: AgentInput, deps: AgentDeps = defaultDeps): AgentOutput {
  const foods = deps.foods;
  const RECIPE_POOL = deps.recipes;
  const random = input.random ?? Math.random;
  const profile = input.profile;
  const ageMonths = ageOn(profile.birthDate, input.date);

  const stage = stageForAge(ageMonths);
  const safetyCtx: SafetyContext = {
    ageMonths,
    profile: { allergenAvoid: profile.allergenAvoid },
    exposures: input.exposures,
  };

  const pantry = new Set(input.pantryFoodIds ?? []);
  const exclude = new Set(input.excludeRecipeIds ?? []);
  const slots = input.slotFocus ? [input.slotFocus] : ALL_MEAL_SLOTS;
  // While an allergen is under observation, nothing new is introduced.
  const observingNow = input.exposures.some((e) => e.status === "observing");

  // 25 to 36 months (TT-20): a stage-4 recipe's window runs to 36.
  const extendsStage4 = ageMonths > 24 && ageMonths <= BIG_KID_MAX_AGE;
  // Sick week (TT-21): a purée's upper age bound (developmental, not a
  // redline) is relaxed. Its minimum never is.
  const gentleForSick = input.mode === "sick";
  const allowedBySafety = (r: Recipe): boolean => {
    const v = checkRecipe(r, foods, safetyCtx);
    if (!v.blocked) return true;
    const onlyWindow = v.codes.every((c) => c === "recipe_age_out_of_range");
    if (!onlyWindow) return false;
    if (extendsStage4 && r.stage === 4) return true;
    return gentleForSick && ageMonths >= r.minAgeMonths;
  };
  const nutFreeToday = nutFreeDaycareDay(input.date, input.daycare);
  const introducesOf = (r: Recipe) => introducedAllergens(r, foods, input.exposures, profile.allergenAvoid);

  const recentIds = new Set(
    input.history
      .filter((h) => {
        const d = daysBetween(h.date, input.date);
        return d >= 0 && d <= RECENT_DAYS;
      })
      .map((h) => h.recipeId),
  );
  const restingIds = new Set(
    input.history
      .filter((h) => {
        const d = daysBetween(h.date, input.date);
        return h.action === "rejected" && d >= 0 && d <= REJECT_REST_DAYS;
      })
      .map((h) => h.recipeId),
  );

  const pickedToday = new Set<string>();
  let newAllergenToday: AllergenGroup | null = null;
  const meals: DayPlan["meals"] = {};
  const slotNotes: Partial<Record<MealSlot, string>> = {};
  const guardrailNotes: string[] = [];
  const introducedToday: { slot: MealSlot; group: AllergenGroup }[] = [];

  const setEmpty = (slot: MealSlot, note: string) => {
    meals[slot] = null;
    guardrailNotes.push(note);
    slotNotes[slot] = note;
  };

  for (const slot of slots) {
    // 1. Hard rules.
    const nutRule = nutFreeToday && slot === DAYCARE_SLOT;
    const passesHard = (r: Recipe, applyNutRule: boolean): boolean => {
      if (!r.mealSlots.includes(slot)) return false;
      if (exclude.has(r.id)) return false;
      if (!r.approach.includes(profile.feedingApproach)) return false;
      if (violatesDietStyle(r, foods, profile.dietStyle)) return false;
      if (hasDislikedFood(r, profile.dislikedFoodIds)) return false;
      if (!allowedBySafety(r)) return false;
      if (observingNow && introducesOf(r).length > 0) return false;
      if (!fitsMode(r, input.mode, foods, input.exposures, profile.allergenAvoid)) return false;
      if (applyNutRule && containsNuts(r, foods)) return false;
      return true;
    };
    const basePool = RECIPE_POOL.filter((r) => passesHard(r, nutRule));

    if (basePool.length === 0) {
      const nutBinding = nutRule && RECIPE_POOL.some((r) => passesHard(r, false));
      setEmpty(
        slot,
        nutBinding
          ? "Nothing nut-free fits lunch today. Peanut and tree nuts stay off daycare-day lunches."
          : input.mode
          ? modeEmptyNote(input.mode, slot)
          : diagnoseEmptySlot(slot, RECIPE_POOL, {
              exclude,
              profile,
              foods,
              safetyCtx,
              observingNow,
              ageMonths,
              allowed: allowedBySafety,
            }),
      );
      continue;
    }

    // Never the same recipe twice in one day.
    let pool = basePool.filter((r) => !pickedToday.has(r.id));
    if (pool.length === 0) {
      setEmpty(slot, `Every safe ${slot} option is already on today's plan.`);
      continue;
    }

    // 2. Soft rules, most important first.
    let pantryCovered = false;
    if (pantry.size > 0) {
      const covered = pool.filter((r) => r.ingredients.every((i) => pantry.has(i.foodId)));
      if (covered.length > 0) {
        pool = covered;
        pantryCovered = true;
      }
    }
    let budgetRelaxed = false;
    if (input.timeBudgetMin !== undefined) {
      const within = pool.filter((r) => timeStated(r) && totalMinutes(r) <= input.timeBudgetMin!);
      if (within.length > 0) pool = within;
      else budgetRelaxed = true;
    }
    if (newAllergenToday) pool = prefer(pool, (r) => introducesOf(r).length === 0);
    pool = prefer(pool, (r) => !restingIds.has(r.id));
    pool = prefer(pool, (r) => !recentIds.has(r.id));

    // 3. Uniform random pick.
    let chosen = pickUniform(pool, random);

    // 4. Guardrail re-check of the final pick.
    if (!allowedBySafety(chosen)) {
      const safe = pool.filter(allowedBySafety);
      if (safe.length === 0) {
        setEmpty(slot, `Nothing safe is left for ${slot} after the final safety check.`);
        continue;
      }
      chosen = pickUniform(safe, random);
    }

    const introduces = introducesOf(chosen);
    pickedToday.add(chosen.id);
    if (introduces.length > 0 && !newAllergenToday) {
      newAllergenToday = introduces[0];
      introducedToday.push({ slot, group: introduces[0] });
    }

    // The time budget never empties a slot (TT-26): say so when relaxed.
    const budgetNote = budgetRelaxed
      ? timeStated(chosen)
        ? `Nothing under ${input.timeBudgetMin} min for ${slot}. This one takes ${totalMinutes(chosen)} min.`
        : `Nothing under ${input.timeBudgetMin} min for ${slot}. The source doesn't state this one's time.`
      : null;

    meals[slot] = {
      recipeId: chosen.id,
      reason: (budgetNote ? budgetNote + " " : "") + buildReason(chosen, { ageMonths, introduces, pantryCovered }),
      safetyNotes: [...new Set(checkRecipe(chosen, foods, safetyCtx).warnings)],
      introducesAllergen: introduces[0] ?? null,
    };

    if (budgetNote) {
      slotNotes[slot] = budgetNote;
      guardrailNotes.push(budgetNote);
    }
  }

  // Day summary: facts about what was picked.
  const ironCount = slots.filter((s) => {
    const pick = meals[s];
    if (!pick) return false;
    const r = RECIPE_POOL.find((x) => x.id === pick.recipeId);
    return r != null && ((r.nutritionPerServing.ironMg ?? 0) >= 1.5 || r.tags.includes("iron-rich"));
  }).length;
  const summaryBits: string[] = [];
  if (stage) summaryBits.push(`${stage.name} plan for ${ageMonths} months`);
  summaryBits.push(`${ironCount} iron-rich meal${ironCount === 1 ? "" : "s"}`);
  if (introducedToday.length > 0) {
    summaryBits.push(`first ${allergenWord(introducedToday[0].group)} taste at ${introducedToday[0].slot}`);
  }
  if (pantry.size > 0) summaryBits.push("built around your pantry");
  if (input.mode === "sick") summaryBits.push("gentle sick-week picks");
  if (input.mode === "travel") summaryBits.push("no-cook picks for being away");

  const plan: DayPlan = {
    date: input.date,
    meals,
    summary: summaryBits.join(" · ") + ".",
    stageId: stage?.id ?? 1,
    ...(Object.keys(slotNotes).length > 0 ? { slotNotes } : {}),
  };
  return { plan, guardrailNotes };
}

/**
 * Explain why a slot has no safe candidate by relaxing one filter at a time
 * and reporting the first one that, when removed, yields candidates.
 */
function diagnoseEmptySlot(
  slot: MealSlot,
  recipes: Recipe[],
  ctx: {
    exclude: Set<string>;
    profile: BabyProfile;
    foods: Map<string, Food>;
    safetyCtx: SafetyContext;
    observingNow: boolean;
    ageMonths: number;
    allowed: (r: Recipe) => boolean;
  },
): string {
  const inSlot = recipes.filter((r) => r.mealSlots.includes(slot) && !ctx.exclude.has(r.id));
  if (inSlot.length === 0) {
    return `No other ${slot} recipes exist yet. The library is still growing.`;
  }
  const byApproach = inSlot.filter((r) => r.approach.includes(ctx.profile.feedingApproach));
  if (byApproach.length === 0) {
    const have = [...new Set(inSlot.flatMap((r) => r.approach))].join(" or ");
    return `Every ${slot} recipe is ${have}-only, and you chose ${ctx.profile.feedingApproach}. Try “A bit of both” in Settings.`;
  }
  const byDiet = byApproach.filter((r) => !violatesDietStyle(r, ctx.foods, ctx.profile.dietStyle));
  if (byDiet.length === 0) {
    return `Your ${ctx.profile.dietStyle.replace("_", "-")} rule leaves no ${slot} options at ${ctx.ageMonths} months. The library is adding more.`;
  }
  const bySafety = byDiet.filter((r) => ctx.allowed(r));
  if (bySafety.length === 0) {
    const codes = new Set(byDiet.flatMap((r) => checkRecipe(r, ctx.foods, ctx.safetyCtx).codes));
    const why =
      codes.has("allergen_match") ? "they all contain an allergen on your avoid list"
      : codes.has("recipe_age_out_of_range") || codes.has("food_under_min_age") ? `none suit ${ctx.ageMonths} months yet`
      : "they're all blocked by safety rules";
    return `Every ${slot} option is blocked: ${why}.`;
  }
  const byDislikes = bySafety.filter((r) => !hasDislikedFood(r, ctx.profile.dislikedFoodIds));
  if (byDislikes.length === 0) {
    return `Every safe ${slot} option has a food on your dislikes list. Remove one in Settings to see more.`;
  }
  const byObs = ctx.observingNow
    ? byDislikes.filter((r) => introducedAllergens(r, ctx.foods, ctx.safetyCtx.exposures, ctx.profile.allergenAvoid).length === 0)
    : byDislikes;
  if (byObs.length === 0) {
    return `Every remaining ${slot} option introduces a new allergen, and one is already being watched. Back to normal once it clears.`;
  }
  return `No safe ${slot} at ${ctx.ageMonths} months with the current filters.`;
}

/** Swap one slot: same rules, single slot, excluding the old pick. */
export function swapSlot(
  input: AgentInput,
  slot: MealSlot,
  oldRecipeId: string,
  deps: AgentDeps = defaultDeps,
): AgentOutput {
  return generatePlan(
    {
      ...input,
      slotFocus: slot,
      excludeRecipeIds: [...(input.excludeRecipeIds ?? []), oldRecipeId],
    },
    deps,
  );
}
