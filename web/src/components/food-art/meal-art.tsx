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
/** Ingredients that are never the picture of a dish. */
const SKIP_IDS = new Set(["water", "salt", "black-pepper", "sugar", "vegetable-oil", "olive-oil", "breast-milk-formula"]);

/** Words in food names that never define a dish on their own. */
const FILLER = new Set([
  "whole", "plain", "canned", "cooked", "ground", "dried", "fresh", "frozen", "mixed", "low", "sodium", "small", "firm", "smooth",
  "unsalted", "infant", "iron", "fortified", "old", "fashioned", "shop", "bought", "lean", "light", "milk", "and", "or", "with",
]);
/** Title words that name an ingredient indirectly. */
const SYNONYMS: Record<string, string[]> = {
  toast: ["bread", "bread-whole-wheat"],
  sandwich: ["bread", "bread-whole-wheat"],
  cheesy: ["cheese-cheddar", "mozzarella", "parmesan"],
  porridge: ["oatmeal-infant", "rolled-oats", "instant-oats"],
  oaty: ["rolled-oats", "oatmeal-infant", "instant-oats"],
  fishcakes: ["salmon", "cod", "white-fish", "haddock"],
  dal: ["lentils", "split-peas"],
  dhal: ["lentils", "split-peas"],
  omelette: ["egg"],
  scrambled: ["egg"],
  pancakes: ["egg"],
  yoghurt: ["yogurt-whole", "greek-yogurt", "soy-yogurt"],
  hummus: ["chickpeas"],
  fish: ["salmon", "cod", "white-fish", "haddock", "trout", "plaice-flounder", "sardines", "light-tuna-canned"],
  meat: ["cooked-meat", "beef", "lamb", "pork"],
  toasty: ["bread", "bread-whole-wheat"],
  risotto: ["white-rice", "brown-rice"],
  pilaf: ["white-rice", "brown-rice"],
  biryani: ["white-rice", "brown-rice"],
  beetroot: ["beet"],
};
/**
 * Never the hero when anything else can be: Fluent's only pumpkin is a
 * carved jack-o-lantern, and a glass of milk does not picture a porridge.
 */
const NOT_A_HERO_CODES = new Set(["1f383"]);
const NOT_A_HERO_IDS = new Set(["milk-cows", "soy-milk"]);

const words = (text: string, keepParens = false) =>
  (keepParens ? text : text.replace(/\([^)]*\)/g, " ")).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z]+/).filter(Boolean);

function namesFood(token: string, word: string): boolean {
  if (word.length < 4) return token === word || (token.startsWith(word) && token.length <= word.length + 2);
  const n = Math.min(5, word.length);
  return token.length >= 4 && token.slice(0, n) === word.slice(0, n);
}

/**
 * How strongly the recipe title names this ingredient: the position of the
 * first title word naming it (earlier = more dish-defining), ADJECTIVE when
 * only an adjective names it ("cheesy", "creamy", "eggy"), or -1 when the
 * title does not name it at all.
 */
const ADJECTIVE = 50;

function titleScore(tokens: string[], foodId: string, foodName: string): number {
  const own = [...new Set([...words(foodName), ...foodId.split("-")])].filter((w) => w.length >= 3 && !FILLER.has(w));
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const synonym = SYNONYMS[t]?.includes(foodId) ?? false;
    const direct = own.find((w) => namesFood(t, w));
    if (!synonym && !direct) continue;
    const adjective = t.endsWith("y") && t.length > 3 && !(direct && t === direct);
    return adjective ? ADJECTIVE : i;
  }
  return -1;
}

/**
 * The up-to-three ingredient ids that best picture a recipe, hero first.
 * Ingredients named in the recipe title define the dish, in title order
 * ("Beef curry with rice" shows beef and rice; "Cheesy beans on toast"
 * shows beans, then cheese and bread, because "cheesy" is only an adjective). The rest fill by
 * category, with container stand-ins (jar, can, bowl) last.
 */
export function mealArtIds(recipeId: string): string[] {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  const foods = foodIndex();
  const tokens = words(recipe?.name ?? "", true);
  const unique = (recipe?.ingredients ?? []).map((i) => i.foodId).filter((id, i, arr) => arr.indexOf(id) === i);
  const ranked = unique
    .filter((id) => !SKIP.includes(foods.get(id)?.category ?? "pantry") && !SKIP_IDS.has(id))
    .map((id, order) => {
      const code = foodImageCode(id);
      const title = titleScore(tokens, id, foods.get(id)?.name ?? id);
      const generic = GENERIC_CODES.has(code) ? 1 : 0;
      const rank = RANK[foods.get(id)?.category ?? "pantry"] ?? 4;
      // Named in the title: title order decides. Otherwise: real food before containers, then category.
      // Named in the title (title order) < named by an adjective < unnamed (real food before containers, then category).
      const score = title >= 0 ? title : 100 + generic * 10 + rank;
      return { id, code, score, order, named: title >= 0 && title !== ADJECTIVE, adjective: title === ADJECTIVE };
    })
    .sort((a, b) => a.score - b.score || a.order - b.order);
  const seen = new Set<string>();
  const out: (typeof ranked)[number][] = [];
  for (const r of ranked) {
    if (seen.has(r.code)) continue;
    seen.add(r.code);
    out.push(r);
    if (out.length === 3) break;
  }
  // Hero: an ingredient the title names outright; else any non-adjective one; never a jack-o-lantern or a glass of milk if avoidable.
  const heroable = (o: (typeof out)[number]) => !NOT_A_HERO_CODES.has(o.code) && !NOT_A_HERO_IDS.has(o.id);
  let heroIndex = out.findIndex((o) => heroable(o) && o.named);
  if (heroIndex < 0) heroIndex = out.findIndex((o) => heroable(o) && !o.adjective);
  if (heroIndex < 0) heroIndex = out.findIndex(heroable);
  if (heroIndex > 0) out.unshift(...out.splice(heroIndex, 1));
  return out.map((r) => r.id);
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
