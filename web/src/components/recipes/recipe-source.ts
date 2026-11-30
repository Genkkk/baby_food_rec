import type { Recipe } from "@/lib/domain/types";

/**
 * Read a recipe's provenance and timing (pure). Every recipe now comes from
 * a published source (`source`), may also appear elsewhere (`alsoIn`), and
 * may not state a time (`timeNotStated`, with prep/cook = 0). Read through
 * these helpers so the screens never show "0 min" and never guess a source.
 */

export interface RecipeSourceInfo {
  publisher: string;
  title?: string;
  url: string;
  accessed?: string;
  page?: string | null;
}

export interface AlsoInInfo {
  publisher: string;
  title?: string;
  url: string;
  stage?: string;
}

interface Provenance {
  source?: RecipeSourceInfo;
  alsoIn?: AlsoInInfo[];
  timeNotStated?: boolean;
  /** Legacy free-text note (older data). */
  sourceNote?: string;
}

const prov = (r: Recipe): Provenance => r as unknown as Provenance;

export function recipeSource(r: Recipe): RecipeSourceInfo | null {
  const s = prov(r).source;
  return s && s.publisher && s.url ? s : null;
}

export function recipeAlsoIn(r: Recipe): AlsoInInfo[] {
  return (prov(r).alsoIn ?? []).filter((a) => a && a.publisher && a.url);
}

/** Legacy guidance note, if the data still carries one. */
export function legacySourceNote(r: Recipe): string | null {
  return prov(r).sourceNote ?? null;
}

/** False when the source gives no time: show "Time not stated", never "0 min". */
export function timeStated(r: Recipe): boolean {
  return !prov(r).timeNotStated && r.prepMin + r.cookMin > 0;
}

/** "45 min" or "Time not stated". */
export function timeLabel(r: Recipe): string {
  return timeStated(r) ? r.prepMin + r.cookMin + " min" : "Time not stated";
}

const STORAGE_TIP = /fridge|refrigerat|freez|store|storing|shelf|reheat|keeps? |leftover|hours?\b|days?\b/i;

/** Storage and reheating tips are food safety: they render as a warn Callout, apart from serving tips. */
export function isStorageTip(tip: string): boolean {
  return STORAGE_TIP.test(tip);
}

/** The source's own ingredient line ("cherry tomatoes, quartered"), capitalized; falls back to the food name. */
export function ingredientLine(ing: { foodId: string; item?: string }, foodName: string | undefined): string {
  const raw = (ing.item ?? "").replace(/\s+/g, " ").trim();
  if (!raw) return foodName ?? ing.foodId;
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}
