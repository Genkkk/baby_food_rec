import { describe, expect, it } from "vitest";
import { checkRecipe, introducedAllergens } from "./safety";
import type { AllergenExposure, BabyProfile, Food, Recipe } from "./types";

// ---- Fixture foods (independent of the live database) ----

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
    f({ id: "oats", name: "Oats" }),
    f({ id: "banana", name: "Banana", category: "fruit" }),
    f({ id: "beef", name: "Beef", category: "meat", ironRich: true }),
    f({ id: "honey", name: "Honey", minAgeMonths: 12 }),
    f({ id: "salt", name: "Salt", minAgeMonths: 12 }),
    f({ id: "peanut", name: "Peanut butter", category: "nut_seed", allergenGroup: "peanut", minAgeMonths: 4, chokingHazard: "needs_processing" }),
    f({ id: "egg", name: "Egg", category: "egg", allergenGroup: "egg", minAgeMonths: 6 }),
    f({ id: "grape", name: "Grapes", category: "fruit", minAgeMonths: 9, chokingHazard: "age_shape_rule", shapeRule: "Quarter lengthwise until age 4." }),
    f({ id: "shark", name: "Shark", category: "fish", minAgeMonths: 6 }),
    f({ id: "salmon", name: "Salmon", category: "fish", allergenGroup: "fish", minAgeMonths: 6 }),
    f({ id: "choc", name: "Chocolate", category: "pantry", minAgeMonths: 24 }),
    f({ id: "juice", name: "Apple juice", category: "fruit", minAgeMonths: 12 }),
    f({ id: "rice", name: "White rice", category: "grain", minAgeMonths: 4 }),
  ].map((x) => [x.id, x]),
);

const r = (over: Partial<Recipe> & Pick<Recipe, "id" | "name" | "ingredients">): Recipe => ({
  minAgeMonths: 6,
  maxAgeMonths: 12,
  stage: 1,
  texture: "puree",
  mealSlots: ["lunch"],
  approach: ["puree"],
  prepMin: 5,
  cookMin: 10,
  steps: [],
  nutritionPerServing: {},
  tags: [],
  source: { publisher: "Test fixture", title: "Test", url: "https://example.test", accessed: "2026-11-29" },
  ...over,
});

const ing = (...ids: string[]) => ids.map((foodId) => ({ foodId, amountUs: "1", amountMetric: "1" }));

const baseCtx = (ageMonths: number, allergenAvoid: BabyProfile["allergenAvoid"] = [], exposures: AllergenExposure[] = []) => ({
  ageMonths,
  profile: { allergenAvoid },
  exposures,
});

describe("safety engine — hard redlines", () => {
  it("blocks honey under 12 months even if data says otherwise", () => {
    const recipe = r({ id: "honey-toast", name: "Honey toast", ingredients: ing("oats", "honey") });
    // Pretend the food row was mis-entered with a low min age
    FOODS.set("honey", { ...FOODS.get("honey")!, minAgeMonths: 6 });
    const v = checkRecipe(recipe, FOODS, baseCtx(10));
    expect(v.blocked).toBe(true);
    expect(v.codes).toContain("honey_under_24m");
  });

  it("keeps honey off until 24 months (owner rule, stricter than the 12-month medical minimum)", () => {
    const recipe = r({ id: "honey-toast", name: "Honey toast", minAgeMonths: 12, maxAgeMonths: 36, ingredients: ing("oats", "honey") });
    expect(checkRecipe(recipe, FOODS, baseCtx(13)).codes).toContain("honey_under_24m");
    expect(checkRecipe(recipe, FOODS, baseCtx(23)).blocked).toBe(true);
    expect(checkRecipe(recipe, FOODS, baseCtx(24)).blocked).toBe(false);
  });

  it("blocks added salt under 12 months", () => {
    const recipe = r({ id: "salty", name: "Salty mash", ingredients: ing("oats", "salt") });
    const v = checkRecipe(recipe, FOODS, baseCtx(9));
    expect(v.blocked).toBe(true);
    expect(v.codes).toContain("added_salt_under_12m");
  });

  it("blocks chocolate (caffeine + sugar) in the app's age range", () => {
    const recipe = r({ id: "choc", name: "Choc rice", ingredients: ing("rice", "choc"), minAgeMonths: 6, maxAgeMonths: 24 });
    const v = checkRecipe(recipe, FOODS, baseCtx(18));
    expect(v.blocked).toBe(true);
    expect(v.codes.some((c) => c === "caffeine" || c === "added_sugar_under_24m")).toBe(true);
  });

  it("blocks high-mercury fish at any age", () => {
    const recipe = r({ id: "shark", name: "Shark steak", ingredients: ing("shark"), minAgeMonths: 6, maxAgeMonths: 24 });
    const v = checkRecipe(recipe, FOODS, baseCtx(20));
    expect(v.blocked).toBe(true);
    expect(v.codes).toContain("always_forbidden");
    expect(v.messages[0]).toMatch(/mercury/i);
  });

  it("blocks juice under 12 months", () => {
    const recipe = r({ id: "juicy", name: "Juice cup", ingredients: ing("juice") });
    const v = checkRecipe(recipe, FOODS, baseCtx(8));
    expect(v.blocked).toBe(true);
    expect(v.codes).toContain("juice_under_12m");
  });
});

describe("safety engine — age + allergen logic", () => {
  it("blocks ingredients below their minimum age", () => {
    const recipe = r({ id: "gr", name: "Grape snack", minAgeMonths: 6, maxAgeMonths: 24, ingredients: ing("grape"), texture: "soft_pieces" });
    const v = checkRecipe(recipe, FOODS, baseCtx(7));
    expect(v.blocked).toBe(true);
    expect(v.codes).toContain("food_under_min_age");
  });

  it("blocks recipes outside their age window even if ingredients are fine", () => {
    const recipe = r({ id: "bf", name: "Beef purée", minAgeMonths: 6, maxAgeMonths: 8, ingredients: ing("beef") });
    expect(checkRecipe(recipe, FOODS, baseCtx(11)).blocked).toBe(true);
    expect(checkRecipe(recipe, FOODS, baseCtx(7)).blocked).toBe(false);
  });

  it("blocks confirmed allergens by group", () => {
    const recipe = r({ id: "pb", name: "Peanut oats", ingredients: ing("oats", "peanut") });
    const v = checkRecipe(recipe, FOODS, baseCtx(7, ["peanut"]));
    expect(v.blocked).toBe(true);
    expect(v.codes).toContain("allergen_match");
  });

  it("warns (not blocks) on first-time allergen and rice rotation", () => {
    const pb = r({ id: "pb", name: "Peanut oats", ingredients: ing("oats", "peanut"), texture: "puree" });
    const v = checkRecipe(pb, FOODS, baseCtx(7));
    expect(v.blocked).toBe(false);
    expect(v.warnings.some((w) => w.toLowerCase().includes("peanut"))).toBe(true);

    const rice = r({ id: "rice", name: "Rice cereal", ingredients: ing("rice") });
    const v2 = checkRecipe(rice, FOODS, baseCtx(7));
    expect(v2.warnings.some((w) => w.toLowerCase().includes("arsenic"))).toBe(true);
  });

  it("blocks needs-processing foods outside purée/mash textures", () => {
    const pbLump = r({ id: "pb-lump", name: "Peanut chunks", ingredients: ing("peanut"), texture: "soft_pieces" });
    expect(checkRecipe(pbLump, FOODS, baseCtx(9)).blocked).toBe(true);

    const pbSmooth = r({ id: "pb-smooth", name: "Peanut swirl", ingredients: ing("peanut"), texture: "puree" });
    expect(checkRecipe(pbSmooth, FOODS, baseCtx(9)).blocked).toBe(false);
  });

  it("enforces shape rules for age_shape_rule foods unless recipe preps them safely", () => {
    const grapesBad = r({ id: "gr-bad", name: "Grape bowl", minAgeMonths: 9, maxAgeMonths: 24, ingredients: ing("grape"), texture: "soft_pieces" });
    expect(checkRecipe(grapesBad, FOODS, baseCtx(12)).blocked).toBe(true);

    const grapesQuartered = r({
      id: "gr-ok",
      name: "Quartered grapes",
      minAgeMonths: 9,
      maxAgeMonths: 24,
      ingredients: ing("grape"),
      texture: "soft_pieces",
      tags: ["shape-safe-prep"],
    });
    expect(checkRecipe(grapesQuartered, FOODS, baseCtx(12)).blocked).toBe(false);
  });

  it("blocks unknown ingredient ids rather than guessing", () => {
    const ghost = r({ id: "ghost", name: "Mystery bowl", ingredients: ing("not-a-food") });
    const v = checkRecipe(ghost, FOODS, baseCtx(8));
    expect(v.blocked).toBe(true);
    expect(v.codes).toContain("unknown_ingredient");
  });

  it("flags prior reactions as a warning everywhere", () => {
    const egg = r({ id: "egg", name: "Egg mash", ingredients: ing("egg") });
    const exposures: AllergenExposure[] = [{ group: "egg", firstTriedDate: "2026-11-01", status: "reacted" }];
    const v = checkRecipe(egg, FOODS, baseCtx(10, [], exposures));
    expect(v.blocked).toBe(false);
    expect(v.warnings.some((w) => w.includes("reaction"))).toBe(true);
  });
});

describe("introducedAllergens", () => {
  it("lists only untried, non-avoided groups", () => {
    const recipe = r({ id: "mix", name: "PB egg salmon", ingredients: ing("peanut", "egg", "salmon") });
    const exposures: AllergenExposure[] = [{ group: "egg", firstTriedDate: "2026-11-01", status: "cleared" }];
    expect(introducedAllergens(recipe, FOODS, exposures, [])).toEqual(["peanut", "fish"]);
    expect(introducedAllergens(recipe, FOODS, exposures, ["peanut"])).toEqual(["fish"]);
  });
});
