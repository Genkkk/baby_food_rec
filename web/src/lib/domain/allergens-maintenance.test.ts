import { describe, expect, it } from "vitest";
import {
  MAINTENANCE_INTERVAL_DAYS,
  buildScheduler,
  foodsForGroup,
  maintenanceDue,
  nextToIntroduce,
  orderWithFirst,
  resolveOrder,
} from "./allergens";
import { buildNudges } from "./nudges";
import type { AllergenExposure, AllergenGroup, BabyProfile, MealLog } from "./types";

const TODAY = new Date("2026-11-20T12:00:00");
const cleared = (group: AllergenGroup, over: Partial<AllergenExposure> = {}): AllergenExposure => ({
  group,
  status: "cleared",
  firstTriedDate: "2026-10-01",
  resolvedAt: "2026-10-05",
  ...over,
});

describe("order override (TT-15)", () => {
  it("follows the evidence order by default and a pediatrician's order when given", () => {
    expect(nextToIntroduce([], [])).toBe("peanut");
    expect(nextToIntroduce([], [], orderWithFirst("egg"))).toBe("egg");
    expect(nextToIntroduce([], [], ["milk", "egg"])).toBe("milk");
    // What is tried or avoided is still skipped, wherever it sits in the order.
    const tried = [cleared("egg")];
    expect(nextToIntroduce(tried, [], orderWithFirst("egg"))).toBe("peanut");
    expect(nextToIntroduce([], ["peanut"], orderWithFirst("egg"))).toBe("egg");
    // One new allergen at a time still rules.
    expect(nextToIntroduce([{ group: "milk", status: "observing", firstTriedDate: "2026-11-20" }], [], orderWithFirst("egg"))).toBeNull();
  });

  it("builds a complete, de-duplicated order from whatever was stored", () => {
    expect(orderWithFirst("sesame")[0]).toBe("sesame");
    expect(orderWithFirst("sesame")).toHaveLength(9);
    expect(orderWithFirst("sesame").filter((g) => g === "sesame")).toHaveLength(1);
    expect(resolveOrder(null)).toEqual(resolveOrder(undefined));
    expect(resolveOrder(["egg", "egg", "milk"])).toEqual(["egg", "milk", "peanut", "wheat", "soy", "sesame", "fish", "tree_nut", "shellfish"]);
  });

  it("lets the Pro scheduler introduce the chosen group first", () => {
    const days = buildScheduler([], [], "2026-11-20", 14, orderWithFirst("egg"));
    expect(days.find((d) => d.introduce)?.introduce).toBe("egg");
    expect(days.find((d) => d.introduce && d.introduce !== "egg")?.introduce).toBe("peanut");
  });

  it("widens a group to the foods that carry it", () => {
    expect(foodsForGroup("egg")).toContain("egg");
    expect(foodsForGroup("milk")).toEqual(expect.arrayContaining(["yogurt-whole", "cheese-cheddar", "milk-cows"]));
    expect(foodsForGroup("peanut")).toEqual(["peanut-butter"]);
  });
});

describe("maintenance (TT-12)", () => {
  it("flags a cleared group that has gone a week without being served", () => {
    const due = maintenanceDue([cleared("egg", { lastServedDate: "2026-11-13" })], TODAY); // exactly 7 days
    expect(due).toEqual([{ group: "egg", daysSince: 7, lastServedDate: "2026-11-13" }]);
    expect(maintenanceDue([cleared("egg", { lastServedDate: "2026-11-14" })], TODAY)).toEqual([]); // 6 days: fine
  });

  it("counts a group never served since it was cleared as overdue from the clearing date", () => {
    expect(maintenanceDue([cleared("egg", { resolvedAt: "2026-11-11" })], TODAY)).toEqual([
      { group: "egg", daysSince: 9, lastServedDate: null },
    ]);
    // Served before it was cleared does not count as maintenance.
    expect(maintenanceDue([cleared("egg", { resolvedAt: "2026-11-10", lastServedDate: "2026-11-08" })], TODAY)).toEqual([
      { group: "egg", daysSince: 10, lastServedDate: null },
    ]);
    // Freshly cleared with no serving yet is not nagged about.
    expect(maintenanceDue([cleared("egg", { resolvedAt: "2026-11-19" })], TODAY)).toEqual([]);
  });

  it("ignores groups that are not cleared, and lists the most overdue first", () => {
    const exposures: AllergenExposure[] = [
      { group: "peanut", status: "observing", firstTriedDate: "2026-09-01", lastServedDate: "2026-09-02" },
      { group: "soy", status: "reacted", firstTriedDate: "2026-09-01", resolvedAt: "2026-09-05" },
      cleared("milk", { resolvedAt: "2026-11-10" }),
      cleared("wheat", { resolvedAt: "2026-10-01" }),
    ];
    expect(maintenanceDue(exposures, TODAY).map((m) => m.group)).toEqual(["wheat", "milk"]);
    expect(MAINTENANCE_INTERVAL_DAYS).toBe(7);
  });

  it("becomes a priority-6.5 nudge with a 'we have {group}' action, after the celebration and before quota", () => {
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
    const logs: MealLog[] = [];
    const exposures = [cleared("egg", { resolvedAt: "2026-11-11" }), cleared("peanut", { resolvedAt: "2026-11-18" })];
    const nudges = buildNudges({ profile, plan: null, logs, exposures, history: [], pantryFoodIds: [], isPro: false, usageLeftToday: 1, now: TODAY });
    const ids = nudges.map((n) => n.id);
    expect(ids).toContain("maintenance-egg");
    const n = nudges.find((x) => x.id === "maintenance-egg")!;
    expect(n).toMatchObject({
      priority: 6.5,
      title: "egg in 9 days?",
      body: "egg hasn't been served in 9 days — keep it in rotation 2–3× a week.",
      actions: [{ label: "We have egg", kind: "intent", text: "We have egg" }],
    });
    // peanut cleared this week (celebration, 6) sits above maintenance (6.5)
    expect(ids.indexOf("cleared-peanut")).toBeLessThan(ids.indexOf("maintenance-egg"));
    expect(ids.indexOf("maintenance-egg")).toBe(ids.length - 1); // no plan today → no quota nudge
  });
});
