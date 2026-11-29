import { describe, expect, it } from "vitest";
import { dayComplete, earnedTiers, nextTier, praiseFor, streakIncludingToday, tierFor } from "./praise";
import type { DayPlan, MealLog } from "./types";

const today = "2026-11-24";
const plan: DayPlan = {
  date: today,
  meals: {
    breakfast: { recipeId: "blueberry-porridge", reason: "", safetyNotes: [], introducesAllergen: null },
    lunch: { recipeId: "cheesy-broccoli-and-potato", reason: "", safetyNotes: [], introducesAllergen: null },
    snack: { recipeId: "fruity-sticks-banana", reason: "", safetyNotes: [], introducesAllergen: null },
    dinner: { recipeId: "sweet-potato-puree", reason: "", safetyNotes: [], introducesAllergen: null },
  },
  summary: "",
  stageId: 2,
};
const log = (date: string, mealSlot: MealLog["mealSlot"]): MealLog => ({
  id: date + mealSlot,
  date,
  mealSlot,
  recipeId: null,
  foodIds: [],
  amount: "some",
  reaction: false,
  createdAt: date + "T12:00:00.000Z",
});

describe("praise", () => {
  it("dayComplete needs every planned slot logged today", () => {
    const three = [log(today, "breakfast"), log(today, "lunch"), log(today, "dinner")];
    expect(dayComplete(plan, three, today)).toBe(false);
    expect(dayComplete(plan, [...three, log(today, "snack")], today)).toBe(true);
    expect(dayComplete(null, three, today)).toBe(false);
    expect(dayComplete(plan, [log("2026-11-23", "breakfast")], today)).toBe(false);
  });

  it("tiers grow with the streak", () => {
    expect(tierFor(0)).toBeNull();
    expect(tierFor(1)?.sticker).toBe("Full day");
    expect(tierFor(2)?.sticker).toBe("Two in a row");
    expect(tierFor(4)?.sticker).toBe("Hat-trick");
    expect(tierFor(7)?.sticker).toBe("Golden week");
    expect(tierFor(99)?.sticker).toBe("Monthly star");
    expect(nextTier(4)?.days).toBe(5);
    expect(nextTier(99)).toBeNull();
    expect(earnedTiers(7).map((t) => t.days)).toEqual([1, 2, 3, 5, 7]);
  });

  it("praiseFor fills the baby name and the gap to the next sticker", () => {
    const p = praiseFor(1, "Milo");
    expect(p.body).toContain("Milo");
    expect(p.toNext).toBe(1);
    expect(praiseFor(3, "Milo").tier?.sticker).toBe("Hat-trick");
    expect(praiseFor(30, "Milo").toNext).toBeNull();
  });

  it("streakIncludingToday counts today only once it is complete", () => {
    const now = new Date("2026-11-24T20:00:00");
    const yesterday = ["breakfast", "lunch", "snack", "dinner"].map((s) => log("2026-11-23", s as MealLog["mealSlot"]));
    const partial = [...yesterday, log(today, "breakfast")];
    expect(streakIncludingToday(plan, partial, now)).toEqual({ complete: false, streak: 0 });
    const full = [...yesterday, ...(["breakfast", "lunch", "snack", "dinner"] as const).map((s) => log(today, s))];
    const r = streakIncludingToday(plan, full, now);
    expect(r.complete).toBe(true);
    expect(r.streak).toBe(2);
  });
});
