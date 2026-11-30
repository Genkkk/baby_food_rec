import { describe, expect, it } from "vitest";
import { initialState, normalizeState } from "./app-state";

describe("normalizeState (saved documents)", () => {
  it("loads a document saved by the retired paid tier and drops its billing keys", () => {
    const old = {
      ...initialState(),
      profile: { name: "Mia", birthDate: "2026-02-20", feedingApproach: "mixed", dietStyle: "none", allergenAvoid: [], dislikedFoodIds: [], likedFoodIds: [], units: "us" },
      entitlement: { tier: "pro", since: "2026-11-01", plan: "yearly", expiresAt: "2027-11-01" },
      usage: { date: "2026-11-20", count: 3 },
      trialStartedAt: "2026-11-01",
    };
    const s = normalizeState(JSON.parse(JSON.stringify(old)), "2026-11-29");
    expect(s.profile?.name).toBe("Mia");
    expect(s.version).toBe(2);
    expect(s).not.toHaveProperty("entitlement");
    expect(s).not.toHaveProperty("usage");
    expect(s).not.toHaveProperty("trialStartedAt");
  });

  it("fills missing fields and survives garbage", () => {
    expect(normalizeState({ logs: "nope" }, "2026-11-29").logs).toEqual([]);
    expect(normalizeState(null).profile).toBeNull();
  });
});
