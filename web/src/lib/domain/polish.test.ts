import { describe, expect, it } from "vitest";
import { awaitingVerdict, buildScheduler } from "./allergens";
import { generatePlan, type AgentDeps } from "./agent";
import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import type { AllergenExposure, BabyProfile } from "./types";

const deps: AgentDeps = { recipes: RECIPES, foods: foodIndex() };

const profile = (over: Partial<BabyProfile> = {}): BabyProfile => ({
  name: "T",
  birthDate: "2026-02-20", // 9 months on 2026-11-20
  feedingApproach: "puree",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
  ...over,
});

describe("US-13 — empty slot diagnosis (plain-English reasons)", () => {
  it("explains which filter binds when diet leaves no options", () => {
    // Vegan + every allergen avoided + 9 months: extremely narrow pool.
    const p = profile({ dietStyle: "vegan", allergenAvoid: ["peanut", "egg", "milk", "wheat", "soy", "sesame", "fish", "shellfish", "tree_nut"] });
    const { plan, guardrailNotes } = generatePlan({ profile: p, date: "2026-11-20", history: [], exposures: [] }, deps);
    const empties = Object.entries(plan.meals).filter(([, v]) => v == null).map(([slot]) => slot);
    for (const slot of empties) {
      const note = plan.slotNotes?.[slot as keyof typeof plan.slotNotes];
      expect(note, slot + " should carry a reason").toBeTruthy();
      expect(note!.length).toBeGreaterThan(20);
    }
    // Every guardrail note has a matching slot note
    expect(guardrailNotes.length).toBe(empties.length);
  });

  it("names the feeding-approach mismatch when approach is the binding filter", () => {
    // A puree-only baby at 18 months where most options are finger food.
    const p = profile({ birthDate: "2025-05-20", feedingApproach: "puree" });
    const { plan } = generatePlan({ profile: p, date: "2026-11-20", history: [], exposures: [] }, deps);
    const notes = Object.values(plan.slotNotes ?? {});
    for (const n of notes) {
      expect(typeof n).toBe("string");
      expect(n).toMatch(/recipe|option|blocked|allergen|slot|months/i);
    }
  });

  it("a normal profile has no empty slots and therefore no slot notes", () => {
    const { plan } = generatePlan({ profile: profile(), date: "2026-11-20", history: [], exposures: [] }, deps);
    expect(Object.values(plan.meals).filter(Boolean).length).toBe(4);
    expect(plan.slotNotes).toBeUndefined();
  });
});

describe("US-22 — awaiting verdict after the observation window", () => {
  it("flags an exposure whose window has elapsed", () => {
    const exposures: AllergenExposure[] = [{ group: "egg", firstTriedDate: "2026-11-10", status: "observing" }];
    expect(awaitingVerdict(exposures, new Date("2026-11-20T12:00:00Z")).map((e) => e.group)).toEqual(["egg"]);
  });

  it("does not flag a fresh exposure", () => {
    const exposures: AllergenExposure[] = [{ group: "egg", firstTriedDate: "2026-11-19", status: "observing" }];
    expect(awaitingVerdict(exposures, new Date("2026-11-20T12:00:00Z"))).toHaveLength(0);
  });
});

describe("US-26 — two-week introduction scheduler (Pro)", () => {
  it("introduces one new group every other day in priority order and keeps cleared ones in rotation", () => {
    const exposures: AllergenExposure[] = [{ group: "peanut", firstTriedDate: "2026-11-01", status: "cleared" }];
    const sched = buildScheduler(exposures, [], "2026-11-20", 14);
    expect(sched).toHaveLength(14);
    const intros = sched.filter((d) => d.introduce).map((d) => d.introduce);
    // Priority order continues after peanut: egg, milk, wheat, ...
    expect(intros.slice(0, 4)).toEqual(["egg", "milk", "wheat", "soy"]);
    // Never two introductions on consecutive days
    for (let i = 1; i < sched.length; i++) {
      expect(!(sched[i].introduce && sched[i - 1].introduce)).toBe(true);
    }
    // Cleared peanut shows up as maintenance
    expect(sched.some((d) => d.maintenance.includes("peanut"))).toBe(true);
    // Skips avoided groups entirely
    const avoidSched = buildScheduler([], ["peanut", "egg"], "2026-11-20", 6);
    expect(avoidSched.flatMap((d) => [d.introduce, ...d.maintenance]).filter(Boolean)).not.toContain("peanut");
    expect(avoidSched.flatMap((d) => [d.introduce, ...d.maintenance]).filter(Boolean)).not.toContain("egg");
  });

  it("defers the first introduction when something is being observed today", () => {
    const exposures: AllergenExposure[] = [{ group: "egg", firstTriedDate: "2026-11-20", status: "observing" }];
    const sched = buildScheduler(exposures, [], "2026-11-20", 4);
    expect(sched[0].introduce).toBeNull();
  });
});
