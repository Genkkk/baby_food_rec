import { describe, expect, it } from "vitest";
import { ageInMonths, stageForAge, STAGES } from "./stages";
import { dailyQuota, FREE_DAILY_PLANS, formatPrice, isProActive, PLANS } from "./billing";
import { canIntroduceNewToday, groupStates, nextToIntroduce } from "./allergens";
import type { AllergenExposure, BabyProfile } from "./types";

describe("ageInMonths (completed months, UTC-safe)", () => {
  it("computes whole months", () => {
    expect(ageInMonths("2026-05-01", new Date("2026-11-01T10:00:00Z"))).toBe(6);
    expect(ageInMonths("2026-05-01", new Date("2026-11-30T10:00:00Z"))).toBe(6);
  });

  it("does not count an incomplete month", () => {
    expect(ageInMonths("2026-05-20", new Date("2026-11-01T10:00:00Z"))).toBe(5);
  });

  it("handles same-day and future dates", () => {
    expect(ageInMonths("2026-11-01", new Date("2026-11-01T00:00:00Z"))).toBe(0);
  });
});

describe("stages", () => {
  it("maps ages to the right stage", () => {
    expect(stageForAge(6)?.id).toBe(1);
    expect(stageForAge(9)?.id).toBe(2);
    expect(stageForAge(12)?.id).toBe(3);
    expect(stageForAge(18)?.id).toBe(4);
    expect(stageForAge(24)?.id).toBe(4);
  });

  it("returns null outside the 6–24m window (education states)", () => {
    expect(stageForAge(3)).toBeNull();
    expect(stageForAge(30)?.id).toBe(4); // Stage 4 runs through 36 months (TT-20)
  expect(stageForAge(37)).toBeNull();
  });

  it("stages are contiguous with no gaps or overlaps", () => {
    for (let m = 6; m <= 24; m++) {
      expect(stageForAge(m)).not.toBeNull();
    }
    for (let i = 1; i < STAGES.length; i++) {
      expect(STAGES[i].minAgeMonths).toBe(STAGES[i - 1].maxAgeMonths + 1);
    }
  });
});

describe("billing model", () => {
  const free = { tier: "free", since: null, plan: null, expiresAt: null } as const;
  const pro = { tier: "pro", since: "2026-11-01", plan: "yearly", expiresAt: "2027-11-01" } as const;

  it("free tier has the documented quota", () => {
    expect(FREE_DAILY_PLANS).toBe(1);
    expect(dailyQuota(free)).toBe(1);
  });

  it("pro tier is unlimited while unexpired", () => {
    expect(dailyQuota(pro)).toBe(Infinity);
    expect(isProActive(pro, "2026-12-01")).toBe(true);
    expect(isProActive(pro, "2027-12-01")).toBe(false);
  });

  it("prices match the researched pricing decision", () => {
    expect(PLANS.find((p) => p.id === "monthly")!.priceCents).toBe(1299);
    expect(PLANS.find((p) => p.id === "yearly")!.priceCents).toBe(7999);
    expect(formatPrice(1299)).toBe("$12.99");
    expect(formatPrice(7999)).toBe("$79.99");
    expect(formatPrice(667)).toBe("$6.67");
  });

  it("annual undercuts monthly by ~49% (the researched lever)", () => {
    const [m, y] = [PLANS[0], PLANS[1]];
    expect(y.priceCents / (m.priceCents * 12)).toBeCloseTo(0.513, 1);
  });
});

describe("allergen scheduler", () => {
  const avoid: BabyProfile["allergenAvoid"] = ["fish"];

  it("prioritizes peanut, then egg", () => {
    expect(nextToIntroduce([], [])).toBe("peanut");
    expect(
      nextToIntroduce([{ group: "peanut", firstTriedDate: "2026-11-01", status: "cleared" }], []),
    ).toBe("egg");
  });

  it("skips avoided groups", () => {
    const clearedPeanutEgg: AllergenExposure[] = [
      { group: "peanut", firstTriedDate: "2026-11-01", status: "cleared" },
      { group: "egg", firstTriedDate: "2026-11-02", status: "cleared" },
      { group: "milk", firstTriedDate: "2026-11-03", status: "cleared" },
    ];
    // fish is avoided → next is wheat
    expect(nextToIntroduce(clearedPeanutEgg, avoid)).toBe("wheat");
  });

  it("no new allergens while observing one", () => {
    const observing: AllergenExposure[] = [
      { group: "peanut", firstTriedDate: "2026-11-19", status: "observing" },
    ];
    expect(canIntroduceNewToday(observing)).toBe(false);
    expect(nextToIntroduce(observing, [])).toBeNull();
  });

  it("groupStates labels every Big-9 group", () => {
    const states = groupStates([], ["fish"]);
    expect(states.length).toBe(9);
    expect(states.find((s) => s.group === "fish")!.status).toBe("avoided");
    expect(states.find((s) => s.group === "peanut")!.status).toBe("untried");
  });
});
