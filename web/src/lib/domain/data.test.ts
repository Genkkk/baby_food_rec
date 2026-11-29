import { describe, expect, it } from "vitest";
import { FOODS } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { checkRecipe } from "./safety";
import { generatePlan } from "./agent";
import { STAGES } from "./stages";
import type { BabyProfile } from "./types";

/**
 * Data-integrity suite over the LIVE database — the same invariants the
 * curator validated manually, made permanent so future content edits can't
 * silently break the engine or ship dead recipes.
 */

const foods = new Map(FOODS.map((f) => [f.id, f]));
const noAllergens: Pick<BabyProfile, "allergenAvoid"> = { allergenAvoid: [] };

describe("food database integrity", () => {
  it("has unique ids", () => {
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length);
  });

  it("covers all 9 Big-9 allergen groups as allergenGroup values", () => {
    const groups = new Set(FOODS.map((f) => f.allergenGroup).filter(Boolean));
    for (const g of ["milk", "egg", "peanut", "tree_nut", "wheat", "soy", "sesame", "fish", "shellfish"]) {
      expect(groups.has(g as never), "missing allergen group " + g).toBe(true);
    }
  });

  it("shape-rule foods always carry a shapeRule text", () => {
    for (const f of FOODS.filter((x) => x.chokingHazard !== "none")) {
      expect(
        f.chokingHazard === "needs_processing" || typeof f.shapeRule === "string",
        f.id + " has age_shape_rule without shapeRule",
      ).toBe(true);
    }
  });
});

describe("recipe database integrity", () => {
  it("has unique ids", () => {
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
  });

  it("every ingredient references an existing food", () => {
    for (const r of RECIPES) {
      for (const ing of r.ingredients) {
        expect(foods.has(ing.foodId), r.id + " references unknown food " + ing.foodId).toBe(true);
      }
    }
  });

  it("every recipe passes the safety engine at its own minimum age (no dead content)", () => {
    for (const r of RECIPES) {
      const verdict = checkRecipe(r, foods, {
        ageMonths: r.minAgeMonths,
        profile: noAllergens,
        exposures: [],
      });
      expect(
        verdict.blocked,
        r.id + " is self-blocked: " + verdict.messages.join(" / "),
      ).toBe(false);
    }
  });

  it("every recipe also passes at its maximum age", () => {
    for (const r of RECIPES) {
      const verdict = checkRecipe(r, foods, {
        ageMonths: r.maxAgeMonths,
        profile: noAllergens,
        exposures: [],
      });
      expect(verdict.blocked, r.id + " blocked at maxAge: " + verdict.messages.join(" / ")).toBe(false);
    }
  });

  it("stage field matches the youngest age per the stage table (4–5m early-allergen recipes clamp to stage 1)", () => {
    for (const r of RECIPES) {
      const effMin = Math.max(r.minAgeMonths, STAGES[0].minAgeMonths);
      const stage = STAGES.find((s) => effMin >= s.minAgeMonths && effMin <= s.maxAgeMonths);
      expect(stage, r.id + " minAge " + r.minAgeMonths + " outside all stages").toBeDefined();
      expect(r.stage, r.id + " stage mismatch").toBe(stage!.id);
    }
  });

  it("launch gate: 100+ sourced recipes, 5+ starting in each of stages 1-3, 9 allergen spotlights", () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(100);
    // Sources label recipes from 6, 7, 10 and 12 months, so no recipe STARTS in
    // stage 4 (18+ months); toddlers are covered by recipes running to 36 months
    // (see the coverage matrix below).
    for (const s of STAGES.filter((x) => x.id !== 4)) {
      expect(RECIPES.filter((r) => r.stage === s.id).length, "stage " + s.id + " too thin").toBeGreaterThanOrEqual(5);
    }
    expect(RECIPES.filter((r) => r.maxAgeMonths >= 36).length).toBeGreaterThanOrEqual(30);
    expect(RECIPES.filter((r) => r.tags.includes("allergen-first")).length).toBeGreaterThanOrEqual(9);
  });
});

describe("sourced recipe library (owner rule: every recipe is citable)", () => {
  it("every recipe carries a complete citation", () => {
    for (const r of RECIPES) {
      expect(r.source.publisher.length, r.id).toBeGreaterThan(2);
      expect(r.source.title.length, r.id).toBeGreaterThan(2);
      expect(r.source.url, r.id).toMatch(/^https:\/\//);
      expect(r.source.accessed, r.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const a of r.alsoIn ?? []) {
        expect(a.publisher.length, r.id).toBeGreaterThan(2);
        expect(a.url, r.id).toMatch(/^https:\/\//);
      }
    }
  });

  it("only cites allowed publishers", () => {
    const allowed = /NHS|First Steps Nutrition Trust|Extension|USDA|WIC|CDC|American Academy of Pediatrics|HealthyChildren|eatright|Academy of Nutrition and Dietetics/i;
    for (const r of RECIPES) expect(r.source.publisher, r.id).toMatch(allowed);
  });

  it("never shows an invented time: unstated times are 0 and flagged", () => {
    for (const r of RECIPES) {
      if (r.timeNotStated) expect(r.prepMin + r.cookMin, r.id).toBe(0);
      expect(r.steps.length, r.id).toBeGreaterThan(0);
      expect(r.ingredients.length, r.id).toBeGreaterThan(0);
    }
  });

  it("keeps the sweet potato purée id used by fixtures and screenshots", () => {
    expect(RECIPES.some((r) => r.id === "sweet-potato-puree")).toBe(true);
  });
});

describe("coverage matrix (age band x meal slot, live safety rules)", () => {
  const SLOTS = ["breakfast", "lunch", "dinner", "snack"] as const;
  const AGES = [6, 7, 8, 9, 10, 11, 12, 15, 18, 24, 30, 36];
  const count = (age: number, slot: (typeof SLOTS)[number], approach: "puree" | "blw" | "mixed") =>
    RECIPES.filter(
      (r) =>
        r.mealSlots.includes(slot) &&
        r.approach.includes(approach) &&
        !checkRecipe(r, foods, { ageMonths: age, profile: noAllergens, exposures: [] }).blocked,
    ).length;

  it("every band has at least 4 safe candidates per slot for mixed feeding, and 3 for purée-only or BLW-only", () => {
    for (const age of AGES) {
      for (const slot of SLOTS) {
        expect(count(age, slot, "mixed"), `${age}m ${slot} mixed`).toBeGreaterThanOrEqual(4);
        expect(count(age, slot, "puree"), `${age}m ${slot} puree`).toBeGreaterThanOrEqual(3);
        expect(count(age, slot, "blw"), `${age}m ${slot} blw`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe("live engine over live data (golden path)", () => {
  const profile = (birthDate: string): BabyProfile => ({
    name: "Gold",
    birthDate,
    feedingApproach: "mixed",
    dietStyle: "none",
    allergenAvoid: [],
    dislikedFoodIds: [],
    likedFoodIds: [],
    units: "us",
  });

  const AGES: [string, string, number][] = [
    ["6-month-old", "2026-05-20", 6],
    ["9-month-old", "2026-02-20", 9],
    ["12-month-old", "2025-11-20", 12],
    ["18-month-old", "2025-05-20", 18],
    ["24-month-old", "2024-11-20", 24],
  ];

  for (const [label, birthDate, months] of AGES) {
    it("plans a full day for a " + label + " (all 4 slots, no guardrail notes)", () => {
      const { plan, guardrailNotes } = generatePlan({
        profile: profile(birthDate),
        date: "2026-11-20",
        history: [],
        exposures: [],
      });
      const filled = Object.values(plan.meals).filter(Boolean);
      expect(filled.length, label + ": " + guardrailNotes.join("; ")).toBe(4);
      expect(guardrailNotes).toHaveLength(0);
      expect(plan.summary.length).toBeGreaterThan(10);
    });
  }

  it("plans for every diet style without empty slots", () => {
    for (const style of ["vegetarian", "vegan", "pescatarian", "halal", "kosher", "gluten_free"] as const) {
      const { plan, guardrailNotes } = generatePlan({
        profile: { ...profile("2026-02-20"), dietStyle: style },
        date: "2026-11-20",
        history: [],
        exposures: [],
      });
      const filled = Object.values(plan.meals).filter(Boolean);
      expect(filled.length, style + ": " + guardrailNotes.join("; ")).toBeGreaterThanOrEqual(3);
    }
  });

  it("a week of plans never repeats a recipe within any single day and varies across days", () => {
    const weekPlans: string[][] = [];
    for (let d = 0; d < 7; d++) {
      const date = "2026-11-1" + d;
      const { plan } = generatePlan({
        profile: profile("2026-05-05"), // 6 completed months across Nov 10–16
        date,
        history: weekPlans.flatMap((ids, i) =>
          ids.map((id, slot) => ({ date: "2026-11-1" + i, mealSlot: (["breakfast", "lunch", "dinner", "snack"] as const)[slot], recipeId: id, action: "served" as const })),
        ),
        exposures: [],
      });
      const ids = (["breakfast", "lunch", "dinner", "snack"] as const).map((s) => plan.meals[s]!.recipeId);
      expect(new Set(ids).size).toBe(4);
      weekPlans.push(ids);
    }
    const flat = weekPlans.flat();
    // 6-month pool is small; week-level variety is soft, within-day uniqueness
    // is the hard invariant. Expect >= 9 distinct recipes across 28 picks.
    expect(new Set(flat).size).toBeGreaterThanOrEqual(9);
  });
});

describe("allergen spotlights over the sourced library", () => {
  it("finds a recipe for every group the sources cover", async () => {
    const { spotlightRecipeIdFor } = await import("./allergens");
    for (const g of ["peanut", "egg", "milk", "wheat", "soy", "sesame", "fish"] as const) {
      expect(spotlightRecipeIdFor(g, RECIPES), g).not.toBeNull();
    }
    // No sourced recipe uses tree nuts or shellfish.
    expect(spotlightRecipeIdFor("tree_nut", RECIPES)).toBeNull();
    expect(spotlightRecipeIdFor("shellfish", RECIPES)).toBeNull();
  });
});
