import type { FoodCategory } from "@/lib/domain/types";
import { FOODS } from "@/data/foods";
import { ArtSvg, Dots, P } from "./primitives";
import { Bowl } from "./shapes";
import { FOOD_GALLERY } from "./gallery";

/**
 * FoodArt — bespoke kawaii art for a food id (brief §7.3).
 * Unknown ids fall back to a category-tinted bowl so nothing ever renders empty.
 */

const CATEGORY_BY_ID = new Map(FOODS.map((f) => [f.id, f.category] as const));

/** Bowl tint per food category for the fallback. */
export const CATEGORY_TINT: Record<FoodCategory, string> = {
  grain: P.butter,
  vegetable: P.mint,
  fruit: P.peach,
  meat: P.berrySoft,
  fish: P.sky,
  dairy: P.mintSoft,
  legume: P.lilac,
  egg: P.butter,
  nut_seed: P.lilacSoft,
  fat_oil: P.skySoft,
  herb_spice: P.mint,
  pantry: P.creamDeep,
};

function FallbackBowl({ category }: { category: FoodCategory }) {
  const tint = CATEGORY_TINT[category];
  return (
    <Bowl fill={tint} food={P.paper} spoon>
      <Dots pts={[[40, 44], [50, 41], [58, 46], [46, 49]]} r={1.8} fill={tint} opacity={1} />
    </Bowl>
  );
}

export interface FoodArtGlyphProps {
  id: string;
  /** Overrides the inherited outline weight (used when the glyph is nested in MealArt). */
  strokeWidth?: number;
}

/** The raw <g> for a food — composable inside other SVGs. */
export function FoodArtGlyph({ id, strokeWidth }: FoodArtGlyphProps) {
  const art = FOOD_GALLERY[id];
  return <g {...(strokeWidth ? { strokeWidth } : {})}>{art ? art() : <FallbackBowl category={CATEGORY_BY_ID.get(id) ?? "pantry"} />}</g>;
}

/** True when `id` has bespoke art (the fallback bowl is not counted). */
export function hasFoodArt(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(FOOD_GALLERY, id);
}

export interface FoodArtProps {
  id: string;
  size?: number;
  className?: string;
  /** Accessible name; omit for decorative use. */
  title?: string;
}

export function FoodArt({ id, size = 48, className = "", title }: FoodArtProps) {
  return (
    <ArtSvg size={size} className={className} title={title}>
      <FoodArtGlyph id={id} />
    </ArtSvg>
  );
}
