import type { FoodCategory } from "@/lib/domain/types";
import { FOODS } from "@/data/foods";
import { ArtSvg, C, Tone } from "./primitives";
import { Bowl } from "./shapes";
import { FOOD_GALLERY } from "./gallery";

/**
 * FoodArt — bespoke kawaii art for a food id (brief §7.3).
 * Saturated fills outlined in their own deeper shade, a crescent shade and
 * one white highlight; every glyph fills ~78–84 of its 96 box.
 * Unknown ids fall back to a category-tinted bowl so nothing renders empty.
 */

const CATEGORY_BY_ID = new Map(FOODS.map((f) => [f.id, f.category] as const));

/** Bowl tone per food category for the fallback. */
export const CATEGORY_TINT: Record<FoodCategory, Tone> = {
  grain: C.butter,
  vegetable: C.mint,
  fruit: C.peach,
  meat: C.berry,
  fish: C.sky,
  dairy: C.sky,
  legume: C.lilac,
  egg: C.butter,
  nut_seed: C.pink,
  fat_oil: C.lime,
  herb_spice: C.green,
  pantry: C.cream,
};

function FallbackBowl({ category }: { category: FoodCategory }) {
  const tone = CATEGORY_TINT[category];
  return (
    <Bowl tone={tone} food={C.white} spoon>
      <path d="M 32 44 Q 48 37 64 44" fill="none" stroke={tone.deep} strokeWidth={3.5} opacity={0.55} strokeLinecap="round" />
    </Bowl>
  );
}

/** Outline weight of a gallery glyph at its native 96 box. */
export const GLYPH_STROKE = 3;

export interface FoodArtGlyphProps {
  id: string;
  /** Overrides the glyph's outline weight (used when nested in MealArt). */
  strokeWidth?: number;
}

/** The raw <g> for a food — composable inside other SVGs. */
export function FoodArtGlyph({ id, strokeWidth = GLYPH_STROKE }: FoodArtGlyphProps) {
  const Art = FOOD_GALLERY[id];
  const category = CATEGORY_BY_ID.get(id) ?? "pantry";
  return (
    <g strokeWidth={strokeWidth}>{Art ? <Art /> : <FallbackBowl category={category} />}</g>
  );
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
    <ArtSvg size={size} className={className} title={title} strokeWidth={GLYPH_STROKE}>
      <FoodArtGlyph id={id} />
    </ArtSvg>
  );
}
