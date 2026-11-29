import { describe, expect, it } from "vitest";
import { RECIPES } from "@/data/recipes";
import type { DayPlan, PlanPick } from "./types";
import {
  batchChecklist,
  batchQueue,
  consolidatedSections,
  consolidatedShopping,
  freezerList,
  mergeWeek,
  reheatHints,
  staplesRow,
  sumAmounts,
  weekRange,
  weekShoppingText,
  weekdayShortOf,
} from "./week";

const pick = (recipeId: string): PlanPick => ({ recipeId, reason: "", safetyNotes: [], introducesAllergen: null });
const plan = (date: string, meals: DayPlan["meals"]): DayPlan => ({ date, meals, summary: "", stageId: 2 });

const MON = "2026-11-30"; // Monday
const THU = "2026-12-03";
const monday = plan(MON, { breakfast: pick("blueberry-porridge"), dinner: pick("root-vegetable-mash") });
const thursday = plan(THU, { lunch: pick("sweet-potato-fingers"), dinner: pick("sweet-potato-and-peach-puree") });

describe("weekRange", () => {
  it("starts tomorrow on a Sunday (the plan-the-week moment)", () => {
    const dates = weekRange(new Date("2026-11-29T19:30:00")); // Sunday evening
    expect(dates).toHaveLength(7);
    expect(dates[0]).toBe("2026-11-30");
    expect(dates[6]).toBe("2026-12-06");
    expect(dates.map(weekdayShortOf)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  });
  it("starts today on a Monday and next Monday mid-week", () => {
    expect(weekRange(new Date("2026-11-30T08:00:00"))[0]).toBe(MON);
    expect(weekRange(new Date("2026-12-02T12:00:00"))[0]).toBe("2026-12-07");
  });
});

describe("mergeWeek", () => {
  it("makes one row per date with weekday flags and the matching plan", () => {
    const rows = mergeWeek([monday, thursday, { ...thursday, summary: "dup" }], MON, [MON, THU]);
    expect(rows.map((r) => r.weekday)).toEqual(["Mon", "Thu"]);
    expect(rows[0]).toMatchObject({ date: MON, isToday: true, isPast: false });
    expect(rows[0].plan?.meals.dinner?.recipeId).toBe("root-vegetable-mash");
    expect(rows[1].plan?.summary).toBe("dup"); // later plan for a date wins
    expect(mergeWeek([], "2026-12-05", [MON])[0]).toMatchObject({ isToday: false, isPast: true, plan: null });
  });
});

describe("consolidatedShopping", () => {
  const items = consolidatedShopping([monday, thursday, monday], ["banana"]);
  const byId = new Map(items.map((i) => [i.foodId, i]));

  it("dedupes foods across days and tags them with the weekdays that need them", () => {
    const sweet = byId.get("sweet-potato");
    expect(sweet).toBeTruthy();
    expect(sweet?.days).toEqual(["Mon", "Thu"]);
    expect(sweet?.count).toBe(2);
    expect(sweet?.slots).toEqual(["dinner", "lunch"]);
    expect(items.filter((i) => i.foodId === "sweet-potato")).toHaveLength(1);
  });

  it("skips what the pantry already has and counts a duplicated plan date once", () => {
    expect(byId.has("banana")).toBe(false);
    expect(byId.has("water")).toBe(false); // never shopped
    expect(byId.get("rolled-oats")?.count).toBe(1);
  });

  it("keeps supermarket order with the busiest items first", () => {
    const sections = consolidatedSections(items);
    const order = ["Produce", "Meat & fish", "Dairy & eggs", "Pantry"];
    const names = sections.map((s) => s.name);
    expect(names).toEqual(order.filter((n) => names.includes(n)));
    const produce = sections.find((s) => s.name === "Produce");
    expect(produce?.items[0]?.foodId).toBe("sweet-potato"); // 2 days beats every 1-day item
  });

  it("writes a copyable list with the weekdays", () => {
    const text = weekShoppingText(items, "Milo", MON);
    expect(text).toContain("Milo's shopping for the week of " + MON);
    expect(text).toMatch(/sweet potato/i);
    expect(text).toContain("(Mon, Thu)");
    expect(weekShoppingText([], "Milo", MON)).toMatch(/you have everything/);
  });
});

describe("staplesRow", () => {
  it("ranks the most-used missing ingredients and respects the pantry", () => {
    const row = staplesRow([monday, thursday], ["banana"]);
    // sweet potato is needed on two days; the rest on one, alphabetical by name.
    expect(row.slice(0, 2)).toEqual(["sweet-potato", "carrot"]);
    expect(row).not.toContain("banana");
    expect(row).not.toContain("water");
    expect(staplesRow([monday, thursday], [], 20)).toHaveLength(10); // every shoppable ingredient across the four recipes
    expect(staplesRow([monday, thursday], [], 3)).toHaveLength(3); // honours the limit
  });
});

describe("batchQueue", () => {
  it("keeps batch-cook / freezer-friendly recipes that make several servings, quickest first", () => {
    const queue = batchQueue([monday, thursday, plan("2026-12-04", { lunch: pick("root-vegetable-mash") })]);
    const ids = queue.map((b) => b.recipeId);
    expect(ids).toEqual(["root-vegetable-mash", "sweet-potato-and-peach-puree"].sort((a, b) => {
      const t = (id: string) => RECIPES.find((r) => r.id === id)!.prepMin + RECIPES.find((r) => r.id === id)!.cookMin;
      return t(a) - t(b);
    }));
    expect(ids).not.toContain("blueberry-porridge"); // single serving
    expect(ids).not.toContain("sweet-potato-fingers"); // not a batch/freezer tag
    const mash = queue.find((b) => b.recipeId === "root-vegetable-mash")!;
    expect(mash.days).toEqual(["Mon", "Fri"]);
    expect(mash.servingsPerBatch).toBeGreaterThan(1);
  });
});

describe("amounts", () => {
  it("sums like units and lists unlike ones", () => {
    expect(sumAmounts(["1/2 cup", "1 cup"])).toBe("1 1/2 cup");
    expect(sumAmounts(["1/2 tsp", "1 tsp"])).toBe("1 1/2 tsp");
    expect(sumAmounts(["1 cup", "2 tbsp"])).toBe("1 cup + 2 tbsp");
    expect(sumAmounts(["to taste", "to taste"])).toBe("to taste + to taste");
    expect(sumAmounts(["1 medium (about 8 oz / 230 g)"])).toBe("1 medium (about 8 oz / 230 g)");
  });

  it("builds one deduped checklist for the batch recipes", () => {
    const rows = batchChecklist(["root-vegetable-mash", "sweet-potato-and-peach-puree"]);
    const sweet = rows.find((r) => r.foodId === "sweet-potato")!;
    expect(sweet.recipes).toHaveLength(2);
    expect(rows.filter((r) => r.foodId === "sweet-potato")).toHaveLength(1);
    expect(sweet.display).toBe("1 medium sweet potato + 2 large");
    const carrot = rows.find((r) => r.foodId === "carrot")!;
    expect(carrot.amounts).toHaveLength(1);
    expect(carrot.display).toBe(carrot.amounts[0]);
  });
});

describe("freezer", () => {
  it("lists portions above zero and hints reheat for frozen recipes on the week", () => {
    const freezer = { "root-vegetable-mash": 3, "blueberry-porridge": 0 };
    expect(freezerList(freezer)).toEqual([{ recipeId: "root-vegetable-mash", name: RECIPES.find((r) => r.id === "root-vegetable-mash")!.name, portions: 3 }]);
    const hints = reheatHints(freezer, [monday, plan("2026-12-05", { lunch: pick("root-vegetable-mash") })]);
    expect(hints).toHaveLength(1);
    expect(hints[0]).toMatchObject({ recipeId: "root-vegetable-mash", portions: 3, day: "Mon" });
    expect(reheatHints({}, [monday])).toEqual([]);
  });
});
