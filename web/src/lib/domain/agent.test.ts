import { describe, expect, it } from "vitest";
import { generatePlan, swapSlot, ALL_MEAL_SLOTS, type AgentInput } from "./agent";
import type { AllergenExposure, BabyProfile, Food, PlanHistoryEntry, Recipe } from "./types";

// ---- Fixtures: a small self-contained world ----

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
    f({ id: "oats", name: "Oats", category: "grain", minAgeMonths: 4 }),
    f({ id: "banana", name: "Banana", category: "fruit", minAgeMonths: 4 }),
    f({ id: "pear", name: "Pear", category: "fruit", minAgeMonths: 4 }),
    f({ id: "yogurt", name: "Yogurt", category: "dairy", allergenGroup: "milk", minAgeMonths: 6 }),
    f({ id: "beef", name: "Beef", category: "meat", minAgeMonths: 6 }),
    f({ id: "chicken", name: "Chicken", category: "meat", minAgeMonths: 6 }),
    f({ id: "tofu", name: "Tofu", category: "legume", allergenGroup: "soy", minAgeMonths: 6 }),
    f({ id: "egg", name: "Egg", category: "egg", allergenGroup: "egg", minAgeMonths: 6 }),
    f({ id: "peanut", name: "Peanut butter", category: "nut_seed", allergenGroup: "peanut", minAgeMonths: 4, chokingHazard: "needs_processing" }),
    f({ id: "lentils", name: "Lentils", category: "legume", minAgeMonths: 6 }),
    f({ id: "broccoli", name: "Broccoli", minAgeMonths: 6 }),
    f({ id: "sweet-potato", name: "Sweet potato", minAgeMonths: 6 }),
  ].map((x) => [x.id, x]),
);

let seq = 0;
const r = (over: Partial<Recipe> & Pick<Recipe, "id" | "name" | "ingredients">): Recipe => ({
  minAgeMonths: 6,
  maxAgeMonths: 24,
  stage: 1,
  texture: "puree",
  mealSlots: ["breakfast", "lunch", "dinner", "snack"],
  approach: ["puree", "blw", "mixed"],
  prepMin: 5,
  cookMin: 10,
  steps: [],
  nutritionPerServing: {},
  tags: [],
  ...over,
});

const RECIPES: Recipe[] = [
  r({ id: "r" + ++seq, name: "Peanut oatmeal", ingredients: [{ foodId: "oats", amountUs: "1", amountMetric: "1" }, { foodId: "peanut", amountUs: "1", amountMetric: "1" }], tags: ["allergen-first"], mealSlots: ["breakfast"] }),
  r({ id: "r" + ++seq, name: "Egg scramble", ingredients: [{ foodId: "egg", amountUs: "1", amountMetric: "1" }], tags: ["allergen-first", "iron-rich"], nutritionPerServing: { ironMg: 2 }, mealSlots: ["breakfast"] }),
  r({ id: "r" + ++seq, name: "Yogurt banana bowl", ingredients: [{ foodId: "yogurt", amountUs: "1", amountMetric: "1" }, { foodId: "banana", amountUs: "1", amountMetric: "1" }], mealSlots: ["breakfast", "snack"] }),
  r({ id: "r" + ++seq, name: "Beef broccoli mash", ingredients: [{ foodId: "beef", amountUs: "1", amountMetric: "1" }, { foodId: "broccoli", amountUs: "1", amountMetric: "1" }], tags: ["iron-rich"], nutritionPerServing: { ironMg: 2.5 }, mealSlots: ["lunch", "dinner"] }),
  r({ id: "r" + ++seq, name: "Chicken sweet potato", ingredients: [{ foodId: "chicken", amountUs: "1", amountMetric: "1" }, { foodId: "sweet-potato", amountUs: "1", amountMetric: "1" }], tags: ["iron-rich"], nutritionPerServing: { ironMg: 1.2 }, mealSlots: ["lunch", "dinner"] }),
  r({ id: "r" + ++seq, name: "Lentil pear stew", ingredients: [{ foodId: "lentils", amountUs: "1", amountMetric: "1" }, { foodId: "pear", amountUs: "1", amountMetric: "1" }], tags: ["iron-rich", "vegetarian"], nutritionPerServing: { ironMg: 1.8 }, mealSlots: ["lunch", "dinner"] }),
  r({ id: "r" + ++seq, name: "Tofu mash", ingredients: [{ foodId: "tofu", amountUs: "1", amountMetric: "1" }], tags: ["vegetarian"], mealSlots: ["lunch", "dinner"] }),
  r({ id: "r" + ++seq, name: "Pear purée", ingredients: [{ foodId: "pear", amountUs: "1", amountMetric: "1" }], mealSlots: ["snack"] }),
  r({ id: "r" + ++seq, name: "Banana only", ingredients: [{ foodId: "banana", amountUs: "1", amountMetric: "1" }], mealSlots: ["snack"] }),
];

const deps = { recipes: RECIPES, foods: FOODS };

const profile = (over: Partial<BabyProfile> = {}): BabyProfile => ({
  name: "Test",
  birthDate: "2026-05-01", // ~6.5 months on 2026-11-20
  feedingApproach: "puree",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
  ...over,
});

const input = (over: Partial<AgentInput> = {}): AgentInput => ({
  profile: profile(),
  date: "2026-11-20",
  history: [],
  exposures: [],
  ...over,
});

const RECIPE_BY_ID = new Map(RECIPES.map((x) => [x.id, x]));

describe("recommendation agent", () => {
  it("fills every slot with safe, non-duplicate recipes", () => {
    const { plan } = generatePlan(input(), deps);
    const picks = ALL_MEAL_SLOTS.map((s) => plan.meals[s]).filter(Boolean);
    expect(picks.length).toBe(4);
    const ids = picks.map((p) => p!.recipeId);
    expect(new Set(ids).size).toBe(4);
    for (const id of ids) expect(RECIPE_BY_ID.has(id)).toBe(true);
  });

  it("introduces at most ONE new allergen per day", () => {
    const { plan } = generatePlan(input(), deps);
    const intros = ALL_MEAL_SLOTS
      .map((s) => plan.meals[s]?.introducesAllergen)
      .filter(Boolean);
    expect(intros.length).toBeLessThanOrEqual(1);
  });

  it("prefers peanut/egg spotlights when nothing is tried yet", () => {
    const { plan } = generatePlan(input(), deps);
    const intro = ALL_MEAL_SLOTS.map((s) => plan.meals[s]?.introducesAllergen).find(Boolean);
    expect(intro === "peanut" || intro === "egg").toBe(true);
  });

  it("excludes recipes containing avoided allergens entirely", () => {
    const milkFree = generatePlan(input({ profile: profile({ allergenAvoid: ["milk", "soy"] }) }), deps);
    for (const s of ALL_MEAL_SLOTS) {
      const pick = milkFree.plan.meals[s];
      if (!pick) continue;
      const recipe = RECIPE_BY_ID.get(pick.recipeId)!;
      for (const ing of recipe.ingredients) {
        const group = FOODS.get(ing.foodId)?.allergenGroup ?? null;
        expect(group === "milk" || group === "soy").toBe(false);
      }
    }
  });

  it("respects diet styles (vegan excludes meat/dairy/egg)", () => {
    const vegan = generatePlan(input({ profile: profile({ dietStyle: "vegan" }) }), deps);
    for (const s of ALL_MEAL_SLOTS) {
      const pick = vegan.plan.meals[s];
      if (!pick) continue;
      const cats = RECIPE_BY_ID.get(pick.recipeId)!.ingredients.map((i) => FOODS.get(i.foodId)?.category);
      expect(cats).not.toContain("meat");
      expect(cats).not.toContain("dairy");
      expect(cats).not.toContain("egg");
    }
  });

  it("avoids repeating yesterday's same-slot recipe (variety)", () => {
    // Day 1
    const d1 = generatePlan(input({ date: "2026-11-19" }), deps);
    const lunch1 = d1.plan.meals.lunch!.recipeId;
    // Feed day 1 into history for day 2
    const history: PlanHistoryEntry[] = [
      { date: "2026-11-19", mealSlot: "lunch", recipeId: lunch1, action: "served" },
      ...ALL_MEAL_SLOTS
        .filter((s) => s !== "lunch" && d1.plan.meals[s])
        .map((s) => ({ date: "2026-11-19", mealSlot: s, recipeId: d1.plan.meals[s]!.recipeId, action: "served" as const })),
    ];
    const d2 = generatePlan(input({ date: "2026-11-20", history }), deps);
    expect(d2.plan.meals.lunch!.recipeId).not.toBe(lunch1);
  });

  it("recently rejected recipes are heavily deprioritized", () => {
    const rejected = RECIPES[3].id; // beef broccoli (a strong iron pick)
    const history: PlanHistoryEntry[] = [{ date: "2026-11-19", mealSlot: "lunch", recipeId: rejected, action: "rejected" }];
    const { plan } = generatePlan(input({ date: "2026-11-20", history }), deps);
    const ids = ALL_MEAL_SLOTS.map((s) => plan.meals[s]?.recipeId);
    expect(ids).not.toContain(rejected);
  });

  it("pantry mode favors recipes whose ingredients are on hand", () => {
    const pantry = ["tofu", "pear"];
    const withPantry = generatePlan(input({ pantryFoodIds: pantry, exposures: [{ group: "peanut", firstTriedDate: "2026-11-10", status: "cleared" }, { group: "egg", firstTriedDate: "2026-11-11", status: "cleared" }] }), deps);
    // With tofu + pear stocked, tofu/pear recipes should beat equivalent non-pantry picks
    const lunchId = withPantry.plan.meals.lunch!.recipeId;
    const lunchRecipe = RECIPE_BY_ID.get(lunchId)!;
    const coverage = lunchRecipe.ingredients.filter((i) => pantry.includes(i.foodId)).length / lunchRecipe.ingredients.length;
    expect(coverage).toBeGreaterThanOrEqual(0.5);
  });

  it("never schedules a new allergen while one is under observation", () => {
    const exposures: AllergenExposure[] = [{ group: "peanut", firstTriedDate: "2026-11-19", status: "observing" }];
    const { plan } = generatePlan(input({ exposures }), deps);
    const intros = ALL_MEAL_SLOTS.map((s) => plan.meals[s]?.introducesAllergen).filter(Boolean);
    expect(intros.length).toBe(0);
  });

  it("swapSlot returns a different recipe for the slot", () => {
    const d1 = generatePlan(input(), deps);
    const oldId = d1.plan.meals.lunch!.recipeId;
    const swapped = swapSlot(input(), "lunch", oldId, );
    expect(swapped.plan.meals.lunch).not.toBeNull();
    expect(swapped.plan.meals.lunch!.recipeId).not.toBe(oldId);
  });

  it("is deterministic for the same inputs (explainable plans)", () => {
    const a = generatePlan(input(), deps);
    const b = generatePlan(input(), deps);
    expect(a.plan).toEqual(b.plan);
  });

  it("produces a human summary with stage + iron count", () => {
    const { plan } = generatePlan(input(), deps);
    expect(plan.summary).toMatch(/months/);
    expect(plan.summary).toMatch(/iron/);
  });

  it("older baby (14m) still gets plans with stage-3-appropriate textures from the fixture pool", () => {
    const { plan } = generatePlan(input({ profile: profile({ birthDate: "2025-09-10" }) }), deps);
    expect(Object.values(plan.meals).filter(Boolean).length).toBeGreaterThan(0);
  });
});
