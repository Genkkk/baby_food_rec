/**
 * Shopping list model (pure). Shared by Week and Today's tomorrow card.
 *
 * Short by default: only what she has to buy (not in the pantry, never
 * water/milk), one row per food with one total, grouped by aisle in the order
 * you walk a supermarket. Combined spice entries ("Mild paprika / cumin") are
 * two jars, so two rows; alternatives ("Peach / nectarine") read "or".
 */

import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { NOT_SHOPPED, STORE_SECTION } from "@/lib/domain/tomorrow";
import { SLOT_ORDER, type DayPlan, type FoodCategory } from "@/lib/domain/types";
import { sumAmounts } from "@/lib/domain/week";

export const AISLE_ORDER = ["Produce", "Meat & fish", "Dairy & eggs", "Pantry"] as const;

export interface ShopRow {
  /** Stable key for check state: the food id, or "<foodId>#2" for a split second jar. */
  key: string;
  foodId: string;
  name: string;
  aisle: string;
  /** One total for the whole list, e.g. "1 1/2 cup"; null when units can't be combined sensibly. */
  amount: string | null;
  /** How many recipes on the list use it. */
  uses: number;
}

export interface ShopGroup {
  aisle: string;
  rows: ShopRow[];
}

function shortName(name: string): string {
  return name.split(/[,(]/)[0].trim();
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Display names for one food: split spice combos, "or" for alternatives. */
export function displayNames(name: string, category: FoodCategory): string[] {
  const n = shortName(name);
  if (!n.includes(" / ")) return [n];
  const parts = n.split(" / ").map((p) => capitalize(p.trim()));
  if (category === "herb_spice") return parts;
  return [parts[0] + " or " + parts.slice(1).join(" or ").toLowerCase()];
}

/** Sum a food's amounts across recipes; give up (null) rather than show a long "a + b + c". */
function total(amounts: string[]): string | null {
  const clean = amounts.map((a) => a.trim()).filter(Boolean);
  if (clean.length === 0) return null;
  if (clean.length === 1) return clean[0];
  const s = sumAmounts(clean);
  return s.split(" + ").length > 2 ? null : s;
}

/**
 * Rows for a set of day plans (one per date; later duplicates ignored).
 * `units` picks the amount column ("us" → amountUs).
 */
export function buildShoppingRows(plans: (DayPlan | null | undefined)[], pantryFoodIds: string[], units: "us" | "metric" = "us"): ShopRow[] {
  const foods = foodIndex();
  const pantry = new Set(pantryFoodIds);
  const seenDates = new Set<string>();
  const byFood = new Map<string, { amounts: string[]; uses: number }>();
  const order: string[] = [];
  for (const plan of plans) {
    if (!plan?.date || seenDates.has(plan.date)) continue;
    seenDates.add(plan.date);
    for (const slot of SLOT_ORDER) {
      const pick = plan.meals[slot];
      const recipe = pick ? RECIPES.find((r) => r.id === pick.recipeId) : null;
      if (!recipe) continue;
      for (const ing of recipe.ingredients) {
        if (pantry.has(ing.foodId) || NOT_SHOPPED.has(ing.foodId)) continue;
        let acc = byFood.get(ing.foodId);
        if (!acc) {
          acc = { amounts: [], uses: 0 };
          byFood.set(ing.foodId, acc);
          order.push(ing.foodId);
        }
        acc.amounts.push(units === "us" ? ing.amountUs : ing.amountMetric);
        acc.uses += 1;
      }
    }
  }
  const rows: ShopRow[] = [];
  for (const foodId of order) {
    const acc = byFood.get(foodId)!;
    const food = foods.get(foodId);
    const category: FoodCategory = food?.category ?? "pantry";
    const names = displayNames(food?.name ?? foodId, category);
    const amount = names.length > 1 ? null : total(acc.amounts);
    names.forEach((name, i) =>
      rows.push({ key: i === 0 ? foodId : foodId + "#" + (i + 1), foodId, name, aisle: STORE_SECTION[category], amount, uses: acc.uses }),
    );
  }
  return rows;
}

/** Aisle groups for the rows still to buy, plus the checked ones ("In the cart") last. */
export function groupRows(rows: ShopRow[], checked: string[]): { groups: ShopGroup[]; inCart: ShopRow[] } {
  const done = new Set(checked);
  const groups = AISLE_ORDER.map((aisle) => ({
    aisle: aisle as string,
    rows: rows.filter((r) => r.aisle === aisle && !done.has(r.key)).sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name)),
  })).filter((g) => g.rows.length > 0);
  const inCart = rows.filter((r) => done.has(r.key));
  return { groups, inCart };
}

/** Plain text for a message or notes app: what is still to buy, by aisle. */
export function shoppingListText(rows: ShopRow[], checked: string[], heading: string): string {
  const { groups } = groupRows(rows, checked);
  if (groups.length === 0) return heading + ": you're all set.";
  return (
    heading +
    "\n" +
    groups.map((g) => g.aisle + ":\n" + g.rows.map((r) => "  - " + r.name + (r.amount ? " (" + r.amount + ")" : "")).join("\n")).join("\n")
  );
}
