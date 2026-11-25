import { describe, expect, it } from "vitest";
import { GAGGING_VS_CHOKING, LADDER, ladderDue, nextRung, rungFor } from "./ladder";
import type { BabyProfile } from "./types";

const profile = (birthDate: string, over: Partial<BabyProfile> = {}): BabyProfile => ({
  name: "Milo",
  birthDate,
  feedingApproach: "mixed",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
  ...over,
});
const TODAY = new Date("2026-11-20T12:00:00");

describe("texture ladder (TT-22)", () => {
  it("has three rungs with widening textures and about two weeks in total", () => {
    expect(LADDER.map((r) => r.step)).toEqual([1, 2, 3]);
    expect(LADDER.map((r) => r.title)).toEqual(["Soft mash", "Tiny soft pieces", "Finger food"]);
    expect(LADDER.reduce((n, r) => n + r.days, 0)).toBe(14);
    expect(rungFor(1).textures).toEqual(["puree", "mash"]);
    expect(rungFor(3).textures).toContain("chunks");
    expect(nextRung(undefined)?.step).toBe(1);
    expect(nextRung(1)?.step).toBe(2);
    expect(nextRung(3)).toBeNull();
  });

  it("is due from 9 to 11 months until a rung is chosen", () => {
    expect(ladderDue(profile("2026-02-20"), TODAY)).toBe(true); // 9 months
    expect(ladderDue(profile("2025-12-21"), TODAY)).toBe(true); // 11 months
    expect(ladderDue(profile("2025-11-20"), TODAY)).toBe(false); // 12 months
    expect(ladderDue(profile("2026-02-21"), TODAY)).toBe(false); // not yet 9
    expect(ladderDue(profile("2026-02-20", { textureStep: 1 }), TODAY)).toBe(false);
  });

  it("states the gagging-vs-choking rule plainly", () => {
    expect(GAGGING_VS_CHOKING).toContain("Choking is silent");
    expect(GAGGING_VS_CHOKING).toContain("call 911");
  });
});
