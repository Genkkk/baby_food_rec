import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { ArtSvg, Highlight, P } from "./primitives";
import { FoodArtGlyph } from "./food-art";

/**
 * MealArt — a peach-rimmed plate holding up to three of the recipe's key
 * ingredient arts (protein takes the centre), plus a steam curl. Unknown
 * recipe ids render an empty-but-cute plate.
 */

export interface MealArtProps {
  recipeId: string;
  size?: number;
  className?: string;
  title?: string;
}

export function MealArt({ recipeId, size = 96, className = "", title }: MealArtProps) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  const foods = foodIndex();
  const keyIds = (recipe?.ingredients ?? [])
    .map((i) => i.foodId)
    .filter((id, i, arr) => arr.indexOf(id) === i)
    .sort((a, b) => {
      const rank = (id: string) => {
        const c = foods.get(id)?.category;
        return c === "meat" || c === "fish" || c === "egg" || c === "legume" ? 0 : c === "grain" ? 1 : 2;
      };
      return rank(a) - rank(b);
    })
    .slice(0, 3);

  const [centre, left, right] = keyIds;

  return (
    <ArtSvg size={size} className={className} title={title}>
      <ellipse cx={48} cy={58} rx={40} ry={26} fill={P.paper} />
      <ellipse cx={48} cy={55} rx={32} ry={19} fill={P.peachSoft} />
      <ellipse cx={48} cy={58} rx={40} ry={26} fill="none" stroke={P.peach} strokeWidth={3.2} />
      <Highlight cx={26} cy={44} rx={7} ry={3} rot={-30} />
      <path d="M 46 16 c -4 4 4 8 0 12 c -2 3 0 6 2 8" fill="none" strokeWidth={2.2} opacity={0.55} />

      {keyIds.length === 0 ? (
        <>
          <circle cx={42} cy={54} r={3} fill={P.peach} stroke="none" opacity={0.7} />
          <circle cx={52} cy={58} r={2.4} fill={P.butter} stroke="none" opacity={0.7} />
        </>
      ) : (
        <>
          {left ? <g transform="translate(20 34) scale(0.42)"><FoodArtGlyph id={left} strokeWidth={3.4} /></g> : null}
          {right ? <g transform="translate(58 36) scale(0.42)"><FoodArtGlyph id={right} strokeWidth={3.4} /></g> : null}
          {centre ? <g transform="translate(16 22) scale(0.66)"><FoodArtGlyph id={centre} strokeWidth={3} /></g> : null}
        </>
      )}
    </ArtSvg>
  );
}
