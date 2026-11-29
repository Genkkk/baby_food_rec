import { describe, expect, it } from "vitest";
import { buildNudges, topNudge } from "./nudges";
import type { AllergenExposure, BabyProfile, DayPlan, MealLog } from "./types";

const profile: BabyProfile = {
  name: "Milo",
  birthDate: "2026-02-20",
  feedingApproach: "puree",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
};

const plan: DayPlan = {
  date: "2026-11-20",
  meals: {
    breakfast: { recipeId: "blueberry-porridge", reason: "Iron-rich first tastes.", safetyNotes: [], introducesAllergen: "peanut" },
    lunch: { recipeId: "cheesy-broccoli-and-potato", reason: "Mild white fish.", safetyNotes: [], introducesAllergen: null },
    snack: { recipeId: "fruity-sticks-banana", reason: "Calcium.", safetyNotes: [], introducesAllergen: null },
    dinner: { recipeId: "sweet-potato-puree", reason: "Gentle.", safetyNotes: [], introducesAllergen: null },
  },
  summary: "Stage 2 plan.",
  stageId: 2,
};

const NOW = new Date("2026-11-20T12:00:00"); // lunch window
const base = {
  profile,
  plan,
  logs: [] as MealLog[],
  exposures: [] as AllergenExposure[],
  history: [],
  pantryFoodIds: [],
  now: NOW,
};

const log = (over: Partial<MealLog>): MealLog => ({
  id: "l" + Math.random().toString(36).slice(2, 7),
  date: "2026-11-20",
  mealSlot: "lunch",
  recipeId: null,
  foodIds: [],
  amount: "some",
  reaction: false,
  createdAt: "2026-11-20T12:30:00.000Z",
  ...over,
});

describe("buildNudges", () => {
  it("is quiet when nothing needs attention", () => {
    const logs = (["breakfast", "lunch", "snack", "dinner"] as const).map((s) => log({ mealSlot: s }));
    // After dinner window everything is logged; no allergens, no pantry.
    const nudges = buildNudges({ ...base, logs, now: new Date("2026-11-20T20:00:00") });
    // Streak celebration may fire at 3+ days, but with one day of logs it won't.
    expect(nudges.filter((n) => n.priority !== 6)).toHaveLength(0);
  });

  it("surfaces a verdict nudge first when an observation window has elapsed", () => {
    const exposures: AllergenExposure[] = [{ group: "egg", firstTriedDate: "2026-11-15", status: "observing" }];
    const nudges = buildNudges({ ...base, exposures });
    const top = topNudge(nudges);
    expect(top?.priority).toBe(1);
    expect(top?.id).toBe("verdict-egg");
    expect(top?.actions[0]?.kind).toBe("verdict");
  });

  it("nags about mealtime once the window opens and the slot is unlogged", () => {
    const nudges = buildNudges({ ...base, now: new Date("2026-11-20T12:00:00") });
    // The earliest due unlogged slot gets the nudge (breakfast has passed,
    // lunch is open — either is correct; it must be one of them).
    const meal = nudges.find((n) => n.id.startsWith("mealtime-"));
    expect(meal).toBeTruthy();
    expect(meal?.actions[0]?.href).toContain("/cook/");
  });

  it("prioritises a first-taste follow-up over plain mealtime", () => {
    // Breakfast introduced peanut; its window passed; not logged.
    const nudges = buildNudges({ ...base, now: new Date("2026-11-20T12:00:00") });
    expect(topNudge(nudges)?.priority).toBeLessThan(3);
  });

  it("never shows a quota or paid-tier tip, and never speaks as a persona", () => {
    const nudges = buildNudges({ ...base, now: new Date("2026-11-20T20:30:00") });
    expect(nudges.some((n) => n.id === "quota")).toBe(false);
    for (const n of nudges) {
      expect(n.title + n.body).not.toMatch(/\bPip\b|\bPro\b|\btell me\b|\bI'll\b|trial|upgrade/i);
    }
  });

  it("uses structured log / swap actions instead of chat intents", () => {
    const meal = buildNudges({ ...base, now: new Date("2026-11-20T12:00:00") }).find((n) => n.id.startsWith("mealtime-"))!;
    expect(meal.actions[1]).toEqual({ label: "Log: loved it", kind: "log", slot: meal.id.replace("mealtime-", ""), amount: "loved" });
    const gap = buildNudges({ ...base, pantryFoodIds: ["cod", "peas"], now: new Date("2026-11-20T12:00:00") }).find((n) => n.id.startsWith("pantry-gap"))!;
    expect(gap.actions.find((a) => a.kind === "swap")?.slot).toBe(gap.id.replace("pantry-gap-", ""));
  });

  it("flags a pantry gap for the next meal when items are missing", () => {
    const pantry = ["cod", "peas"]; // leek missing for lunch
    const nudges = buildNudges({ ...base, pantryFoodIds: pantry, now: new Date("2026-11-20T12:00:00") });
    const gap = nudges.find((n) => n.id.startsWith("pantry-gap"));
    expect(gap).toBeTruthy();
  });

  it("writes mealtime titles out in full, sentence case, no stacked exclamations", () => {
    const titles = (["2026-11-20T08:00:00", "2026-11-20T12:00:00", "2026-11-20T15:30:00", "2026-11-20T18:30:00"] as const)
      .map((t) => buildNudges({ ...base, logs: [], now: new Date(t) }).find((n) => n.id.startsWith("mealtime-"))?.title)
      .filter(Boolean);
    for (const t of titles) expect(["Breakfast time", "Lunchtime", "Snack time", "Dinnertime"]).toContain(t);
    expect(titles).toContain("Breakfast time");
    const cleared = buildNudges({ ...base, plan: null, exposures: [{ group: "milk", firstTriedDate: "2026-11-10", status: "cleared", resolvedAt: "2026-11-19" }] });
    expect(cleared.find((n) => n.id === "cleared-milk")?.title).toBe("Milk cleared");
  });

  it("sorts by priority ascending", () => {
    const nudges = buildNudges({ ...base, now: new Date("2026-11-20T12:00:00") });
    const priorities = nudges.map((n) => n.priority);
    expect([...priorities].sort((a, b) => a - b)).toEqual(priorities);
  });
});
