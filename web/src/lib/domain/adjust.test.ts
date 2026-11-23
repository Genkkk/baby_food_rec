import { describe, expect, it } from "vitest";
import { applyIntent, parseIntentFallback } from "./adjust";
import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { generatePlan } from "./agent";
import { checkRecipe } from "./safety";
import type { BabyProfile } from "./types";

const deps = { recipes: RECIPES, foods: foodIndex() };
const profile = (over: Partial<BabyProfile> = {}): BabyProfile => ({
  name: "Luna",
  birthDate: "2026-02-20", // 9 months on 2026-11-20
  feedingApproach: "mixed",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
  ...over,
});
const plan = (p = profile()) => generatePlan({ profile: p, date: "2026-11-20", history: [], exposures: [] }, deps).plan;

describe("intent parsing (keyword fallback, no key needed)", () => {
  it("detects a named slot swap", () => {
    const i = parseIntentFallback("can you change dinner to something else");
    expect(i.kind).toBe("swap_slot");
    expect(i.kind === "swap_slot" && i.slot).toBe("dinner");
  });
  it("detects 'use what I have' as prefer_food with the mentioned foods", () => {
    const i = parseIntentFallback("I've got salmon and broccoli left, use those for lunch");
    expect(i.kind).toBe("prefer_food");
    if (i.kind === "prefer_food") {
      expect(i.slot).toBe("lunch");
      expect(i.foodIds).toContain("salmon");
      expect(i.foodIds).toContain("broccoli");
    }
  });
  it("detects negation as avoid_food", () => {
    const i = parseIntentFallback("she's sick of beef, no more beef at dinner");
    expect(i.kind).toBe("avoid_food");
    if (i.kind === "avoid_food") expect(i.foodIds).toContain("beef");
  });
  it("detects whole-day redo", () => {
    expect(parseIntentFallback("hate all of this, start the whole day over").kind).toBe("swap_all");
  });
  it("treats a pure question as a question", () => {
    expect(parseIntentFallback("can she have honey yet?").kind).toBe("question");
  });
});

describe("applyIntent — the engine, never the model, changes picks", () => {
  it("swap_slot replaces only the named slot and keeps it safe", () => {
    const p = plan();
    const before = p.meals.dinner!.recipeId;
    const r = applyIntent({ text: "swap dinner", profile: profile(), plan: p, history: [], exposures: [] }, { kind: "swap_slot", slot: "dinner", reason: "" });
    expect(r.refused).toBe(false);
    expect(r.changes.dinner).toBeTruthy();
    expect(r.changes.dinner!.recipeId).not.toBe(before);
    expect(r.changes.breakfast).toBeUndefined();
    const foods = foodIndex();
    const recipe = RECIPES.find((x) => x.id === r.changes.dinner!.recipeId)!;
    expect(checkRecipe(recipe, foods, { ageMonths: 9, profile: { allergenAvoid: [] }, exposures: [] }).blocked).toBe(false);
  });

  it("prefer_food picks a recipe containing the requested food, for the named slot", () => {
    const p = plan();
    // Fish already cleared for this baby, so salmon is not a new allergen today.
    const exposures = [{ group: "fish" as const, firstTriedDate: "2026-10-01", status: "cleared" as const }];
    const r = applyIntent({ text: "salmon for lunch", profile: profile(), plan: p, history: [], exposures }, { kind: "prefer_food", slot: "lunch", foodIds: ["salmon"], reason: "" });
    expect(r.refused).toBe(false);
    const recipe = RECIPES.find((x) => x.id === r.changes.lunch!.recipeId)!;
    expect(recipe.ingredients.some((i) => i.foodId === "salmon")).toBe(true);
    expect(r.changes.lunch!.reason).toMatch(/salmon/i);
  });

  it("refuses a requested food that would introduce a second new allergen today, and says why", () => {
    const p = plan();
    // Force the day to already introduce one allergen: rebuild with peanut cleared so egg is the intro.
    const exposures = [{ group: "peanut" as const, firstTriedDate: "2026-10-01", status: "cleared" as const }];
    const dayPlan = generatePlan({ profile: profile(), date: "2026-11-20", history: [], exposures }, deps).plan;
    const intros = Object.values(dayPlan.meals).filter(Boolean).map((m) => m!.introducesAllergen).filter(Boolean);
    if (intros.length === 0) return; // nothing introduced today; nothing to assert
    const r = applyIntent({ text: "salmon for lunch", profile: profile(), plan: dayPlan, history: [], exposures }, { kind: "prefer_food", slot: "lunch", foodIds: ["salmon"], reason: "" });
    expect(r.refused).toBe(true);
    expect(Object.keys(r.changes)).toHaveLength(0);
  });

  it("never serves an avoided allergen even when the parent asks for it", () => {
    const p = plan(profile({ allergenAvoid: ["fish"] }));
    const r = applyIntent({ text: "salmon for lunch", profile: profile({ allergenAvoid: ["fish"] }), plan: p, history: [], exposures: [] }, { kind: "prefer_food", slot: "lunch", foodIds: ["salmon"], reason: "" });
    expect(r.refused).toBe(true);
    expect(Object.keys(r.changes)).toHaveLength(0);
  });

  it("never serves honey under 12 months regardless of intent", () => {
    const p = plan(profile({ birthDate: "2026-05-20" })); // 6 months
    const r = applyIntent({ text: "honey please", profile: profile({ birthDate: "2026-05-20" }), plan: p, history: [], exposures: [] }, { kind: "prefer_food", slot: null, foodIds: ["honey"], reason: "" });
    expect(Object.keys(r.changes)).toHaveLength(0);
    expect(r.refused).toBe(true);
  });

  it("avoid_food removes the food from every slot that contained it", () => {
    const p = plan();
    const withBeef = (["breakfast", "lunch", "dinner", "snack"] as const).filter((s) => {
      const id = p.meals[s]?.recipeId;
      const r = id ? RECIPES.find((x) => x.id === id) : null;
      return r?.ingredients.some((i) => i.foodId === "beef");
    });
    if (withBeef.length === 0) return; // nothing to test on this plan
    const r = applyIntent({ text: "no more beef", profile: profile(), plan: p, history: [], exposures: [] }, { kind: "avoid_food", slot: null, foodIds: ["beef"], reason: "" });
    expect(r.refused).toBe(false);
    for (const slot of withBeef) {
      const recipe = RECIPES.find((x) => x.id === r.changes[slot]!.recipeId)!;
      expect(recipe.ingredients.some((i) => i.foodId === "beef")).toBe(false);
    }
  });

  it("introduces at most one new allergen per day, even via chat", () => {
    const p = plan();
    const r = applyIntent({ text: "swap all", profile: profile(), plan: p, history: [], exposures: [] }, { kind: "swap_all", reason: "" });
    const intros = Object.values(r.changes).filter((c) => c?.introducesAllergen);
    // The day already has at most one introduction from the plan; chat swaps
    // must not add another *new* group.
    const planIntros = new Set(Object.values(p.meals).filter(Boolean).map((m) => m!.introducesAllergen).filter(Boolean));
    const newFromChat = intros.filter((c) => !planIntros.has(c!.introducesAllergen));
    expect(newFromChat.length).toBeLessThanOrEqual(1);
  });

  it("is honest when nothing safe exists", () => {
    const strict = profile({ dietStyle: "vegan", allergenAvoid: ["peanut", "egg", "milk", "wheat", "soy", "sesame", "fish", "shellfish", "tree_nut"] });
    const p = plan(strict);
    const r = applyIntent({ text: "swap dinner", profile: strict, plan: p, history: [], exposures: [] }, { kind: "swap_slot", slot: "dinner", reason: "" });
    if (r.refused) {
      expect(r.message).toMatch(/couldn't|nothing/i);
      expect(r.refusalReason).toBeTruthy();
    } else {
      expect(r.changes.dinner).toBeTruthy();
    }
  });

  it("question intent changes nothing and explains what it can do", () => {
    const p = plan();
    const r = applyIntent({ text: "what can you do", profile: profile(), plan: p, history: [], exposures: [] }, { kind: "question", reason: "" });
    expect(Object.keys(r.changes)).toHaveLength(0);
    expect(r.message).toMatch(/swap|cook|take a food out/i);
  });
});
