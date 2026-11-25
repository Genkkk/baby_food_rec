import { describe, expect, it } from "vitest";
import {
  TEXTURE_STEP_TEXTURES,
  fitsMode,
  generatePlan,
  modeEmptyNote,
  totalMinutes,
  type AgentInput,
} from "./agent";
import { stageForAge } from "./stages";
import type { AllergenExposure, BabyProfile, Food, PlanPick, Recipe } from "./types";

// ---- a tiny world built to make time, texture, tags and stage matter ----

const f = (over: Partial<Food> & Pick<Food, "id" | "name">): Food => ({
  category: "vegetable",
  minAgeMonths: 6,
  allergenGroup: null,
  chokingHazard: "none",
  nutrition: {},
  ...over,
});

const FOODS = new Map<string, Food>(
  [
    f({ id: "pear", name: "Pear", category: "fruit", minAgeMonths: 4 }),
    f({ id: "sweet-potato", name: "Sweet potato", minAgeMonths: 4 }),
    f({ id: "banana", name: "Banana", category: "fruit", minAgeMonths: 4 }),
    f({ id: "avocado", name: "Avocado", minAgeMonths: 4 }),
    f({ id: "toast", name: "Toast", category: "grain", minAgeMonths: 9, allergenGroup: "wheat" }),
    f({ id: "veg", name: "Mixed veg", minAgeMonths: 9 }),
    f({ id: "oats", name: "Oats", category: "grain", minAgeMonths: 4 }),
    f({ id: "peanut", name: "Peanut butter", category: "nut_seed", allergenGroup: "peanut", minAgeMonths: 4, chokingHazard: "needs_processing" }),
    f({ id: "chicken", name: "Chicken", category: "meat", minAgeMonths: 6, nutrition: { ironMg: 1 } }),
    f({ id: "egg", name: "Egg", category: "egg", allergenGroup: "egg", minAgeMonths: 6, ironRich: true }),
  ].map((x) => [x.id, x]),
);
const ing = (foodId: string) => ({ foodId, amountUs: "1", amountMetric: "1" });

const r = (over: Partial<Recipe> & Pick<Recipe, "id" | "name" | "ingredients" | "texture" | "prepMin" | "cookMin" | "mealSlots">): Recipe => ({
  minAgeMonths: 6,
  maxAgeMonths: 24,
  stage: 1,
  approach: ["puree", "blw", "mixed"],
  steps: [],
  nutritionPerServing: {},
  tags: [],
  ...over,
});

const RECIPES: Recipe[] = [
  r({ id: "quick-puree", name: "Quick pear purée", ingredients: [ing("pear")], texture: "puree", prepMin: 5, cookMin: 0, mealSlots: ["breakfast", "lunch", "dinner", "snack"], tags: ["no-cook", "5-minute"] }),
  r({ id: "slow-puree", name: "Slow sweet potato purée", ingredients: [ing("sweet-potato")], texture: "puree", prepMin: 5, cookMin: 40, mealSlots: ["lunch", "dinner"], nutritionPerServing: { ironMg: 1 } }),
  r({ id: "mash", name: "Avocado banana mash", ingredients: [ing("avocado"), ing("banana")], texture: "mash", prepMin: 3, cookMin: 0, mealSlots: ["breakfast", "snack"], tags: ["no-cook", "5-minute"] }),
  r({ id: "toast-fingers", name: "Toast fingers", ingredients: [ing("toast")], texture: "finger_food", prepMin: 5, cookMin: 0, mealSlots: ["snack", "lunch"], minAgeMonths: 9, maxAgeMonths: 11, stage: 2, tags: ["5-minute"] }),
  r({ id: "veg-chunks", name: "Chicken veg chunks", ingredients: [ing("chicken"), ing("veg")], texture: "chunks", prepMin: 10, cookMin: 20, mealSlots: ["lunch", "dinner"], minAgeMonths: 12, maxAgeMonths: 17, stage: 3 }),
  r({ id: "batch-muffins", name: "Batch veg muffins", ingredients: [ing("veg"), ing("oats")], texture: "soft_pieces", prepMin: 15, cookMin: 25, mealSlots: ["breakfast", "snack"], minAgeMonths: 9, stage: 2, tags: ["freezer-friendly"] }),
  r({ id: "peanut-oat", name: "Peanut oatmeal", ingredients: [ing("oats"), ing("peanut")], texture: "puree", prepMin: 2, cookMin: 5, mealSlots: ["breakfast"], minAgeMonths: 4, tags: ["5-minute", "allergen-first"], nutritionPerServing: { ironMg: 6 } }),
  r({ id: "family-stirfry", name: "Family chicken stir-fry", ingredients: [ing("chicken"), ing("veg")], texture: "chunks", prepMin: 10, cookMin: 15, mealSlots: ["lunch", "dinner"], minAgeMonths: 18, stage: 4, nutritionPerServing: { ironMg: 2 } }),
  r({ id: "baby-puree", name: "Baby purée (6–11 months)", ingredients: [ing("pear")], texture: "puree", prepMin: 5, cookMin: 5, mealSlots: ["lunch", "dinner"], maxAgeMonths: 11 }),
  r({ id: "toddler-puree", name: "Toddler purée (12+ months)", ingredients: [ing("veg")], texture: "puree", prepMin: 2, cookMin: 8, mealSlots: ["lunch"], minAgeMonths: 12 }),
  r({ id: "plain-scramble", name: "Plain egg scramble", ingredients: [ing("egg")], texture: "soft_pieces", prepMin: 3, cookMin: 4, mealSlots: ["breakfast"], minAgeMonths: 9 }),
  r({ id: "family-pancakes", name: "Family banana pancakes", ingredients: [ing("banana"), ing("oats"), ing("egg")], texture: "soft_pieces", prepMin: 10, cookMin: 5, mealSlots: ["breakfast"], minAgeMonths: 18, stage: 4, tags: ["10-minute-prep"] }),
];
const deps = { recipes: RECIPES, foods: FOODS };

const DATE = "2026-11-17";
const profile = (birthDate: string, over: Partial<BabyProfile> = {}): BabyProfile => ({
  name: "Milo",
  birthDate,
  feedingApproach: "mixed",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
  ...over,
});
/** 10 months old on DATE — old enough for every rung of the ladder to have a candidate. */
const TEN_MONTHS = profile("2026-01-17");
const input = (over: Partial<AgentInput> = {}): AgentInput => ({ profile: TEN_MONTHS, date: DATE, history: [], exposures: [], ...over });
const picksOf = (i: AgentInput) => Object.values(generatePlan(i, deps).plan.meals).filter((p): p is PlanPick => p != null);
const recipe = (id: string) => RECIPES.find((x) => x.id === id)!;

describe("time budget (TT-26)", () => {
  it("drops candidates longer than the budget", () => {
    const out = generatePlan(input({ timeBudgetMin: 10 }), deps).plan;
    for (const pick of Object.values(out.meals)) {
      if (pick) expect(totalMinutes(recipe(pick.recipeId))).toBeLessThanOrEqual(10);
    }
    expect(out.slotNotes).toBeUndefined();
  });

  it("never empties a slot: falls back to the quickest safe pick and says so", () => {
    const { plan, guardrailNotes } = generatePlan(input({ timeBudgetMin: 1 }), deps);
    for (const slot of ["breakfast", "lunch", "snack", "dinner"] as const) {
      expect(plan.meals[slot]).not.toBeNull();
      expect(plan.slotNotes?.[slot]).toBe(`Nothing under 1 min for ${slot} — this one takes ${totalMinutes(recipe(plan.meals[slot]!.recipeId))} min.`);
    }
    // Nothing is under 1 min, so dinner takes the quickest fresh pick and says so on the card.
    expect(plan.meals.dinner?.recipeId).toBe("baby-puree");
    expect(plan.slotNotes?.dinner).toContain("this one takes 10 min");
    expect(plan.meals.dinner?.reason).toMatch(/^Nothing under 1 min for dinner — this one takes 10 min\. /);
    expect(guardrailNotes.some((n) => n.startsWith("Nothing under 1 min for dinner"))).toBe(true);
  });

  it("leaves the plan untouched when no budget is given", () => {
    const plan = generatePlan(input(), deps).plan;
    expect(plan.slotNotes).toBeUndefined();
    expect(plan.summary).not.toContain("Nothing under");
  });
});

describe("texture ladder (TT-22)", () => {
  const TRIED: AllergenExposure[] = [
    { group: "wheat", status: "cleared", firstTriedDate: "2026-10-01" },
    { group: "peanut", status: "cleared", firstTriedDate: "2026-10-02" },
  ];

  it("nudges lunch and dinner toward the rung's texture without blocking anything", () => {
    const base = generatePlan(input({ exposures: TRIED }), deps).plan;
    expect(base.meals.lunch?.recipeId).toBe("toast-fingers"); // finger food wins on stage fit by default

    const step1 = generatePlan(input({ textureStep: 1, exposures: TRIED }), deps).plan;
    expect(step1.meals.lunch?.recipeId).not.toBe("toast-fingers"); // finger food loses its stage-fit edge
    expect(TEXTURE_STEP_TEXTURES[1]).toContain(recipe(step1.meals.lunch!.recipeId).texture); // a purée/mash takes lunch
    expect(TEXTURE_STEP_TEXTURES[1]).toContain(recipe(step1.meals.dinner!.recipeId).texture); // the slow purée once lunch used the quick one

    const step3 = generatePlan(input({ profile: profile("2025-11-17"), textureStep: 3, exposures: TRIED }), deps).plan; // 12 months
    expect(TEXTURE_STEP_TEXTURES[3]).toContain(recipe(step3.meals.lunch!.recipeId).texture);
    expect(step3.meals.lunch?.recipeId).toBe("veg-chunks");
  });

  it("leaves breakfast alone and still fills a slot when no recipe matches the rung", () => {
    const base = generatePlan(input(), deps).plan;
    const step1 = generatePlan(input({ textureStep: 1, exposures: TRIED }), deps).plan;
    const withTried = generatePlan(input({ exposures: TRIED }), deps).plan;
    expect(step1.meals.breakfast?.recipeId).toBe(withTried.meals.breakfast?.recipeId);
    // A 7-month-old has only purées and mashes; step 3 cannot empty a slot.
    const sevenMonths = generatePlan(input({ profile: profile("2026-04-17"), textureStep: 3 }), deps).plan;
    expect(Object.values(sevenMonths.meals).every(Boolean)).toBe(true);
  });
});

describe("life modes (TT-21 sick · TT-24 travel)", () => {
  const EXPOSURES: AllergenExposure[] = [{ group: "wheat", status: "cleared", firstTriedDate: "2026-10-01" }];

  it("sick week: ≤15 min, purée or mash, no brand-new allergen, quick food first", () => {
    const { plan } = generatePlan(input({ mode: "sick", exposures: EXPOSURES }), deps);
    for (const pick of picksOf(input({ mode: "sick", exposures: EXPOSURES }))) {
      const rec = recipe(pick.recipeId);
      expect(totalMinutes(rec)).toBeLessThanOrEqual(15);
      expect(["puree", "mash"]).toContain(rec.texture);
      expect(pick.introducesAllergen).toBeNull();
    }
    expect(plan.meals.breakfast?.recipeId).not.toBe("peanut-oat"); // would introduce peanut
    expect(["quick-puree", "mash"]).toContain(plan.meals.breakfast?.recipeId); // both no-cook, both get the +3
    expect(plan.summary).toContain("gentle sick-week picks");
  });

  it("away week: no-cook and 10-minute picks only, nothing new, no oven", () => {
    const { plan } = generatePlan(input({ mode: "travel", exposures: EXPOSURES }), deps);
    const allowed = new Set(["no-cook", "5-minute", "10-minute-prep"]);
    for (const pick of picksOf(input({ mode: "travel", exposures: EXPOSURES }))) {
      const rec = recipe(pick.recipeId);
      expect(rec.tags.some((t) => allowed.has(t)) || totalMinutes(rec) <= 10).toBe(true);
      expect(totalMinutes(rec)).toBeLessThanOrEqual(40); // a long freezer-friendly bake is not travel food
      expect(pick.introducesAllergen).toBeNull();
    }
    expect(plan.meals.breakfast?.recipeId).not.toBe("batch-muffins"); // 40 min in the oven is not travel food
    expect(plan.summary).toContain("no-cook picks for being away");
  });

  it("lets a sick toddler fall back on a purée whose window has passed — but never on one meant for older babies", () => {
    const fourteenMonths = profile("2025-09-17");
    const normal = generatePlan(input({ profile: fourteenMonths, exposures: [{ group: "wheat", status: "cleared", firstTriedDate: "2026-01-01" }] }), deps).plan;
    expect(normal.meals.lunch?.recipeId).not.toBe("baby-puree"); // window is 6–11 months
    // quick-puree is set aside so the only gentle lunch left is the out-of-window purée.
    const sick = generatePlan(input({ profile: fourteenMonths, mode: "sick", excludeRecipeIds: ["quick-puree"] }), deps).plan;
    expect(sick.meals.lunch?.recipeId).toBe("baby-puree"); // gentle food is gentle at any age
    expect(sick.meals.dinner?.recipeId).toBe("baby-puree");
    // The minimum age is never relaxed: a 7-month-old cannot get the 12-month purée.
    const seven = generatePlan(input({ profile: profile("2026-04-17"), mode: "sick" }), deps).plan;
    expect(Object.values(seven.meals).some((p) => p?.recipeId === "toddler-puree")).toBe(false);
    expect(seven.meals.lunch).not.toBeNull();
  });

  it("treats any recipe that takes 10 minutes or less as travel-friendly, with or without a tag", () => {
    expect(fitsMode(recipe("plain-scramble"), "travel", FOODS, [{ group: "egg", status: "cleared", firstTriedDate: "2026-01-01" }], [])).toBe(true);
    expect(fitsMode(recipe("plain-scramble"), "sick", FOODS, [], [])).toBe(false); // soft pieces are not sick food
    expect(fitsMode(recipe("plain-scramble"), "travel", FOODS, [], [])).toBe(false); // but it still must not be a new allergen
  });

  it("explains an empty slot the mode caused, with the way out", () => {
    const { plan } = generatePlan(input({ mode: "sick", slotFocus: "dinner", excludeRecipeIds: ["quick-puree", "baby-puree"] }), deps);
    expect(plan.meals.dinner).toBeNull();
    expect(plan.slotNotes?.dinner).toBe(modeEmptyNote("sick", "dinner"));
    expect(plan.slotNotes?.dinner).toMatch(/15-minute purées and mashes.*Turn the mode off/);
  });

  it("fitsMode spells out the rules", () => {
    expect(fitsMode(recipe("quick-puree"), "sick", FOODS, [], [])).toBe(true);
    expect(fitsMode(recipe("slow-puree"), "sick", FOODS, [], [])).toBe(false); // 45 min
    expect(fitsMode(recipe("peanut-oat"), "sick", FOODS, [], [])).toBe(false); // new allergen
    expect(fitsMode(recipe("batch-muffins"), "sick", FOODS, [], [])).toBe(false); // soft pieces
    expect(fitsMode(recipe("batch-muffins"), "travel", FOODS, [], [])).toBe(false); // 40 min in the oven is not travel food
    expect(fitsMode(recipe("veg-chunks"), "travel", FOODS, [], [])).toBe(false);
    expect(fitsMode(recipe("veg-chunks"), undefined, FOODS, [], [])).toBe(true);
  });
});

describe("big-kid mode (TT-20)", () => {
  it("keeps setting the table from 25 through 36 months with stage-4 recipes", () => {
    for (const [birthDate, months] of [["2024-10-17", 25], ["2024-05-17", 30], ["2023-11-17", 36]] as const) {
      const { plan } = generatePlan(input({ profile: profile(birthDate) }), deps);
      expect(stageForAge(months)?.id).toBe(4);
      expect(plan.stageId).toBe(4);
      expect(plan.summary).toContain(`Toddler Table plan for ${months} months`);
      expect(plan.meals.dinner?.recipeId).toBe("family-stirfry");
      expect(plan.meals.lunch?.recipeId).toBe("family-stirfry");
    }
  });

  it("still blocks recipes whose window genuinely ended, and the rest after 36 months", () => {
    const { plan } = generatePlan(input({ profile: profile("2024-10-17") }), deps); // 25 months
    expect(plan.meals.snack).toBeNull(); // every snack recipe tops out at 11 months
    expect(plan.meals.breakfast?.recipeId).toBe("family-pancakes"); // stage 4 keeps serving
    const later = generatePlan(input({ profile: profile("2023-10-17") }), deps).plan; // 37 months
    expect(later.stageId).toBe(1);
    expect(later.meals.dinner).toBeNull();
  });
});
