import type { Recipe } from "./types";

/**
 * Recipe times come from the source. When the source states none, the
 * recipe has prepMin = cookMin = 0 and `timeNotStated: true`: show "Time not
 * stated", never "0 min".
 */
export function timeStated(r: Pick<Recipe, "timeNotStated">): boolean {
  return r.timeNotStated !== true;
}

/** Total stated minutes, or null when the source gives no time. */
export function statedMinutes(r: Pick<Recipe, "prepMin" | "cookMin" | "timeNotStated">): number | null {
  return timeStated(r) ? r.prepMin + r.cookMin : null;
}
