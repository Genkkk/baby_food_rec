import { describe, expect, it } from "vitest";
import { foodById, chokingGuidance, firstSafeAge, firstTasteGuidance, verdictRows } from "./_lib";

/**
 * Age-band verdicts for the programmatic food guides (TT-19): the same
 * checkRecipe call the app makes, run at AAP well-visit ages with a neutral
 * profile. Redlines must hold, min-ages must lift, choking rules must show.
 */

const honey = foodById("honey")!;
const strawberry = foodById("strawberry")!;
const grape = foodById("grape")!;

describe("food guide age bands", () => {
  it("honey is never safe under 12 months and fine after", () => {
    const rows = verdictRows(honey);
    expect(rows.map((r) => r.verdict)).toEqual(["not_yet", "not_yet", "safe", "safe", "safe"]);
    expect(rows[0].message).toContain("Honey is off the table before 12 months");
    expect(rows[0].sources).toContain("FDA");
    expect(rows[0].sources).toContain("AAP");
    expect(firstSafeAge(honey)).toBe(12);
  });

  it("strawberries are safe at every band from 6 months", () => {
    expect(verdictRows(strawberry).every((r) => r.verdict === "safe")).toBe(true);
    expect(firstSafeAge(strawberry)).toBe(6);
  });

  it("grapes are fine from 6 months but always carry the choking shape rule", () => {
    const rows = verdictRows(grape);
    expect(rows.every((r) => r.verdict === "safe")).toBe(true);
    // whole/halved grapes are the hazard; the rule says quarter them
    const guidance = chokingGuidance(grape);
    expect(guidance).toContain("quarter");
    expect(guidance).toContain("grapes");
  });

  it("a later first food (edamame) lifts at 9 months with the engine's own line", () => {
    const rows = verdictRows(foodById("edamame")!);
    expect(rows[0].verdict).toBe("not_yet");
    expect(rows[0].message).toContain("starts at 9 months");
    expect(rows[1].verdict).toBe("safe");
  });

  it("first-taste guidance fires only for Big-9 allergen foods", () => {
    expect(firstTasteGuidance(strawberry)).toBeNull();
    expect(firstTasteGuidance(foodById("egg")!)).toContain("First egg taste");
  });
});
