/**
 * Build src/data/recipes.ts from the sourced recipe research
 * (docs/research/recipes/{uk-nhs,uk-first-steps,us}.json).
 *
 *   node scripts/build-recipes.mts          (from web/)
 *
 * Owner rule: every recipe comes from a professional, citable source. This
 * script only MAPS what the research recorded: names, amounts, paraphrased
 * steps and tips, ages, meal types, texture and the citation. Nothing is
 * invented: nutrition is copied only when the source states it, times only
 * when stated, and tags are derived mechanically (see deriveTags).
 *
 * Ingredient text -> food id mapping is the INGREDIENT_RULES table below;
 * an unmapped ingredient fails the build.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FOODS } from "../src/data/foods.ts";

const here = dirname(fileURLToPath(import.meta.url));
const RESEARCH = join(here, "../../docs/research/recipes");
const OUT = join(here, "../src/data/recipes.ts");
const FILES = ["uk-nhs.json", "uk-first-steps.json", "us.json"];

interface Src {
  publisher: string;
  title: string;
  url: string;
  accessed: string;
  page?: string | number | null;
}
interface ResearchRecipe {
  name: string;
  source: Src;
  alsoIn: { publisher: string; title?: string; url: string; page?: string | null; stage?: string; sourceStageLabel?: string }[];
  ageFromMonths: number;
  ageToMonths: number;
  sourceStageLabel: string;
  mealType: string[];
  texture: string;
  servings: string;
  prepMin: number | null;
  cookMin: number | null;
  ingredients: { item: string; amountSourceText: string; amountUs: string; amountMetric: string }[];
  steps: string[];
  sourceTips: string[];
  allergens: string[];
  nutrition: Record<string, unknown> | null;
  notes: string;
}

// ---------------------------------------------------------------------------
// Editorial decisions (each one documented; see the report to the lead).

/** Recipes left out of the app, with the reason. */
const EXCLUDE: Record<string, string> = {
  "Omelette popovers":
    "Whole peas baked into an egg cup that the source also serves sliced as a finger food: fails the choking rule for peas.",
  "Your choice combo dish":
    "Generic 'pick a starch and a meat' template; the source states no age (7 months was a reading of 'after individual foods several times').",
  "Pea and ham bake":
    "Ham is a salty processed meat: blocked by the added-salt redline before 12 months, and the source's first stage is 7 months.",
  "Shredded wheat with soya milk and raisins":
    "Whole raisins for 10 to 12 months fail the choking rule for dried fruit (the source adds them whole).",
  "Peanut butter and banana sandwiches":
    "Served with raw carrot sticks for 10 to 12 months, a choking hazard under the safety rules.",
};

/**
 * Times the research marked as ESTIMATES (not stated by the source) are
 * treated as not stated.
 */
const ESTIMATED_TIMES = new Set(["Cinnamon quinoa and fruit purée", "Simple puréed meat or poultry"]);

/**
 * Recipes whose source method itself makes a choking-rule food safe (cooked
 * soft, cut to the safe shape). Each entry names the source instruction.
 */
const SHAPE_SAFE: Record<string, string> = {
  "Steamed apple and pear": "apple and pear steamed until softened",
  "Falafel": "chickpeas and tahini blended smooth before shaping",
  "Sweet potato patties": "chickpeas mashed smooth with the sweet potato",
  "Egg and mushroom cups": "cherry tomatoes quartered, cooked soft and mashed",
  "Scrambly eggs on muffins": "cherry tomatoes quartered and cooked soft",
  "Apricot egg custard": "soft dried apricots finely chopped and baked into the custard",
  "Yoghurt with dates": "dates finely chopped",
  "Baked apple with Greek yoghurt": "apple baked soft, then finely chopped or mashed",
  "Butternut squash and coconut stew": "vegetables cooked soft, then mashed or chopped",
  "Chicken and mushroom pie": "peas cooked, then the dish is chopped or mashed",
  "Jacket potato with beef stir-fry": "vegetables cooked soft, then chopped and mashed with the potato",
  "Lentil and carrot soup": "carrot simmered soft, then mashed or blended",
  "Mediterranean pie": "chickpeas simmered soft and mashed in; sunflower seeds crushed",
  "Pork goulash": "beans simmered, then the dish is chopped or mashed",
  "Potato, pea and cauliflower mash": "peas mashed in with the potato",
  "Turkey and vegetable pilaf": "sweetcorn cooked soft, then the dish is chopped or mashed",
};

/** Extra "also published in" links recorded in the provenance notes. */
const EXTRA_ALSO_IN: Record<string, { publisher: string; title?: string; url: string; stage?: string }[]> = {
  "Broccoli purée": [
    {
      publisher: "NHS Best Start in Life",
      title: "Broccoli",
      url: "https://www.nhs.uk/best-start-in-life/baby/recipes-and-meal-ideas/broccoli/",
      stage: "6 months or older",
    },
  ],
};

// ---------------------------------------------------------------------------
// Ingredient text -> food ids (first match wins; more specific rules first).
// A rule may map to several ids when one source item holds two allergens.

const INGREDIENT_RULES: [RegExp, string[]][] = [
  // specific multi-food lines first
  [/cooked lean meat/, ["cooked-meat"]],
  [/cooked fresh, frozen or low-sodium canned vegetables|mixed vegetables|diced vegetables/, ["mixed-vegetables"]],
  [/butternut/, ["butternut-squash"]],
  [/pineapple/, ["pineapple"]],
  [/full-fat milk or baby's usual milk/, ["milk-cows"]],
  [/(whole|full-fat) milk yoghurt/, ["yogurt-whole"]],
  [/tomato pur/, ["tomato-paste"]],
  [/chopped canned tomatoes/, ["canned-tomatoes"]],
  // liquids
  [/^(boiling )?water|^tablespoons? water/, ["water"]],
  [/expressed breast milk or formula|breast milk|formula/, ["breast-milk-formula"]],
  [/soya milk yoghurt|soya yoghurt/, ["soy-yogurt"]],
  [/soya milk/, ["soy-milk"]],
  [/soya mince/, ["soy-mince"]],
  [/coconut milk/, ["coconut-milk"]],
  [/semi-skimmed milk|full-fat milk|whole milk|^milk|hot full-fat milk|tablespoons? milk/, ["milk-cows"]],
  [/chicken broth/, ["chicken-stock-low-sodium"]],
  // dairy
  [/greek yoghurt/, ["greek-yogurt"]],
  [/fromage frais/, ["fromage-frais"]],
  [/crème fraiche|creme fraiche/, ["creme-fraiche"]],
  [/yoghurt|yogurt/, ["yogurt-whole"]],
  [/cottage cheese/, ["cottage-cheese"]],
  [/cream cheese|soft cheese/, ["cream-cheese"]],
  [/mozzarella/, ["mozzarella"]],
  [/parmesan/, ["parmesan"]],
  [/hard cheese|cheddar/, ["cheese-cheddar"]],
  [/dairy-free fat spread|vegetable oil spread/, ["vegetable-oil-spread"]],
  [/butter beans|butterbeans/, ["butter-beans"]],
  [/peanut butter/, ["peanut-butter"]],
  [/butter/, ["butter"]],
  // eggs
  [/mayonnaise/, ["mayonnaise"]],
  [/egg noodles/, ["egg-noodles", "egg"]],
  [/\beggs?\b/, ["egg"]],
  // fish and meat
  [/haddock/, ["haddock"]],
  [/white fish/, ["white-fish"]],
  [/\bcod\b/, ["cod"]],
  [/salmon/, ["salmon"]],
  [/tuna/, ["light-tuna-canned"]],
  [/\bham\b/, ["ham"]],
  [/chicken/, ["chicken"]],
  [/turkey/, ["turkey"]],
  [/lamb/, ["lamb"]],
  [/pork/, ["pork"]],
  [/beef/, ["beef"]],
  [/cooked lean meat/, ["cooked-meat"]],
  // legumes
  [/red lentils/, ["lentils"]],
  [/yellow split peas/, ["split-peas"]],
  [/chick ?peas/, ["chickpeas"]],
  [/cannellini/, ["white-beans"]],
  [/kidney beans/, ["kidney-beans"]],
  [/mixed beans|five bean|dried beans|cooked beans/, ["mixed-beans"]],
  [/tofu/, ["tofu"]],
  [/sugar snap peas/, ["sugar-snap-peas"]],
  [/\bpeas\b/, ["peas"]],
  // grains and breads
  [/egg-fried|basmati|white rice|tablespoons white rice/, ["white-rice"]],
  [/brown rice/, ["brown-rice"]],
  [/ground rice/, ["ground-rice"]],
  [/quinoa/, ["quinoa"]],
  [/pearl barley/, ["barley"]],
  [/semolina/, ["semolina"]],
  [/cornmeal/, ["cornmeal"]],
  [/cornflour/, ["cornstarch"]],
  [/flour/, ["wheat-flour"]],
  [/panko|breadcrumbs/, ["breadcrumbs"]],
  [/breadstick/, ["breadstick"]],
  [/pitta/, ["pitta-bread"]],
  [/english +muffin/, ["english-muffin"]],
  [/tortilla/, ["tortilla-flour"]],
  [/wholemeal bread/, ["bread-whole-wheat"]],
  [/slices bread/, ["bread"]],
  [/weet bisk|wheat bisk/, ["wheat-biscuit-cereal"]],
  [/shredded wheat/, ["shredded-wheat"]],
  [/instant oat/, ["instant-oats"]],
  [/oats/, ["rolled-oats"]],
  [/macaroni|spaghetti|pasta/, ["pasta-small"]],
  // vegetables
  [/sweet ?potato/, ["sweet-potato"]],
  [/potato/, ["potato"]],
  [/butternut/, ["butternut-squash"]],
  [/broccoli/, ["broccoli"]],
  [/cauliflower/, ["cauliflower"]],
  [/carrot/, ["carrot"]],
  [/parsnip/, ["parsnip"]],
  [/swede/, ["swede-rutabaga"]],
  [/beet/, ["beet"]],
  [/courgette/, ["zucchini"]],
  [/aubergine/, ["eggplant"]],
  [/cucumber/, ["cucumber"]],
  [/spinach/, ["spinach"]],
  [/callaloo/, ["callaloo"]],
  [/lettuce/, ["lettuce"]],
  [/leek/, ["leek"]],
  [/spring onion/, ["spring-onion"]],
  [/onion/, ["onion"]],
  [/garlic/, ["garlic"]],
  [/mushroom/, ["mushroom"]],
  [/\bpepper\b/, ["bell-pepper"]],
  [/cherry tomatoes/, ["cherry-tomato"]],
  [/tomato pur[ée]e|tomato puree/, ["tomato-paste"]],
  [/chopped tomatoes|canned chopped|stewed tomatoes|small can +tomatoes|can +tomatoes|tinned chopped|tin chopped/, ["canned-tomatoes"]],
  [/tomato/, ["tomato"]],
  [/baby corn/, ["baby-corn"]],
  [/sweetcorn/, ["corn"]],
  [/green beans/, ["green-bean"]],
  [/mixed vegetables|diced vegetables|cooked fresh, frozen or low-sodium canned vegetables/, ["mixed-vegetables"]],
  [/plantain/, ["plantain"]],
  [/avocado/, ["avocado"]],
  // fruit
  [/applesauce/, ["applesauce"]],
  [/freshly cooked fruit/, ["stewed-fruit"]],
  [/apple/, ["apple"]],
  [/banana/, ["banana"]],
  [/pear/, ["pear"]],
  [/peach/, ["peach"]],
  [/plums/, ["plum"]],
  [/mango/, ["mango"]],
  [/melon/, ["melon"]],
  [/strawberr/, ["strawberry"]],
  [/raspberr/, ["raspberry"]],
  [/blueberr/, ["blueberry"]],
  [/berries/, ["mixed-berries"]],
  [/mandarin/, ["orange-mandarin"]],
  [/pineapple/, ["pineapple"]],
  [/prunes/, ["prunes"]],
  [/figs/, ["dried-figs"]],
  [/apricots/, ["dried-apricot"]],
  [/dates|raisins|sultanas/, ["dried-fruit"]],
  [/rhubarb/, ["rhubarb"]],
  [/lemon/, ["lemon"]],
  // nuts and seeds
  [/tahini/, ["tahini"]],
  [/sunflower seeds/, ["sunflower-seeds"]],
  // oils
  [/olive oil/, ["olive-oil"]],
  [/vegetable oil|cooking spray/, ["vegetable-oil"]],
  // herbs and spices
  [/nutmeg/, ["nutmeg"]],
  [/cinnamon/, ["cinnamon"]],
  [/cloves/, ["cloves"]],
  [/allspice|jerk seasoning/, ["allspice"]],
  [/cumin/, ["cumin"]],
  [/paprika/, ["mild-paprika"]],
  [/chilli/, ["chilli-powder"]],
  [/garam masala/, ["garam-masala"]],
  [/curry powder/, ["mild-curry-powder"]],
  [/turmeric/, ["turmeric"]],
  [/coriander/, ["coriander"]],
  [/mixed herbs|dried herbs/, ["mixed-herbs"]],
  [/oregano/, ["oregano"]],
  [/thyme/, ["thyme"]],
  [/rosemary/, ["rosemary"]],
  [/basil/, ["basil"]],
  [/mint/, ["mint"]],
  [/parsley/, ["parsley"]],
  [/chives/, ["chives"]],
  [/black pepper/, ["black-pepper"]],
];

function foodIdsFor(item: string): string[] {
  const t = item.toLowerCase().replace(/\s+/g, " ").trim();
  // "pinch of black pepper" must not read as bell pepper.
  if (/black pepper/.test(t)) return ["black-pepper"];
  for (const [re, ids] of INGREDIENT_RULES) if (re.test(t)) return ids;
  throw new Error("Unmapped ingredient: " + JSON.stringify(item));
}

// ---------------------------------------------------------------------------

const foods = new Map(FOODS.map((f) => [f.id, f]));

function slug(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const TEXTURE: Record<string, string> = {
  puree: "puree",
  mashed: "mash",
  "soft-pieces": "soft_pieces",
  "finger-food": "finger_food",
  family: "chunks",
};
const APPROACH: Record<string, string[]> = {
  puree: ["puree", "mixed"],
  mash: ["puree", "mixed"],
  soft_pieces: ["puree", "mixed", "blw"],
  finger_food: ["blw", "mixed"],
  chunks: ["blw", "mixed"],
};
const SLOT_ORDER = ["breakfast", "lunch", "dinner", "snack"];

function stageFor(min: number): number {
  const m = Math.max(min, 6);
  return m <= 8 ? 1 : m <= 11 ? 2 : m <= 17 ? 3 : 4;
}

/** Mechanical tags only; each rule reads the mapped foods or the source text. */
function deriveTags(r: ResearchRecipe, foodIds: string[], texture: string, servings: number | undefined, timeStated: boolean): string[] {
  const fs = foodIds.map((id) => foods.get(id)!).filter(Boolean);
  const tags: string[] = [];
  // iron-rich: contains a food flagged ironRich in foods.ts.
  if (fs.some((f) => f.ironRich)) tags.push("iron-rich");
  // allergen-first: exactly one Big-9 group, so it works as a clean first taste.
  const groups = new Set(fs.map((f) => f.allergenGroup).filter(Boolean));
  if (groups.size === 1) tags.push("allergen-first");
  // vegetarian: no meat or fish foods.
  if (!fs.some((f) => f.category === "meat" || f.category === "fish")) tags.push("vegetarian");
  // freezer-friendly: the source says it freezes (and not that it doesn't).
  const text = [...r.steps, ...r.sourceTips].join(" ");
  if (/freez/i.test(text) && !/(not|n't|unsuitable)[^.]{0,40}freez/i.test(text)) tags.push("freezer-friendly");
  // batch-cook: the source makes 4+ portions.
  if (servings !== undefined && servings >= 4) tags.push("batch-cook");
  if (texture === "chunks") tags.push("family-meal");
  // Time tags only from stated times.
  if (timeStated) {
    if (r.cookMin === 0) tags.push("no-cook");
    if ((r.prepMin ?? 0) + (r.cookMin ?? 0) <= 5) tags.push("5-minute");
  }
  if (SHAPE_SAFE[r.name]) tags.push("shape-safe-prep");
  return tags;
}

function parseServings(s: string): number | undefined {
  const m = /^\s*(\d+)/.exec(s ?? "");
  return m ? Number(m[1]) : undefined;
}

function nutritionFrom(n: ResearchRecipe["nutrition"]): Record<string, number> {
  if (!n || typeof n !== "object") return {};
  const out: Record<string, number> = {};
  const map: Record<string, string> = { calories: "kcal", proteinG: "proteinG", carbsG: "carbG", fatG: "fatG", fiberG: "fiberG", ironMg: "ironMg", calciumMg: "calciumMg" };
  for (const [k, v] of Object.entries(n)) if (map[k] && typeof v === "number") out[map[k]] = v;
  return out;
}

const all: { family: string; r: ResearchRecipe }[] = FILES.flatMap((f) =>
  (JSON.parse(readFileSync(join(RESEARCH, f), "utf8")) as ResearchRecipe[]).map((r) => ({ family: f, r })),
);

const ids = new Set<string>();
const out: unknown[] = [];
const excluded: string[] = [];

for (const { family, r } of all) {
  if (EXCLUDE[r.name]) {
    excluded.push(`${r.name} (${family}): ${EXCLUDE[r.name]}`);
    continue;
  }
  let id = slug(r.name);
  if (ids.has(id)) id = id + "-" + slug(family.replace(".json", ""));
  if (ids.has(id)) throw new Error("duplicate id " + id);
  ids.add(id);

  const texture = TEXTURE[r.texture];
  if (!texture) throw new Error("unknown texture " + r.texture + " in " + r.name);
  const estimated = ESTIMATED_TIMES.has(r.name);
  const prep = estimated ? null : r.prepMin;
  const cook = estimated ? null : r.cookMin;
  const timeStated = prep !== null || cook !== null;

  const ingredients = r.ingredients.flatMap((ing) =>
    foodIdsFor(ing.item).map((foodId, i) => ({
      foodId,
      item: i === 0 ? ing.item : `${ing.item} (contains ${foods.get(foodId)?.name.toLowerCase() ?? foodId})`,
      amountUs: i === 0 ? ing.amountUs : "",
      amountMetric: i === 0 ? ing.amountMetric : "",
    })),
  );
  for (const ing of ingredients) if (!foods.has(ing.foodId)) throw new Error(`unknown food ${ing.foodId} (${r.name})`);

  const servings = parseServings(r.servings);
  const slots = SLOT_ORDER.filter((s) => r.mealType.includes(s));
  if (slots.length === 0) throw new Error("no meal slot for " + r.name);
  const seenUrls = new Set<string>([r.source.url]);
  const alsoIn = [...(r.alsoIn ?? []), ...(EXTRA_ALSO_IN[r.name] ?? [])].filter((a) => {
    if (seenUrls.has(a.url)) return false;
    seenUrls.add(a.url);
    return true;
  }).map((a) => ({
    publisher: a.publisher,
    ...(a.title ? { title: a.title } : {}),
    url: a.url,
    ...("page" in a && a.page ? { page: String(a.page) } : {}),
    ...((a.stage ?? ("sourceStageLabel" in a ? a.sourceStageLabel : undefined)) ? { stage: a.stage ?? ("sourceStageLabel" in a ? a.sourceStageLabel : undefined) } : {}),
  }));

  out.push({
    id,
    name: r.name,
    minAgeMonths: r.ageFromMonths,
    // A recipe the source offers up to 24 months stays on the toddler table to 36.
    maxAgeMonths: r.ageToMonths >= 24 ? 36 : r.ageToMonths,
    stage: stageFor(r.ageFromMonths),
    texture,
    mealSlots: slots,
    approach: APPROACH[texture],
    prepMin: prep ?? 0,
    cookMin: cook ?? 0,
    ...(timeStated ? {} : { timeNotStated: true }),
    ...(servings !== undefined ? { servingsPerBatch: servings } : {}),
    servingsText: r.servings,
    steps: r.steps,
    ingredients,
    nutritionPerServing: nutritionFrom(r.nutrition),
    ...(r.sourceTips?.length ? { tips: r.sourceTips } : {}),
    tags: deriveTags(r, ingredients.map((i) => i.foodId), texture, servings, timeStated),
    source: {
      publisher: r.source.publisher,
      title: r.source.title,
      url: r.source.url,
      accessed: r.source.accessed,
      page: r.source.page == null ? null : String(r.source.page),
    },
    sourceStage: r.sourceStageLabel,
    ...(alsoIn.length ? { alsoIn } : {}),
  });
}

const header = `import type { Recipe } from "@/lib/domain/types";

/**
 * TinyTable recipe library: SOURCED recipes only (owner rule, 2026-11-29).
 *
 * GENERATED by scripts/build-recipes.mts from docs/research/recipes/*.json.
 * Do not edit by hand: fix the research JSON or the generator and re-run
 *   node scripts/build-recipes.mts
 *
 * Every recipe carries its citation (source + alsoIn). Amounts are the
 * source's (US + metric conversions), steps and tips are paraphrased from
 * the source, nutrition only where the source states it, and tags are
 * derived mechanically. ${out.length} recipes.
 */
export const RECIPES: Recipe[] = `;

writeFileSync(OUT, header + JSON.stringify(out, null, 2) + ";\n");
console.log(`wrote ${out.length} recipes to ${OUT}`);
if (excluded.length) console.log("excluded:\n  " + excluded.join("\n  "));
