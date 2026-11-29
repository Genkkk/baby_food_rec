import { describe, expect, it } from "vitest";
import { generatePlan, swapSlot, ALL_MEAL_SLOTS, nutFreeDaycareDay, type AgentInput } from "./agent";
import { checkRecipe } from "./safety";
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
  source: { publisher: "Test fixture", title: "Test", url: "https://example.test", accessed: "2026-11-29" },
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

/** Deterministic PRNG (mulberry32) so random picks are reproducible. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

const input = (over: Partial<AgentInput> = {}): AgentInput => ({
  profile: profile(),
  date: "2026-11-20",
  history: [],
  exposures: [],
  random: seeded(1),
  ...over,
});

const RECIPE_BY_ID = new Map(RECIPES.map((x) => [x.id, x]));

const picked = (plan: ReturnType<typeof generatePlan>["plan"]) =>
  ALL_MEAL_SLOTS.map((s) => plan.meals[s]).filter((p): p is NonNullable<typeof p> => p != null);

describe("rules + random planner", () => {
  it("fills every slot with age-appropriate, safe, non-duplicate recipes (any seed)", () => {
    for (const seed of SEEDS) {
      const { plan } = generatePlan(input({ random: seeded(seed) }), deps);
      const picks = picked(plan);
      expect(picks.length).toBe(4);
      const ids = picks.map((p) => p.recipeId);
      expect(new Set(ids).size).toBe(4);
      for (const id of ids) {
        const recipe = RECIPE_BY_ID.get(id)!;
        expect(recipe).toBeTruthy();
        expect(6).toBeGreaterThanOrEqual(recipe.minAgeMonths);
        expect(6).toBeLessThanOrEqual(recipe.maxAgeMonths);
        expect(checkRecipe(recipe, FOODS, { ageMonths: 6, profile: { allergenAvoid: [] }, exposures: [] }).blocked).toBe(false);
      }
    }
  });

  it("never picks a recipe outside the baby's age window or blocked by safety", () => {
    const world = [
      ...RECIPES,
      r({ id: "toddler-only", name: "Toddler bowl", ingredients: [{ foodId: "chicken", amountUs: "1", amountMetric: "1" }], minAgeMonths: 12, mealSlots: ["lunch"] }),
      r({ id: "whole-peanut", name: "Peanut chunks", texture: "chunks", ingredients: [{ foodId: "peanut", amountUs: "1", amountMetric: "1" }], mealSlots: ["snack"] }),
    ];
    for (const seed of SEEDS) {
      const { plan } = generatePlan(input({ random: seeded(seed) }), { recipes: world, foods: FOODS });
      const ids = picked(plan).map((p) => p.recipeId);
      expect(ids).not.toContain("toddler-only");
      expect(ids).not.toContain("whole-peanut");
    }
  });

  it("uses the injected random source: different seeds vary the plan, the same seed repeats it", () => {
    const a = generatePlan(input({ random: seeded(7) }), deps).plan;
    const b = generatePlan(input({ random: seeded(7) }), deps).plan;
    expect(a).toEqual(b);
    const lunches = new Set(SEEDS.map((seed) => generatePlan(input({ random: seeded(seed) }), deps).plan.meals.lunch!.recipeId));
    expect(lunches.size).toBeGreaterThan(1);
  });

  it("picks uniformly: random() = 0 takes the first candidate, random() ~ 1 the last", () => {
    const one = { ...input({ slotFocus: "lunch" }) };
    const first = generatePlan({ ...one, random: () => 0 }, deps).plan.meals.lunch!.recipeId;
    const last = generatePlan({ ...one, random: () => 0.999999 }, deps).plan.meals.lunch!.recipeId;
    const lunchIds = RECIPES.filter((x) => x.mealSlots.includes("lunch")).map((x) => x.id);
    expect(first).toBe(lunchIds[0]);
    expect(last).toBe(lunchIds[lunchIds.length - 1]);
    // A source returning exactly 1 is clamped, never out of range.
    expect(generatePlan({ ...one, random: () => 1 }, deps).plan.meals.lunch!.recipeId).toBe(lunchIds[lunchIds.length - 1]);
  });

  it("introduces at most ONE new allergen per day", () => {
    for (const seed of SEEDS) {
      const { plan } = generatePlan(input({ random: seeded(seed) }), deps);
      expect(picked(plan).filter((p) => p.introducesAllergen).length).toBeLessThanOrEqual(1);
    }
  });

  it("flags a first taste with a factual reason", () => {
    const { plan } = generatePlan(input({ slotFocus: "breakfast", random: () => 0 }), deps); // Peanut oatmeal
    const pick = plan.meals.breakfast!;
    expect(pick.introducesAllergen).toBe("peanut");
    expect(pick.reason).toMatch(/^First taste of peanut\./);
    expect(pick.reason).toContain("suited to 6 months");
    expect(pick.reason).not.toMatch(/pip/i);
    expect(pick.safetyNotes.some((n) => n.startsWith("First peanut taste"))).toBe(true);
  });

  it("excludes recipes containing avoided allergens entirely", () => {
    for (const seed of SEEDS) {
      const out = generatePlan(input({ profile: profile({ allergenAvoid: ["milk", "soy"] }), random: seeded(seed) }), deps);
      for (const pick of picked(out.plan)) {
        for (const ing of RECIPE_BY_ID.get(pick.recipeId)!.ingredients) {
          const group = FOODS.get(ing.foodId)?.allergenGroup ?? null;
          expect(group === "milk" || group === "soy").toBe(false);
        }
      }
    }
  });

  it("respects diet styles (vegan excludes meat/dairy/egg)", () => {
    for (const seed of SEEDS) {
      const vegan = generatePlan(input({ profile: profile({ dietStyle: "vegan" }), random: seeded(seed) }), deps);
      for (const pick of picked(vegan.plan)) {
        const cats = RECIPE_BY_ID.get(pick.recipeId)!.ingredients.map((i) => FOODS.get(i.foodId)?.category);
        expect(cats).not.toContain("meat");
        expect(cats).not.toContain("dairy");
        expect(cats).not.toContain("egg");
      }
    }
  });

  it("never serves a recipe with a disliked food (learned dislikes included)", () => {
    for (const seed of SEEDS) {
      const { plan } = generatePlan(input({ profile: profile({ dislikedFoodIds: ["banana", "beef"] }), random: seeded(seed) }), deps);
      for (const pick of picked(plan)) {
        const ids = RECIPE_BY_ID.get(pick.recipeId)!.ingredients.map((i) => i.foodId);
        expect(ids).not.toContain("banana");
        expect(ids).not.toContain("beef");
      }
    }
  });

  it("explains a slot that dislikes emptied", () => {
    const { plan } = generatePlan(input({ profile: profile({ dislikedFoodIds: ["pear", "banana", "yogurt"] }), slotFocus: "snack" }), deps);
    expect(plan.meals.snack).toBeNull();
    expect(plan.slotNotes?.snack).toMatch(/dislikes/);
  });

  it("avoids anything served in the last 2 days when there is another option", () => {
    const history: PlanHistoryEntry[] = ["r4", "r5", "r6"].map((id) => ({ date: "2026-11-19", mealSlot: "lunch" as const, recipeId: id, action: "served" as const }));
    for (const seed of SEEDS) {
      const { plan } = generatePlan(input({ history, slotFocus: "lunch", random: seeded(seed) }), deps);
      expect(plan.meals.lunch!.recipeId).toBe("r7"); // the only lunch not served recently
    }
    // Older than 2 days no longer counts.
    const old = history.map((h) => ({ ...h, date: "2026-11-15" }));
    const lunches = new Set(SEEDS.map((seed) => generatePlan(input({ history: old, slotFocus: "lunch", random: seeded(seed) }), deps).plan.meals.lunch!.recipeId));
    expect(lunches.size).toBeGreaterThan(1);
  });

  it("still fills the slot when everything was served recently", () => {
    const history: PlanHistoryEntry[] = ["r4", "r5", "r6", "r7"].map((id) => ({ date: "2026-11-20", mealSlot: "lunch" as const, recipeId: id, action: "served" as const }));
    const { plan } = generatePlan(input({ history, slotFocus: "lunch" }), deps);
    expect(plan.meals.lunch).not.toBeNull();
  });

  it("rests recently refused recipes when there is another option", () => {
    const history: PlanHistoryEntry[] = [{ date: "2026-11-14", mealSlot: "lunch", recipeId: "r4", action: "rejected" }];
    for (const seed of SEEDS) {
      const ids = picked(generatePlan(input({ date: "2026-11-20", history, random: seeded(seed) }), deps).plan).map((p) => p.recipeId);
      expect(ids).not.toContain("r4");
    }
  });

  it("pantry mode keeps only fully covered recipes, falling back to all candidates", () => {
    const cleared = [{ group: "peanut" as const, firstTriedDate: "2026-11-10", status: "cleared" as const }, { group: "egg" as const, firstTriedDate: "2026-11-11", status: "cleared" as const }];
    for (const seed of SEEDS) {
      const { plan } = generatePlan(input({ pantryFoodIds: ["tofu", "pear", "lentils"], exposures: cleared, random: seeded(seed) }), deps);
      expect(["r6", "r7"]).toContain(plan.meals.lunch!.recipeId);
      expect(["r6", "r7"]).toContain(plan.meals.dinner!.recipeId);
      expect(plan.meals.snack!.recipeId).toBe("r8"); // pear purée
      expect(plan.meals.lunch!.reason).toContain("Uses only what you have.");
      // Breakfast: nothing covered, so any safe breakfast is fine.
      expect(plan.meals.breakfast).not.toBeNull();
    }
    expect(generatePlan(input({ pantryFoodIds: ["tofu"] }), deps).plan.summary).toContain("built around your pantry");
  });

  it("never schedules a new allergen while one is under observation", () => {
    const exposures: AllergenExposure[] = [{ group: "peanut", firstTriedDate: "2026-11-19", status: "observing" }];
    for (const seed of SEEDS) {
      const { plan } = generatePlan(input({ exposures, random: seeded(seed) }), deps);
      expect(picked(plan).filter((p) => p.introducesAllergen).length).toBe(0);
    }
  });

  it("swapSlot returns a different recipe for the slot", () => {
    for (const seed of SEEDS) {
      const d1 = generatePlan(input({ random: seeded(seed) }), deps);
      const oldId = d1.plan.meals.lunch!.recipeId;
      const swapped = swapSlot(input({ random: seeded(seed) }), "lunch", oldId, deps);
      expect(swapped.plan.meals.lunch).not.toBeNull();
      expect(swapped.plan.meals.lunch!.recipeId).not.toBe(oldId);
      expect(Object.keys(swapped.plan.meals)).toEqual(["lunch"]);
    }
  });

  it("guardrail: a slot with no safe candidate stays empty with a plain reason", () => {
    const { plan, guardrailNotes } = generatePlan(input({ profile: profile({ birthDate: "2026-09-01" }) }), deps); // 2 months
    for (const s of ALL_MEAL_SLOTS) expect(plan.meals[s]).toBeNull();
    expect(plan.slotNotes?.lunch).toMatch(/none suit 2 months yet/);
    expect(guardrailNotes).toHaveLength(4);
  });

  it("guardrail: unsafe data never reaches a pick, whatever the random source returns", () => {
    const honey: Food = f({ id: "honey", name: "Honey", category: "grain", minAgeMonths: 0 });
    const foods = new Map(FOODS).set("honey", honey);
    const world = [r({ id: "honey-oats", name: "Honey oats", ingredients: [{ foodId: "honey", amountUs: "1", amountMetric: "1" }, { foodId: "oats", amountUs: "1", amountMetric: "1" }], mealSlots: ["breakfast"] })];
    for (const v of [0, 0.5, 0.999]) {
      const { plan } = generatePlan(input({ slotFocus: "breakfast", random: () => v }), { recipes: world, foods });
      expect(plan.meals.breakfast).toBeNull();
      expect(plan.slotNotes?.breakfast).toMatch(/blocked/);
    }
  });

  it("produces a factual summary with stage + iron count", () => {
    const { plan } = generatePlan(input(), deps);
    expect(plan.summary).toMatch(/months/);
    expect(plan.summary).toMatch(/iron/);
  });

  it("older baby (14m) still gets plans from the fixture pool", () => {
    const { plan } = generatePlan(input({ profile: profile({ birthDate: "2025-09-10" }) }), deps);
    expect(Object.values(plan.meals).filter(Boolean).length).toBeGreaterThan(0);
  });
});

describe("nut-free daycare (TT-10)", () => {
  // 2026-11-20 is a Friday (weekday 5).
  const nutLunch = r({ id: "pb-lunch", name: "Peanut lunch", ingredients: [{ foodId: "peanut", amountUs: "1", amountMetric: "1" }], mealSlots: ["lunch"] });
  const world = { recipes: [...RECIPES, nutLunch], foods: FOODS };
  const cleared = [{ group: "peanut" as const, firstTriedDate: "2026-11-01", status: "cleared" as const }];

  it("knows which dates are nut-free daycare days", () => {
    expect(nutFreeDaycareDay("2026-11-20", { days: [5], nutFree: true })).toBe(true);
    expect(nutFreeDaycareDay("2026-11-21", { days: [5], nutFree: true })).toBe(false);
    expect(nutFreeDaycareDay("2026-11-20", { days: [5], nutFree: false })).toBe(false);
    expect(nutFreeDaycareDay("2026-11-20", null)).toBe(false);
  });

  it("never puts peanut or tree nuts in lunch on a nut-free daycare day", () => {
    for (const v of [0, 0.3, 0.6, 0.999]) {
      const { plan } = generatePlan(input({ slotFocus: "lunch", exposures: cleared, daycare: { days: [5], nutFree: true }, random: () => v }), world);
      expect(plan.meals.lunch).not.toBeNull();
      expect(plan.meals.lunch!.recipeId).not.toBe("pb-lunch");
    }
  });

  it("leaves other days, other slots and non-nut-free daycare alone", () => {
    const pick = (daycare: AgentInput["daycare"], date = "2026-11-20") =>
      generatePlan(input({ date, slotFocus: "lunch", exposures: cleared, daycare, random: () => 0.999 }), world).plan.meals.lunch!.recipeId;
    expect(pick({ days: [5], nutFree: false })).toBe("pb-lunch"); // last candidate
    expect(pick({ days: [1], nutFree: true })).toBe("pb-lunch"); // Friday is not a daycare day
    expect(pick(null)).toBe("pb-lunch");
    // Breakfast on a daycare day may still be the peanut oatmeal.
    const bf = generatePlan(input({ slotFocus: "breakfast", daycare: { days: [5], nutFree: true }, random: () => 0 }), world).plan.meals.breakfast!;
    expect(bf.recipeId).toBe("r1");
  });

  it("says so when the rule empties lunch", () => {
    const onlyNuts = { recipes: [nutLunch], foods: FOODS };
    const { plan } = generatePlan(input({ slotFocus: "lunch", exposures: cleared, daycare: { days: [5], nutFree: true } }), onlyNuts);
    expect(plan.meals.lunch).toBeNull();
    expect(plan.slotNotes?.lunch).toMatch(/Peanut and tree nuts stay off daycare-day lunches/);
  });
});
