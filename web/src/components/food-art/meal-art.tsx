import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import type { FoodCategory } from "@/lib/domain/types";
import { FoodArt } from "./food-art";
import { ASSET, GENERIC_CODES, foodImageCode } from "./food-images";

/**
 * MealArt: a recipe pictured by its key ingredients (Fluent Emoji 3D
 * images). The hero ingredient (protein first, then produce) sits large in
 * the centre; up to two sides tuck in behind it at the lower left and
 * right, like a served toddler plate. Seasonings, oils and container-only
 * stand-ins (jar, can, pot) are skipped when there is something better to
 * show, and two ingredients that share one picture are shown once.
 */

export interface MealArtProps {
  recipeId: string;
  size?: number;
  className?: string;
  title?: string;
  /** Kept for API compatibility: the composition is always "seen on a plate". */
  onPlate?: boolean;
}

const RANK: Partial<Record<FoodCategory, number>> = {
  meat: 0,
  fish: 0,
  egg: 0,
  legume: 0,
  vegetable: 1,
  fruit: 1,
  dairy: 2,
  grain: 2,
  nut_seed: 3,
  fat_oil: 4,
  pantry: 4,
};
const SKIP: FoodCategory[] = ["herb_spice"];

/** The up-to-three ingredient ids that best picture a recipe, hero first. */
export function mealArtIds(recipeId: string): string[] {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  const foods = foodIndex();
  const unique = (recipe?.ingredients ?? []).map((i) => i.foodId).filter((id, i, arr) => arr.indexOf(id) === i);
  const ranked = unique
    .filter((id) => !SKIP.includes(foods.get(id)?.category ?? "pantry"))
    .map((id, order) => {
      const code = foodImageCode(id);
      const generic = GENERIC_CODES.has(code) ? 1 : 0;
      return { id, code, score: generic * 10 + (RANK[foods.get(id)?.category ?? "pantry"] ?? 4), order };
    })
    .sort((a, b) => a.score - b.score || a.order - b.order);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of ranked) {
    if (seen.has(r.code)) continue;
    seen.add(r.code);
    out.push(r.id);
    if (out.length === 3) break;
  }
  return out;
}

export function MealArt({ recipeId, size = 96, className = "", title }: MealArtProps) {
  const ids = mealArtIds(recipeId);
  const [hero, left, right] = ids;
  const a11y = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };
  const px = (f: number) => Math.round(size * f);

  return (
    <span className={"relative inline-block shrink-0 " + className} style={{ width: size, height: size }} {...a11y}>
      {ids.length === 0 ? (
        <Placed id={ASSET.bowl} code size={px(0.82)} left={px(0.09)} top={px(0.09)} />
      ) : ids.length === 1 ? (
        <Placed id={hero} size={px(0.86)} left={px(0.07)} top={px(0.07)} />
      ) : (
        <>
          {left ? <Placed id={left} size={px(0.5)} left={px(0.0)} top={px(0.46)} /> : null}
          {right ? <Placed id={right} size={px(0.5)} left={px(0.5)} top={px(0.46)} /> : null}
          <Placed id={hero} size={px(0.68)} left={px(right ? 0.16 : 0.26)} top={px(0.02)} shadow />
        </>
      )}
    </span>
  );
}

/** One absolutely placed image. `code` = the id is already a codepoint (generic fallback). */
function Placed({ id, code = false, size, left, top, shadow = false }: { id: string; code?: boolean; size: number; left: number; top: number; shadow?: boolean }) {
  return (
    <span className="absolute" style={{ left, top, width: size, height: size }}>
      {code ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/food/${id}.webp`} width={size} height={size} alt="" aria-hidden loading="lazy" decoding="async" draggable={false} className="h-full w-full object-contain" />
      ) : (
        <FoodArt
          id={id}
          size={size}
          className={shadow ? "drop-shadow-[0_3px_4px_rgba(18,22,20,0.18)]" : ""}
        />
      )}
    </span>
  );
}
