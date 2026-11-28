import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { FoodArtGlyph } from "./food-art";

/**
 * MealArt — a proper bowl seen at a slight angle: back rim, the recipe's key
 * ingredient arts (protein takes the centre, two sides peek out), then the
 * front half of the bowl drawn over them so the food sits inside. Steam
 * curls above. Unknown recipe ids render an empty-but-cute bowl.
 */

export interface MealArtProps {
  recipeId: string;
  size?: number;
  className?: string;
  title?: string;
  /**
   * v4: the food seen from above, without the bowl or steam, so it sits in a
   * <Plate> well. The hero ingredient takes the centre and the two sides
   * tuck in at the lower left/right, like a served toddler plate.
   */
  onPlate?: boolean;
}

const RIM = "#FFB199";
const INNER = "#FFE4D6";

export function MealArt({ recipeId, size = 96, className = "", title, onPlate = false }: MealArtProps) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  const foods = foodIndex();
  const keyIds = (recipe?.ingredients ?? [])
    .map((i) => i.foodId)
    .filter((id, i, arr) => arr.indexOf(id) === i)
    .sort((a, b) => {
      const rank = (id: string) => {
        const c = foods.get(id)?.category;
        return c === "meat" || c === "fish" || c === "egg" || c === "legume" ? 0 : c === "vegetable" || c === "fruit" ? 1 : 2;
      };
      return rank(a) - rank(b);
    })
    .slice(0, 3);
  const [centre, left, right] = keyIds;

  if (onPlate) {
    const solo = keyIds.length === 1;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 96 96"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        focusable="false"
        {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
      >
        {title ? <title>{title}</title> : null}
        {keyIds.length === 0 ? (
          <>
            <circle cx={40} cy={46} r={7} fill="#E8743F" />
            <circle cx={56} cy={52} r={5.5} fill="#F2B43C" />
            <circle cx={50} cy={36} r={4.5} fill="#5FA87A" />
          </>
        ) : solo ? (
          <g transform="translate(6 6) scale(0.875)"><FoodArtGlyph id={centre} /></g>
        ) : (
          <>
            {left ? <g transform="translate(-2 44) scale(0.5)"><FoodArtGlyph id={left} /></g> : null}
            {right ? <g transform="translate(50 46) scale(0.5)"><FoodArtGlyph id={right} /></g> : null}
            <g transform="translate(16 -2) scale(0.68)"><FoodArtGlyph id={centre} /></g>
          </>
        )}
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      focusable="false"
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
    >
      {title ? <title>{title}</title> : null}
      {/* steam */}
      <path d="M 40 8 c -4 4 4 7 0 11 c -2 2 0 4 1 6" fill="none" stroke="#C9B6A8" strokeWidth={3} opacity={0.9} />
      <path d="M 56 5 c -4 4 4 7 0 11 c -2 2 0 4 1 6" fill="none" stroke="#C9B6A8" strokeWidth={3} opacity={0.9} />

      {/* bowl: back half + inside */}
      <ellipse cx={48} cy={58} rx={42} ry={25} fill="#FFFFFF" stroke={RIM} strokeWidth={3.4} />
      <ellipse cx={48} cy={57} rx={34} ry={18} fill={INNER} />
      <path d="M 16 66 A 34 18 0 0 0 80 66" fill="none" stroke="#FFC2A8" strokeWidth={3} opacity={0.7} />

      {/* food sits inside: sides first, hero last */}
      {keyIds.length === 0 ? (
        <>
          <circle cx={40} cy={52} r={3.5} fill="#FF7A45" />
          <circle cx={52} cy={56} r={2.8} fill="#FFC93C" />
          <circle cx={58} cy={50} r={2.4} fill="#4ED29A" />
        </>
      ) : (
        <>
          {left ? <g transform="translate(1 15) scale(0.44)"><FoodArtGlyph id={left} /></g> : null}
          {right ? <g transform="translate(53 17) scale(0.44)"><FoodArtGlyph id={right} /></g> : null}
          {centre ? <g transform="translate(11 4) scale(0.78)"><FoodArtGlyph id={centre} /></g> : null}
        </>
      )}

      {/* bowl front half covers the lower food */}
      <path d="M 6 58 A 42 25 0 0 0 90 58 Z" fill="#FFFFFF" />
      <path d="M 6 58 L 90 58" stroke={INNER} strokeWidth={3} />
      <path d="M 6 58 A 42 25 0 0 0 90 58" fill="none" stroke={RIM} strokeWidth={3.4} />
      <path d="M 14 70 A 34 12 0 0 0 82 70" fill="none" stroke={INNER} strokeWidth={3} opacity={0.8} />
    </svg>
  );
}
