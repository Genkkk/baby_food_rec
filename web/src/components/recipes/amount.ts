import type { RecipeIngredient } from "@/lib/domain/types";

/**
 * One ingredient amount in ONE unit system. The data's US strings often
 * already carry the metric weight ("1 medium (about 8 oz / 230 g)"), so
 * pairing both systems (lib/format amountFor) reads twice. Screens with a
 * units toggle show just the chosen one, falling back to the other if empty.
 */
export function amountIn(ing: RecipeIngredient, units: "us" | "metric"): string {
  const primary = units === "us" ? ing.amountUs : ing.amountMetric;
  const fallback = units === "us" ? ing.amountMetric : ing.amountUs;
  return (primary || fallback || "").trim();
}
