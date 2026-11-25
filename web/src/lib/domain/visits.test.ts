import { describe, expect, it } from "vitest";
import { buildOnePagerText, upcomingVisit, visitPrep, visits, WELL_VISIT_MONTHS } from "./visits";
import type { AllergenExposure, BabyProfile, MealLog } from "./types";

const D = (y: number, m: number, d: number) => new Date(y, m, d, 9, 0);

describe("visits", () => {
  it("derives the AAP well-visit dates from the birth date", () => {
    const v = visits("2025-11-20", D(2026, 10, 17));
    expect(v.map((x) => x.months)).toEqual([...WELL_VISIT_MONTHS]);
    expect(v.map((x) => x.date)).toEqual([
      "2026-05-20",
      "2026-08-20",
      "2026-11-20",
      "2027-02-20",
      "2027-05-20",
      "2027-11-20",
      "2028-05-20",
      "2028-11-20",
    ]);
    expect(v[2]).toMatchObject({ months: 12, date: "2026-11-20", daysUntil: 3, label: "12-month checkup" });
    expect(v[0].daysUntil).toBeLessThan(0); // past
    expect(v[7].daysUntil).toBeGreaterThan(700); // far ahead
  });

  it("clamps a month-end birthday to the last day of short months", () => {
    const v = visits("2025-01-31", D(2026, 0, 15));
    expect(v.find((x) => x.months === 9)?.date).toBe("2025-10-31");
    expect(v.find((x) => x.months === 15)?.date).toBe("2026-04-30"); // 31 April → 30 April
    expect(v.find((x) => x.months === 24)?.date).toBe("2027-01-31");
  });

  it("flags the upcoming visit only inside the 0–3 day prep window", () => {
    expect(upcomingVisit("2025-11-20", D(2026, 10, 17))?.months).toBe(12); // 3 days out
    expect(upcomingVisit("2025-11-20", D(2026, 10, 20))?.months).toBe(12); // on the day
    expect(upcomingVisit("2025-11-20", D(2026, 10, 16))).toBeNull(); // 4 days out
    expect(upcomingVisit("2025-11-20", D(2026, 10, 21))).toBeNull(); // the day after
    expect(upcomingVisit("2025-11-20", D(2027, 10, 17))?.months).toBe(24); // 3 days before the 24-month visit
    expect(upcomingVisit("2025-11-20", D(2030, 0, 1))).toBeNull(); // past every visit
  });
});

describe("visitPrep + buildOnePagerText", () => {
  const TODAY = D(2026, 10, 17);
  const profile: BabyProfile = {
    name: "Milo",
    birthDate: "2025-11-20",
    feedingApproach: "mixed",
    dietStyle: "none",
    allergenAvoid: ["milk"],
    dislikedFoodIds: [],
    likedFoodIds: [],
    units: "us",
  };
  const exposures: AllergenExposure[] = [
    { group: "egg", status: "cleared", firstTriedDate: "2026-10-28", resolvedAt: "2026-11-10", lastServedDate: "2026-11-16" },
    { group: "peanut", status: "observing", firstTriedDate: "2026-11-15" },
    { group: "soy", status: "reacted", firstTriedDate: "2026-11-05", resolvedAt: "2026-11-12", note: "hives" },
  ];
  let seq = 0;
  const L = (date: string, mealSlot: MealLog["mealSlot"], over: Partial<MealLog> = {}): MealLog => ({
    id: "log-" + ++seq,
    date,
    mealSlot,
    recipeId: null,
    foodIds: [],
    amount: "some",
    reaction: false,
    createdAt: date + "T12:00:00.000Z",
    ...over,
  });
  const logs: MealLog[] = [
    L("2026-11-15", "breakfast", { recipeId: "peanut-oatmeal", amount: "loved" }),
    L("2026-11-15", "lunch", { recipeId: "broccoli-beef-puree", amount: "loved" }),
    L("2026-11-16", "breakfast", { recipeId: "peanut-oatmeal", amount: "loved" }),
    L("2026-11-16", "lunch", { recipeId: "sweet-potato-puree", amount: "some" }),
    L("2026-11-14", "dinner", { recipeId: "sweet-potato-puree", amount: "none" }),
    L("2026-11-17", "snack", { foodIds: ["banana"], amount: "loved" }),
    L("2026-11-17", "dinner", { recipeId: "sweet-potato-puree", amount: "none" }),
    L("2026-11-12", "lunch", { foodIds: ["tofu"], amount: "none", reaction: true, reactionNote: "hives on cheeks" }),
    L("2026-11-10", "breakfast", { recipeId: "peanut-oatmeal", amount: "loved" }), // 7 days ago: outside the 7-day window
    L("2026-11-05", "breakfast", { recipeId: "peanut-oatmeal", amount: "loved" }), // inside 14 days
  ];

  it("sums up meals a day, iron days, the allergen board, reactions and tastes", () => {
    const p = visitPrep(profile, exposures, logs, [], TODAY);
    expect(p.baby).toEqual({ name: "Milo", ageMonths: 11, stage: "Exploring Textures" });
    // Window = 11th–17th: the 12th (reaction), 14th (refusal), 15th, 16th, 17th are logged; the 10th is out.
    expect(p.loggedDays7).toBe(5);
    expect(p.mealsPerDay).toBe(1.6); // 8 meals across 5 logged days
    expect(p.ironDays7).toBe(3); // 12th (tofu is iron-rich), 15th, 16th
    expect(p.avoided).toEqual(["milk"]);

    const by = Object.fromEntries(p.allergens.map((a) => [a.group, a]));
    expect(by.egg).toEqual({ group: "egg", status: "cleared", firstTriedDate: "2026-10-28", resolvedAt: "2026-11-10", lastServedDate: "2026-11-16" });
    expect(by.peanut).toMatchObject({ status: "observing", firstTriedDate: "2026-11-15" });
    expect(by.soy).toMatchObject({ status: "reacted", note: "hives" });
    expect(by.milk).toEqual({ group: "milk", status: "avoided" });
    expect(by.tree_nut).toEqual({ group: "tree_nut", status: "untried" });

    expect(p.reactions.map((r) => r.date)).toEqual(["2026-11-12"]);
    expect(p.lovedFoods).toEqual(["Iron-fortified infant oatmeal", "Peanut butter"]);
    expect(p.refusedFoods).toEqual(["Sweet potato"]); // never "Olive oil"
    expect(p.questions).toHaveLength(5); // six apply; the generic weight question is the one trimmed
    expect(p.questions[0]).toBe("Is Milo getting enough iron? 3 iron-rich days this week.");
    expect(p.questions.some((q) => /refuses Sweet potato/.test(q))).toBe(true);
    expect(p.questions.at(-1)).toMatch(/meals a day plus milk/);
  });

  it("keeps a reacted exposure visible as reacted even when it is on the avoid list", () => {
    const p = visitPrep({ ...profile, allergenAvoid: ["milk", "soy"] }, exposures, [], [], TODAY);
    expect(p.allergens.find((a) => a.group === "soy")?.status).toBe("reacted");
    expect(p.avoided).toEqual(["milk", "soy"]);
  });

  it("renders the one-pager as plain text a pediatrician can read", () => {
    const p = visitPrep(profile, exposures, logs, [], TODAY);
    const text = buildOnePagerText(p, upcomingVisit(profile.birthDate, TODAY), TODAY);
    expect(text.split("\n")[0]).toBe("Milo's 12-month checkup — feeding summary");
    expect(text).toContain("11 months · Exploring Textures");
    expect(text).toContain("Meals: about 1.6 a day (logged 5 of the last 7 days) · 3 iron-rich days");
    expect(text).toContain("- Egg: cleared 11/10, last served 11/16");
    expect(text).toContain("- Peanut: watching, first taste 11/15");
    expect(text).toContain("- Soy: reacted 11/12 — hives");
    expect(text).toContain("- Milk: on the avoid list");
    expect(text).toContain("- Tree nuts: not tried yet");
    expect(text).toContain("Reactions logged:\n- 11/12: hives on cheeks");
    expect(text).toContain("Loves: Iron-fortified infant oatmeal, Peanut butter");
    expect(text).toContain("Refuses: Sweet potato");
    expect(text).toContain("Questions for the doctor:\n- Is Milo getting enough iron?");
    expect(text.endsWith("Educational information — not medical advice. Always check with your pediatrician.")).toBe(true);
    expect(text).not.toContain("Olive oil");
  });

  it("is honest and short for a brand-new profile", () => {
    const p = visitPrep({ ...profile, birthDate: "2026-05-20" }, [], [], [], TODAY);
    expect(p).toMatchObject({ mealsPerDay: 0, loggedDays7: 0, ironDays7: 0, lovedFoods: [], refusedFoods: [], reactions: [] });
    expect(p.questions.at(-1)).toMatch(/Weight and length/);
    const text = buildOnePagerText(p, null, TODAY);
    expect(text.split("\n")[0]).toBe("Milo — feeding summary");
    expect(text).toContain("Meals: about 0 a day (logged 0 of the last 7 days) · 0 iron-rich days");
  });
});
