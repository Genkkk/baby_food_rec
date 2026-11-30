import { describe, expect, it } from "vitest";
import { missingForPlan, nextDay, prepHints, sectionShopping, shoppingText } from "./tomorrow";
import type { DayPlan } from "./types";

const plan: DayPlan = {
  date: "2026-11-25",
  meals: {
    breakfast: { recipeId: "blueberry-porridge", reason: "", safetyNotes: [], introducesAllergen: null },
    lunch: { recipeId: "jamaican-fish-curry", reason: "", safetyNotes: [], introducesAllergen: null },
    snack: { recipeId: "fruity-sticks-banana", reason: "", safetyNotes: [], introducesAllergen: null },
    dinner: { recipeId: "sweet-potato-and-peach-puree", reason: "", safetyNotes: [], introducesAllergen: null },
  },
  summary: "",
  stageId: 2,
};

describe("tomorrow", () => {
  it("lists what the plan needs and the pantry lacks, with the slots that need it", () => {
    const items = missingForPlan(plan, ["sweet-potato", "rolled-oats"]);
    const ids = items.map((i) => i.foodId);
    expect(ids).not.toContain("sweet-potato");
    expect(ids).not.toContain("rolled-oats");
    // Water and baby's milk are never on a shopping list.
    expect(ids).not.toContain("water");
    expect(items.find((i) => i.foodId === "yogurt-whole")?.slots).toEqual(["breakfast", "snack"]);
    expect(ids).toContain("cod");
    expect(ids).toContain("peas");
    expect(items.find((i) => i.foodId === "cod")?.slots).toEqual(["lunch"]);
    expect(missingForPlan(null, [])).toEqual([]);
  });

  it("walks the supermarket in order", () => {
    const sections = sectionShopping(missingForPlan(plan, []));
    const names = sections.map((s) => s.name);
    expect(names.indexOf("Produce")).toBeLessThan(names.indexOf("Meat & fish"));
    expect(names.indexOf("Meat & fish")).toBeLessThan(names.indexOf("Pantry"));
    expect(sections.flatMap((s) => s.items).length).toBeGreaterThan(4);
  });

  it("writes do-tonight hints from long cooks", () => {
    const hints = prepHints(plan);
    expect(hints.some((h) => /sweet potato/.test(h.text) && /tonight/.test(h.text))).toBe(true); // 60-minute bake
  });

  it("formats a shareable list", () => {
    const text = shoppingText(missingForPlan(plan, []), "Milo", "Wed, Nov 25");
    expect(text).toContain("Milo's shopping for Wed, Nov 25");
    expect(text).toContain("Produce:");
    expect(shoppingText([], "Milo", "Wed")).toContain("you have everything");
  });

  it("nextDay crosses month boundaries", () => {
    expect(nextDay("2026-11-30")).toBe("2026-12-01");
    expect(nextDay("2026-12-31")).toBe("2027-01-01");
  });
});
