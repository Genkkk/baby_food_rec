import { describe, expect, it } from "vitest";
import { arcFraction } from "./day-arc";

describe("arcFraction", () => {
  it("pins the day ends and is monotonic through the meals", () => {
    expect(arcFraction(5 * 60)).toBe(0);
    expect(arcFraction(22 * 60)).toBe(1);
    const samples = [7, 9, 11, 13, 15, 17, 19, 20].map((h) => arcFraction(h * 60));
    for (let i = 1; i < samples.length; i++) expect(samples[i]).toBeGreaterThan(samples[i - 1]);
  });
  it("puts the sun between lunch and snack mid-afternoon", () => {
    const f = arcFraction(15 * 60);
    expect(f).toBeGreaterThan(0.37);
    expect(f).toBeLessThan(0.63);
  });
});
