import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { SLOT_ORDER, type DayPlan, type FoodCategory, type MealSlot } from "./types";
import { timeStated } from "./recipe-time";

/** Ingredients nobody buys at a shop: they never appear on a shopping list. */
export const NOT_SHOPPED: ReadonlySet<string> = new Set(["water", "breast-milk-formula"]);

/**
 * "Tomorrow, sorted" — the evening routine. Once today's meals are all
 * logged, the app sets tomorrow's table and turns it into a shopping list and a
 * short "do tonight" prep list. Pure functions over (plan, pantry).
 */

export interface ShoppingItem {
  foodId: string;
  name: string;
  category: FoodCategory;
  /** Slots tomorrow that need it. */
  slots: MealSlot[];
}

export const STORE_SECTION: Record<FoodCategory, string> = {
  vegetable: "Produce",
  fruit: "Produce",
  herb_spice: "Produce",
  meat: "Meat & fish",
  fish: "Meat & fish",
  egg: "Dairy & eggs",
  dairy: "Dairy & eggs",
  grain: "Pantry",
  legume: "Pantry",
  nut_seed: "Pantry",
  fat_oil: "Pantry",
  pantry: "Pantry",
};

export interface ShoppingSection {
  name: string;
  items: ShoppingItem[];
}

/** Everything tomorrow's plan needs that is not in the pantry. */
export function missingForPlan(plan: DayPlan | null, pantryFoodIds: string[]): ShoppingItem[] {
  if (!plan) return [];
  const foods = foodIndex();
  const byFood = new Map<string, ShoppingItem>();
  for (const slot of SLOT_ORDER) {
    const pick = plan.meals[slot];
    if (!pick) continue;
    const recipe = RECIPES.find((r) => r.id === pick.recipeId);
    if (!recipe) continue;
    for (const ing of recipe.ingredients) {
      if (pantryFoodIds.includes(ing.foodId) || NOT_SHOPPED.has(ing.foodId)) continue;
      const food = foods.get(ing.foodId);
      const existing = byFood.get(ing.foodId);
      if (existing) {
        if (!existing.slots.includes(slot)) existing.slots.push(slot);
      } else {
        byFood.set(ing.foodId, {
          foodId: ing.foodId,
          name: food?.name ?? ing.foodId,
          category: food?.category ?? "pantry",
          slots: [slot],
        });
      }
    }
  }
  return [...byFood.values()];
}

/** Produce first, then meat & fish, dairy & eggs, pantry — the order you walk a supermarket. */
export function sectionShopping(items: ShoppingItem[]): ShoppingSection[] {
  const order = ["Produce", "Meat & fish", "Dairy & eggs", "Pantry"];
  const groups = new Map<string, ShoppingItem[]>();
  for (const it of items) {
    const name = STORE_SECTION[it.category];
    const list = groups.get(name) ?? [];
    list.push(it);
    groups.set(name, list);
  }
  return order.filter((n) => groups.has(n)).map((n) => ({ name: n, items: groups.get(n)! }));
}

export interface PrepHint {
  slot: MealSlot;
  recipeId: string;
  recipeName: string;
  text: string;
}

/** Deterministic "do tonight" hints from recipe facts: long cooks, batch-cook, freezer staples. */
export function prepHints(plan: DayPlan | null): PrepHint[] {
  if (!plan) return [];
  const out: PrepHint[] = [];
  for (const slot of SLOT_ORDER) {
    const pick = plan.meals[slot];
    if (!pick) continue;
    const r = RECIPES.find((x) => x.id === pick.recipeId);
    if (!r) continue;
    const total = r.prepMin + r.cookMin;
    if (r.cookMin >= 30) {
      out.push({ slot, recipeId: r.id, recipeName: r.name, text: `Cook the ${r.name.toLowerCase()} tonight (${r.cookMin} min in the pan/oven) and reheat tomorrow.` });
    } else if (r.tags.includes("batch-cook") && r.servingsPerBatch && r.servingsPerBatch > 1) {
      out.push({ slot, recipeId: r.id, recipeName: r.name, text: `${r.name} batch-cooks well: make a double batch tonight and freeze the rest.` });
    } else if (r.tags.includes("freezer-friendly") && timeStated(r) && total <= 15) {
      out.push({ slot, recipeId: r.id, recipeName: r.name, text: `Check the freezer for ${r.name.toLowerCase()}: it is a 10-minute reheat.` });
    }
  }
  return out;
}

/** Plain-text list for the clipboard or a message to a partner. */
export function shoppingText(items: ShoppingItem[], babyName: string, dateLabel: string): string {
  if (items.length === 0) return `${babyName}'s meals for ${dateLabel}: you have everything.`;
  const lines = sectionShopping(items).map((s) => s.name + ":\n" + s.items.map((i) => "  - " + i.name).join("\n"));
  return `${babyName}'s shopping for ${dateLabel}\n` + lines.join("\n");
}

/** ISO date of the day after `iso`. */
export function nextDay(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + 1);
  const p = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}
