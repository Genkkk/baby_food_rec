import { FOODS, foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { checkRecipe, introducedAllergens, type SafetyContext } from "./safety";

/** Injectable data sources — tests pass fixtures; prod uses the defaults. */
export interface AgentDeps {
  recipes: Recipe[];
  foods: Map<string, Food>;
}

export const defaultDeps: AgentDeps = {
  recipes: RECIPES,
  foods: foodIndex(),
};
import { stageForAge } from "./stages";
import {
  ALLERGEN_LABELS,
  type AllergenExposure,
  type AllergenGroup,
  type BabyProfile,
  type DayPlan,
  type Food,
  type MealSlot,
  type PlanHistoryEntry,
  type PlanPick,
  type Recipe,
  type Texture,
} from "./types";

/**
 * TinyTable recommendation agent.
 *
 * Pipeline (guardrailed — deterministic core, optional LLM narration):
 *   1. Filter: slot fit, feeding approach, diet style, hard safety rules.
 *   2. Score: iron coverage, variety vs history, taste preferences,
 *      allergen-introduction priority, pantry coverage, time budget.
 *   3. Select with day-level constraints: no recipe twice in one day,
 *      at most ONE brand-new allergen per day.
 *   4. Guardrail: every final pick is re-checked by the safety engine.
 *
 * The agent is fully deterministic given (profile, date, history, exposures)
 * so tests are stable and plans are explainable. An optional LLM pass
 * (llm.ts) may rewrite narration but can never change picks.
 */

export const ALL_MEAL_SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];

/** Evidence-based introduction priority (peanut & egg lead — LEAP/EAT). */
const ALLERGEN_PRIORITY: AllergenGroup[] = [
  "peanut",
  "egg",
  "milk",
  "wheat",
  "soy",
  "sesame",
  "fish",
  "tree_nut",
  "shellfish",
];

/** Days an allergen stays "observing" after first taste. */
export const OBSERVATION_DAYS = 2;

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
  /** Weeknight time budget in minutes (TT-26): meals longer than this are filtered. */
  timeBudgetMin?: number;
  /** Texture step on the 9-month ladder (TT-22): 1 mash · 2 soft pieces · 3 finger food. */
  textureStep?: 1 | 2 | 3;
  /** Life mode (TT-21 sick, TT-24 travel): gentle / no-cook picks only. */
  mode?: "sick" | "travel";
}

export interface AgentOutput {
  plan: DayPlan;
  /** Per-slot blocking notes surfaced in dev/tests. */
  guardrailNotes: string[];
}

// ---------- diet style filtering ----------

const MEAT_CATEGORIES = new Set(["meat"]);
const FISH_CATEGORIES = new Set(["fish"]);
const DAIRY_CATEGORIES = new Set(["dairy"]);

function violatesDietStyle(recipe: Recipe, foods: Map<string, Food>, style: BabyProfile["dietStyle"]): boolean {
  if (style === "none") return false;
  const ings = recipe.ingredients.map((i) => foods.get(i.foodId)).filter(Boolean) as Food[];
  const cats = new Set(ings.map((f) => f.category));
  const hasMeat = ings.some((f) => MEAT_CATEGORIES.has(f.category));
  const hasFish = ings.some((f) => FISH_CATEGORIES.has(f.category));
  const hasDairy = ings.some((f) => DAIRY_CATEGORIES.has(f.category));
  const hasEgg = ings.some((f) => f.category === "egg");
  const hasPork = recipe.ingredients.some((i) => i.foodId === "pork" || i.foodId === "bacon" || i.foodId === "ham" || i.foodId === "sausage");
  const hasShellfish = ings.some((f) => f.allergenGroup === "shellfish");
  const hasGluten = ings.some((f) => f.allergenGroup === "wheat");

  switch (style) {
    case "vegetarian":
      return hasMeat || hasFish;
    case "vegan":
      return hasMeat || hasFish || hasDairy || hasEgg ||
        recipe.ingredients.some((i) => i.foodId === "honey");
    case "pescatarian":
      return hasMeat;
    case "halal":
      return hasPork;
    case "kosher":
      return hasPork || hasShellfish || (hasMeat && hasDairy);
    case "gluten_free":
      return hasGluten || cats.has("grain") && recipe.ingredients.some((i) => {
        const f = foods.get(i.foodId);
        return f?.id === "bread-whole-wheat" || f?.id === "pasta-small" || f?.id === "couscous" || f?.id === "flour-tortilla";
      });
  }
  return false;
}

// ---------- scoring ----------

/** Deterministic 0..n-1 hash so the same input always yields the same plan. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

/** Total minutes from the counter to the table. */
export const totalMinutes = (r: Recipe): number => r.prepMin + r.cookMin;
const isQuickTag = (r: Recipe): boolean => r.tags.includes("no-cook") || r.tags.includes("5-minute");

/** Textures each rung of the 9-month ladder prefers (TT-22) — a nudge, never a block. */
export const TEXTURE_STEP_TEXTURES: Record<1 | 2 | 3, readonly Texture[]> = {
  1: ["puree", "mash"],
  2: ["mash", "soft_pieces"],
  3: ["soft_pieces", "finger_food", "chunks"],
};

/**
 * Life modes (TT-21 sick · TT-24 travel) as hard filters: gentle, quick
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
  if (mode === "sick") return totalMinutes(r) <= 15 && (r.texture === "puree" || r.texture === "mash");
  // "10-minute-prep" is a tag on some recipes; a recipe that simply takes
  // ≤10 minutes altogether is the same thing to a parent in a hotel room.
  // "Away" means no cooking at all: quick / no-cook picks only (a freezer-
  // friendly recipe usually still needs an oven tonight).
  return isQuickTag(r) || r.tags.includes("10-minute-prep") || totalMinutes(r) <= 10;
}

/** What to say when a mode leaves a slot empty (plain English, with the way out). */
export function modeEmptyNote(mode: NonNullable<AgentInput["mode"]>, slot: MealSlot): string {
  return mode === "sick"
    ? `Sick-week mode keeps meals to 15-minute purées and mashes — nothing fits ${slot} right now. Turn the mode off to see everything.`
    : `Away mode keeps meals to no-cook and 10-minute picks — nothing fits ${slot} right now. Turn the mode off to see everything.`;
}

/** Window extension for 25–36-month-olds (TT-20): stage-4 recipes stay on the table. */
const BIG_KID_MAX_AGE = 36;

interface ScoredCandidate {
  recipe: Recipe;
  score: number;
  introduces: AllergenGroup[];
  matchedPantry: number;
  missingPantry: number;
}

function scoreCandidates(
  candidates: Recipe[],
  ctx: {
    slot: MealSlot;
    profile: BabyProfile;
    ageMonths: number;
    date: string;
    history: PlanHistoryEntry[];
    exposures: AllergenExposure[];
    pantry: Set<string>;
    pickedToday: Set<string>;
    newAllergenToday: AllergenGroup | null;
    foods: Map<string, Food>;
    /** Weeknight time budget (TT-26) and whether the slot fell back to slower picks. */
    timeBudgetMin?: number;
    budgetRelaxed?: boolean;
    /** Texture ladder rung (TT-22) and life mode (TT-21/24). */
    textureStep?: 1 | 2 | 3;
    mode?: "sick" | "travel";
  },
): ScoredCandidate[] {
  const scored: ScoredCandidate[] = [];
  const triedGroups = new Set(ctx.exposures.map((e) => e.group));
  const observing = ctx.exposures.filter((e) => e.status === "observing");
  const avoid = new Set(ctx.profile.allergenAvoid);

  for (const recipe of candidates) {
    let score = 0;

    // Iron coverage — the #1 nutritional job of the first year.
    const iron = recipe.nutritionPerServing.ironMg ?? 0;
    score += Math.min(iron, 3) * 2.5;
    if (recipe.tags.includes("iron-rich")) score += 3;

    // Variety — strongly avoid repeats within 4 days, mildly after.
    const recentSameSlot = ctx.history.filter(
      (h) => h.recipeId === recipe.id && h.mealSlot === ctx.slot,
    );
    const lastSame = recentSameSlot
      .map((h) => daysBetween(h.date, ctx.date))
      .filter((d) => d >= 0)
      .sort((a, b) => a - b)[0];
    if (lastSame !== undefined) {
      score -= lastSame <= 1 ? 14 : lastSame <= 3 ? 9 : 4;
    }
    const lastAny = ctx.history
      .filter((h) => h.recipeId === recipe.id)
      .map((h) => daysBetween(h.date, ctx.date))
      .filter((d) => d >= 0)
      .sort((a, b) => a - b)[0];
    if (lastAny !== undefined && lastAny <= 1) score -= 5;
    if (ctx.history.some((h) => h.recipeId === recipe.id && h.action === "rejected" && daysBetween(h.date, ctx.date) <= 10)) {
      score -= 12; // recently rejected — give it a rest
    }

    // Taste preferences.
    const ings = recipe.ingredients.map((i) => ctx.foods.get(i.foodId)).filter(Boolean) as Food[];
    for (const f of ings) {
      if (ctx.profile.likedFoodIds.includes(f.id)) score += 3;
      if (ctx.profile.dislikedFoodIds.includes(f.id)) score -= 3;
    }

    // Allergen introduction priority — the wedge feature.
    const introduces = introducedAllergens(recipe, ctx.foods, ctx.exposures, ctx.profile.allergenAvoid);
    if (introduces.length > 0) {
      if (observing.length > 0 || ctx.newAllergenToday) {
        score -= 6; // one new allergen per day, none while observing
      } else {
        const best = introduces
          .map((g) => ALLERGEN_PRIORITY.indexOf(g))
          .sort((a, b) => a - b)[0];
        score += 7 - Math.min(best, 6); // peanut/egg get the biggest boost
      }
    }
    // Maintenance: keep serving tolerated allergens (LEAP insight).
    if (ings.some((f) => {
      const g = f.allergenGroup;
      return g && triedGroups.has(g) && !avoid.has(g);
    })) {
      score += 1.5;
    }

    // Pantry mode — reward coverage, gently.
    let matchedPantry = 0;
    let missingPantry = 0;
    if (ctx.pantry.size > 0) {
      for (const ing of recipe.ingredients) {
        if (ctx.pantry.has(ing.foodId)) matchedPantry++;
        else missingPantry++;
      }
      const coverage = matchedPantry / recipe.ingredients.length;
      score += coverage * 6;
    }

    // Stage fit — exact stage beats stretching.
    const stage = stageForAge(ctx.ageMonths);
    if (stage && recipe.stage === stage.id) score += 2;

    // Weeknight speed at dinner.
    if (ctx.slot === "dinner" || ctx.slot === "lunch") {
      if (totalMinutes(recipe) <= 15) score += 1.5;
    }

    // Time budget (TT-26): within budget is a plus; when nothing fitted and the
    // slot fell back, the quickest safe pick wins.
    if (ctx.timeBudgetMin !== undefined && totalMinutes(recipe) <= ctx.timeBudgetMin) score += 4;
    if (ctx.budgetRelaxed) score += Math.max(0, 40 - totalMinutes(recipe)) / 8;

    // Texture ladder (TT-22): lunch and dinner prefer the rung's texture — never blocking.
    if (ctx.textureStep !== undefined && (ctx.slot === "lunch" || ctx.slot === "dinner") &&
        TEXTURE_STEP_TEXTURES[ctx.textureStep].includes(recipe.texture)) {
      score += 6;
    }

    // Sick week (TT-21): the gentlest, quickest food rises to the top.
    if (ctx.mode === "sick" && isQuickTag(recipe)) score += 3;

    // Deterministic variety jitter so the same picks don't repeat daily.
    score += (hash(recipe.id + ctx.date + ctx.slot) % 100) / 100;

    scored.push({ recipe, score, introduces, matchedPantry, missingPantry });
  }
  return scored.sort((a, b) => b.score - a.score);
}

// ---------- reason generation ----------

function firstFoodName(recipe: Recipe, foods: Map<string, Food>, pred: (f: Food) => boolean): string | null {
  for (const ing of recipe.ingredients) {
    const f = foods.get(ing.foodId);
    if (f && pred(f)) return f.name.toLowerCase();
  }
  return null;
}

function buildReason(
  c: ScoredCandidate,
  ctx: {
    slot: MealSlot;
    profile: BabyProfile;
    ageMonths: number;
    date: string;
    history: PlanHistoryEntry[];
    pantry: Set<string>;
    foods: Map<string, Food>;
  },
): string {
  const parts: string[] = [];
  const iron = c.recipe.nutritionPerServing.ironMg ?? 0;
  const protein = firstFoodName(c.recipe, ctx.foods, (f) => f.category === "meat" || f.category === "fish" || f.category === "egg" || f.category === "legume" || f.id === "tofu");

  if (c.introduces.length > 0) {
    const label = ALLERGEN_LABELS[c.introduces[0]].toLowerCase();
    parts.push(`First ${label} taste — start with a small amount early in the day and keep serving it 2–3× a week once it goes well`);
  } else if (iron >= 1.5) {
    parts.push(`Iron-rich (${iron.toFixed(1)} mg)${protein ? ` from ${protein}` : ""} — the nutrient that matters most right now`);
  } else if (c.recipe.tags.includes("omega-3")) {
    parts.push("Omega-3s + vitamin D for brain development");
  } else if (c.recipe.tags.includes("calcium")) {
    parts.push("Calcium + protein for bone-building");
  } else {
    parts.push("Gentle on the tummy and easy to love");
  }

  if (ctx.pantry.size > 0 && c.missingPantry === 0) {
    parts.push("uses everything you already have");
  } else if (ctx.pantry.size > 0 && c.matchedPantry >= 2) {
    parts.push(`uses ${c.matchedPantry} things you already have`);
  }

  if (c.recipe.prepMin + c.recipe.cookMin <= 10) parts.push("ready in under 10 minutes");
  if (c.recipe.tags.includes("freezer-friendly")) parts.push("freezer-friendly for batch day");

  const recent = ctx.history.some((h) => h.recipeId === c.recipe.id && daysBetween(h.date, ctx.date) <= 6);
  if (!recent && parts.length < 3) parts.push("a fresh pick — not served this week");

  const first = parts[0];
  const rest = parts.slice(1);
  const sentence = first.charAt(0).toUpperCase() + first.slice(1);
  return rest.length > 0 ? `${sentence}; ${rest.join(", ")}.` : sentence + ".";
}

// ---------- main entry ----------

export function generatePlan(input: AgentInput, deps: AgentDeps = defaultDeps): AgentOutput {
  const foods = deps.foods;
  const RECIPE_POOL = deps.recipes;
  const profile = input.profile;
  const ageMonths = (() => {
    const b = new Date(profile.birthDate + "T00:00:00Z");
    const t = new Date(input.date + "T00:00:00Z");
    let m = (t.getUTCFullYear() - b.getUTCFullYear()) * 12 + (t.getUTCMonth() - b.getUTCMonth());
    if (t.getUTCDate() < b.getUTCDate()) m -= 1;
    return Math.max(m, 0);
  })();

  const stage = stageForAge(ageMonths);
  const safetyCtx = {
    ageMonths,
    profile: { allergenAvoid: profile.allergenAvoid },
    exposures: input.exposures,
  };

  const pantry = new Set(input.pantryFoodIds ?? []);
  const exclude = new Set(input.excludeRecipeIds ?? []);
  const slots = input.slotFocus ? [input.slotFocus] : ALL_MEAL_SLOTS;
  // Day-level hard invariant: while an allergen is under observation, no
  // recipe introducing a brand-new allergen is even a candidate.
  const observingNow = input.exposures.filter((e) => e.status === "observing").length > 0;

  // 25–36 months (TT-20): a stage-4 recipe's window is treated as running to 36,
  // so a toddler keeps getting a table instead of "none suit 25 months yet".
  const extendsStage4 = ageMonths > 24 && ageMonths <= BIG_KID_MAX_AGE;
  // Sick week (TT-21): gentle food is gentle at any age, so a purée's upper
  // age bound (developmental, not a redline) is relaxed — its minimum never is.
  const gentleForSick = input.mode === "sick";
  const allowedBySafety = (r: Recipe): boolean => {
    const v = checkRecipe(r, foods, safetyCtx);
    if (!v.blocked) return true;
    const onlyWindow = v.codes.every((c) => c === "recipe_age_out_of_range");
    if (!onlyWindow) return false;
    if (extendsStage4 && r.stage === 4) return true;
    return gentleForSick && ageMonths >= r.minAgeMonths;
  };

  const pickedToday = new Set<string>();
  let newAllergenToday: AllergenGroup | null = null;
  const meals: DayPlan["meals"] = {};
  const slotNotes: Partial<Record<MealSlot, string>> = {};
  const guardrailNotes: string[] = [];
  const introducedToday: { slot: MealSlot; group: AllergenGroup }[] = [];

  for (const slot of slots) {
    // 1. Candidate pool. Same-day uniqueness is preferred but never leaves a
    // slot empty: if only same-day repeats remain, we serve a repeat (the
    // variety penalty already deprioritizes it) rather than nothing.
    const basePool = RECIPE_POOL.filter((r) => {
      if (!r.mealSlots.includes(slot)) return false;
      if (exclude.has(r.id)) return false;
      if (!r.approach.includes(profile.feedingApproach)) return false;
      if (violatesDietStyle(r, foods, profile.dietStyle)) return false;
      if (!allowedBySafety(r)) return false;
      if (observingNow && introducedAllergens(r, foods, input.exposures, profile.allergenAvoid).length > 0) {
        return false;
      }
      if (!fitsMode(r, input.mode, foods, input.exposures, profile.allergenAvoid)) return false;
      return true;
    });
    const fresh = basePool.filter((r) => !pickedToday.has(r.id));
    const byBudget = (rs: Recipe[]) =>
      input.timeBudgetMin === undefined ? rs : rs.filter((r) => totalMinutes(r) <= input.timeBudgetMin!);
    let usable = byBudget(fresh);
    if (usable.length === 0) usable = byBudget(basePool);
    let budgetRelaxed = false;
    if (usable.length === 0) {
      // The time budget never empties a slot (TT-26): fall back and say so below.
      budgetRelaxed = input.timeBudgetMin !== undefined;
      usable = fresh.length > 0 ? fresh : basePool;
    }

    if (usable.length === 0) {
      // US-13: explain the silence. Relax filters one at a time to find the
      // binding constraint, so the parent knows what to loosen.
      meals[slot] = null;
      const note = input.mode
        ? modeEmptyNote(input.mode, slot)
        : diagnoseEmptySlot(slot, RECIPE_POOL, {
            exclude,
            profile,
            foods,
            safetyCtx,
            observingNow,
            ageMonths,
            allowed: allowedBySafety,
          });
      guardrailNotes.push(note);
      slotNotes[slot] = note;
      continue;
    }

    // 2. Score + pick
    const scored = scoreCandidates(usable, {
      slot,
      profile,
      ageMonths,
      date: input.date,
      history: input.history,
      exposures: input.exposures,
      pantry,
      pickedToday,
      newAllergenToday,
      foods,
      timeBudgetMin: input.timeBudgetMin,
      budgetRelaxed,
      textureStep: input.textureStep,
      mode: input.mode,
    });

    let chosen = scored[0];
    // Day-level constraint: ≤1 new allergen per day.
    if (newAllergenToday) {
      const withoutNew = scored.find((c) => c.introduces.length === 0);
      if (withoutNew) chosen = withoutNew;
    }

    // 4. Guardrail re-check (paranoia pass).
    if (!allowedBySafety(chosen.recipe)) {
      const alt = scored.find((c) => allowedBySafety(c.recipe));
      if (!alt) {
        meals[slot] = null;
        guardrailNotes.push(`${slot}: all candidates failed the guardrail.`);
        continue;
      }
      chosen = alt;
    }

    pickedToday.add(chosen.recipe.id);
    if (chosen.introduces.length > 0 && !newAllergenToday) {
      newAllergenToday = chosen.introduces[0];
      introducedToday.push({ slot, group: chosen.introduces[0] });
    }

    // The time budget never empties a slot (TT-26): when it had to be
    // relaxed, say so in Pip's line and in the slot notes.
    const budgetNote =
      budgetRelaxed && input.timeBudgetMin !== undefined
        ? `Nothing under ${input.timeBudgetMin} min for ${slot} — this one takes ${totalMinutes(chosen.recipe)} min.`
        : null;

    meals[slot] = {
      recipeId: chosen.recipe.id,
      reason: (budgetNote ? budgetNote + " " : "") + buildReason(chosen, {
        slot,
        profile,
        ageMonths,
        date: input.date,
        history: input.history,
        pantry,
        foods,
      }),
      safetyNotes: [...new Set(checkRecipe(chosen.recipe, foods as Map<string, Food>, safetyCtx).warnings)],
      introducesAllergen: chosen.introduces[0] ?? null,
    };

    if (budgetNote) {
      slotNotes[slot] = budgetNote;
      guardrailNotes.push(budgetNote);
    }
  }

  // Day summary — composed from what actually happened.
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
    summaryBits.push(`first ${ALLERGEN_LABELS[introducedToday[0].group].toLowerCase()} taste at ${introducedToday[0].slot}`);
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
 * and reporting the first one that, when removed, yields candidates. That is
 * the "binding" constraint the parent can act on. Plain English, no jargon.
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
    /** The caller's safety rule (includes the 25–36-month window extension). */
    allowed: (r: Recipe) => boolean;
  },
): string {
  const inSlot = recipes.filter((r) => r.mealSlots.includes(slot) && !ctx.exclude.has(r.id));
  if (inSlot.length === 0) {
    return `No ${slot} recipes exist yet for this slot — the library is still growing.`;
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
    return `Every ${slot} option is blocked — ${why}.`;
  }
  const byObs = ctx.observingNow
    ? bySafety.filter((r) => introducedAllergens(r, ctx.foods, ctx.safetyCtx.exposures, ctx.profile.allergenAvoid).length === 0)
    : bySafety;
  if (byObs.length === 0) {
    return `Every remaining ${slot} option introduces a new allergen, and one is already being watched today. Back to normal tomorrow.`;
  }
  return `No safe ${slot} at ${ctx.ageMonths} months with the current filters.`;
}

/** Swap one slot: same pipeline, single slot, excluding the old pick. */
export function swapSlot(input: AgentInput, slot: MealSlot, oldRecipeId: string): AgentOutput {
  return generatePlan({
    ...input,
    slotFocus: slot,
    excludeRecipeIds: [...(input.excludeRecipeIds ?? []), oldRecipeId],
  });
}
