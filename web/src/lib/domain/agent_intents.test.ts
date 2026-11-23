import { describe, expect, it } from "vitest";
import {
  canEatFact,
  parseAgentIntentFallback,
  resolveAgentTurn,
  type AgentTurnInput,
} from "./agent_intents";
import type { AllergenExposure, BabyProfile, DayPlan, MealLog } from "./types";

const profile = (over: Partial<BabyProfile> = {}): BabyProfile => ({
  name: "Milo",
  birthDate: "2026-02-20", // 9 months on 2026-11-20
  feedingApproach: "puree",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
  ...over,
});

const plan: DayPlan = {
  date: "2026-11-20",
  meals: {
    breakfast: { recipeId: "peanut-oatmeal", reason: "Iron-rich first tastes.", safetyNotes: [], introducesAllergen: "peanut" },
    lunch: { recipeId: "cod-pea-leek-puree", reason: "Mild white fish with peas.", safetyNotes: [], introducesAllergen: "fish" },
    snack: { recipeId: "blueberry-yogurt-bowl", reason: "Calcium + berries.", safetyNotes: [], introducesAllergen: null },
    dinner: { recipeId: "sweet-potato-puree", reason: "A gentle closer.", safetyNotes: [], introducesAllergen: null },
  },
  summary: "Stage 2 plan for 9 months.",
  stageId: 2,
};

const input = (over: Partial<AgentTurnInput> = {}): AgentTurnInput => ({
  text: "",
  profile: profile(),
  plan,
  history: [],
  exposures: [],
  logs: [],
  pantryFoodIds: [],
  now: new Date("2026-11-20T12:00:00"),
  ...over,
});

describe("parseAgentIntentFallback", () => {
  it.each([
    ["swap lunch", "swap_slot", "lunch"],
    ["can we do something else for dinner tonight", "swap_slot", "dinner"],
  ] as const)("%s -> %s", (text, kind, slot) => {
    const i = parseAgentIntentFallback(text);
    expect(i.kind).toBe(kind);
    if (i.kind === "swap_slot") expect(i.slot).toBe(slot);
  });

  it("parses loving a meal as a log", () => {
    const i = parseAgentIntentFallback("she loved lunch");
    expect(i.kind).toBe("log_meal");
    if (i.kind === "log_meal") {
      expect(i.slot).toBe("lunch");
      expect(i.amount).toBe("loved");
    }
  });

  it("parses refusal as a none log", () => {
    const i = parseAgentIntentFallback("he didn't eat dinner");
    expect(i.kind).toBe("log_meal");
    if (i.kind === "log_meal") expect(i.amount).toBe("none");
  });

  it("parses a reaction description", () => {
    const i = parseAgentIntentFallback("rash after egg this morning");
    expect(i.kind).toBe("reaction");
    if (i.kind === "reaction") expect(i.group).toBe("egg");
  });

  it("parses clearing an allergen", () => {
    const i = parseAgentIntentFallback("peanut went fine, no reaction");
    expect(i.kind).toBe("clear_allergen");
    if (i.kind === "clear_allergen") expect(i.group).toBe("peanut");
  });

  it("parses pantry additions and removals", () => {
    expect(parseAgentIntentFallback("we have salmon in the house").kind).toBe("pantry_add");
    expect(parseAgentIntentFallback("we're out of rice").kind).toBe("pantry_remove");
  });

  it("parses can-eat questions", () => {
    const i = parseAgentIntentFallback("can she have strawberries?");
    expect(i.kind).toBe("can_eat");
    if (i.kind === "can_eat") expect(i.foodIds.length).toBeGreaterThan(0);
  });

  it("parses plan questions and help", () => {
    expect(parseAgentIntentFallback("what's for lunch?").kind).toBe("plan_question");
    expect(parseAgentIntentFallback("why did you pick this?").kind).toBe("plan_question");
    expect(parseAgentIntentFallback("help").kind).toBe("help");
  });

  it("falls back to question for smalltalk", () => {
    expect(parseAgentIntentFallback("hello there").kind).toBe("question");
  });
});

describe("resolveAgentTurn", () => {
  it("logs a meal for the named slot with the plan's recipe", () => {
    const r = resolveAgentTurn(input({ text: "loved lunch" }), parseAgentIntentFallback("loved lunch"));
    expect(r.intent).toBe("log_meal");
    const a = r.actions[0];
    expect(a?.type).toBe("log");
    if (a?.type === "log") {
      expect(a.slot).toBe("lunch");
      expect(a.amount).toBe("loved");
      expect(a.recipeId).toBe("cod-pea-leek-puree");
      expect(a.foodIds.length).toBeGreaterThan(0);
    }
  });

  it("asks for confirmation before adding a reaction to the avoid list", () => {
    const r = resolveAgentTurn(input({ text: "rash after egg" }), parseAgentIntentFallback("rash after egg"));
    expect(r.actions).toHaveLength(0);
    expect(r.needsConfirmation?.type).toBe("reaction");
    if (r.needsConfirmation?.type === "reaction") expect(r.needsConfirmation.group).toBe("egg");
    expect(r.message).toMatch(/emergency services/i);
  });

  it("infers a plausible allergen from today's plan and still asks first", () => {
    // "sick after lunch": no allergen word, nothing observing — Pip proposes
    // an untried group from today's plan (fish at lunch / peanut at breakfast)
    // but never applies it without confirmation.
    const r = resolveAgentTurn(input({ text: "she got sick after lunch" }), parseAgentIntentFallback("she got sick after lunch"));
    const pending = r.needsConfirmation;
    expect(pending?.type).toBe("reaction");
    if (pending?.type === "reaction") expect(["fish", "peanut"]).toContain(pending.group);
    expect(r.actions).toHaveLength(0);
  });

  it("answers can-eat from the engine rules with sources", () => {
    const honey = canEatFact("honey", { ageMonths: 8, allergenAvoid: [], exposures: [] });
    expect(honey.verdict).toBe("not_yet");
    expect(honey.fromAgeMonths).toBe(12);
    expect(honey.note).toMatch(/12 months/);
    expect(honey.sources).toContain("FDA");
    expect(honey.sources).toContain("AAP");

    const straw = canEatFact("strawberry", { ageMonths: 8, allergenAvoid: [], exposures: [] });
    expect(straw.verdict === "yes" || straw.verdict === "not_yet").toBe(true);

    const r = resolveAgentTurn(input({ text: "can he have honey?" }), parseAgentIntentFallback("can he have honey?"));
    expect(r.message).toMatch(/12 months/);
  });

  it("answers what's for from the plan", () => {
    const r = resolveAgentTurn(input({ text: "what's for lunch?" }), parseAgentIntentFallback("what's for lunch?"));
    expect(r.message).toMatch(/lunch is cod/i);
  });

  it("reuses applyIntent for swaps and carries changes", () => {
    const r = resolveAgentTurn(input({ text: "swap lunch" }), parseAgentIntentFallback("swap lunch"));
    expect(r.intent).toBe("swap_slot");
    expect(r.changes?.lunch).toBeTruthy();
    expect(r.changes?.lunch?.recipeId).not.toBe("cod-pea-leek-puree");
    expect(r.actions[0]?.type).toBe("swap");
  });

  it("without a plan, swap points at Set the table", () => {
    const r = resolveAgentTurn(input({ text: "swap lunch", plan: null }), parseAgentIntentFallback("swap lunch"));
    expect(r.message).toMatch(/set the table/i);
    // At most a regenerate hint — never a blind swap with no plan.
    expect(r.actions.every((a) => a.type === "regenerate" || a.type === "answer")).toBe(true);
  });

  it("answers help with suggestion chips", () => {
    const r = resolveAgentTurn(input({ text: "help" }), parseAgentIntentFallback("help"));
    expect(r.suggestions.length).toBeGreaterThanOrEqual(3);
  });
});
