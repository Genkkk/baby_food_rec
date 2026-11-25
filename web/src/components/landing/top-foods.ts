import { FOODS } from "@/data/foods";
import type { Food } from "@/lib/domain/types";

/**
 * The foods parents search for most (TT-18/TT-19): the landing surfaces
 * these as "food guides" links into the programmatic /foods/<id> pages.
 * Order matters — most-asked first.
 */
export const TOP_FOOD_IDS: readonly string[] = [
  "strawberry",
  "honey",
  "egg",
  "peanut-butter",
  "salmon",
  "avocado",
  "banana",
  "sweet-potato",
  "yogurt-whole",
  "grape",
  "blueberry",
  "watermelon",
] as const;

/** The top foods as Food rows (data order irrelevant; list order kept). */
export function topFoods(): Food[] {
  const byId = new Map(FOODS.map((f) => [f.id, f]));
  return TOP_FOOD_IDS.flatMap((id) => {
    const f = byId.get(id);
    return f ? [f] : [];
  });
}
