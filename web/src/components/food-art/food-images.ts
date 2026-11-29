/**
 * Food id -> Fluent Emoji 3D asset (Unicode codepoint file name, without
 * extension). Files live in /public/food/<codepoint>.webp (256x256 webp,
 * MIT, Microsoft; see /public/food/LICENSE-fluent-emoji.txt).
 *
 * Mapping rules (docs/product/11-food-imagery.md §4):
 *  1. Exact food emoji when one exists (carrot, egg, avocado...).
 *  2. Otherwise the closest TRUTHFUL stand-in: the same food in another form
 *     (applesauce -> apple), the same family (zucchini -> cucumber), or a
 *     generic container that honestly describes how it is sold or served
 *     (jar, can, bowl, pot). Never a different food that could mislead a
 *     parent, and never anything that reads as unsafe (no toadstool for
 *     mushrooms, no sushi for fish).
 *  3. Every approximate mapping is listed in GAPS below and in the doc, as
 *     a queue for original artwork in the same style.
 */

/** Codepoints used for generic containers and fallbacks. */
export const ASSET = {
  bowl: "1f963", // bowl with spoon: porridges, yogurts, soft cheeses, unknown foods
  jar: "1fad9", // jar: nut/seed butters, ground seeds, spice powders
  can: "1f96b", // canned food
  pot: "1f372", // pot of food: stocks, dal, soups
  herb: "1f33f", // herb sprig
  cookedRice: "1f35a",
} as const;

export const FOOD_IMAGE: Record<string, string> = {
  // grains
  "oatmeal-infant": ASSET.bowl,
  "rice-cereal": ASSET.bowl,
  quinoa: ASSET.cookedRice,
  "pasta-small": "1f35d",
  "bread-whole-wheat": "1f35e",
  "tortilla-flour": "1fad3",
  "white-rice": ASSET.cookedRice,
  "rolled-oats": "1f33e",
  couscous: ASSET.cookedRice,
  barley: "1f33e",
  "corn-tortilla": "1fad3",
  // vegetables
  "sweet-potato": "1f360",
  carrot: "1f955",
  broccoli: "1f966",
  spinach: "1f96c",
  peas: "1fadb",
  zucchini: "1f952",
  "butternut-squash": "1f383",
  "green-bean": "1fadb",
  "bell-pepper": "1fad1",
  avocado: "1f951",
  corn: "1f33d",
  cucumber: "1f952",
  potato: "1f954",
  mushroom: "1f958",
  tomato: "1f345",
  cauliflower: "1f966",
  pumpkin: "1f383",
  asparagus: "1f96c",
  beet: "1f360",
  kale: "1f96c",
  cabbage: "1f96c",
  leek: "1f9c5",
  onion: "1f9c5",
  "swede-rutabaga": "1f954",
  // fruit
  banana: "1f34c",
  apple: "1f34e",
  pear: "1f350",
  blueberry: "1fad0",
  strawberry: "1f353",
  mango: "1f96d",
  grape: "1f347",
  peach: "1f351",
  watermelon: "1f349",
  plum: "1f351",
  apricot: "1f351",
  kiwi: "1f95d",
  cherry: "1f352",
  "orange-mandarin": "1f34a",
  pineapple: "1f34d",
  cantaloupe: "1f348",
  "dried-fruit": "1f347",
  "coconut-flesh": "1f965",
  "mixed-berries": "1fad0",
  // meat
  chicken: "1f357",
  beef: "1f969",
  turkey: "1f357",
  pork: "1f969",
  "liver-chicken": "1f969",
  lamb: "1f356",
  // fish
  salmon: "1f41f",
  cod: "1f41f",
  sardines: ASSET.can,
  "light-tuna-canned": ASSET.can,
  trout: "1f41f",
  "plaice-flounder": "1f41f",
  shrimp: "1f990",
  // egg, dairy
  egg: "1f95a",
  "yogurt-whole": ASSET.bowl,
  "cheese-cheddar": "1f9c0",
  "milk-cows": "1f95b",
  butter: "1f9c8",
  "greek-yogurt": ASSET.bowl,
  ricotta: ASSET.bowl,
  "cottage-cheese": ASSET.bowl,
  "cream-cheese": ASSET.bowl,
  mascarpone: ASSET.bowl,
  parmesan: "1f9c0",
  // legumes
  lentils: ASSET.pot,
  chickpeas: "1f9c6",
  "black-beans": "1fad8",
  tofu: "1fad8",
  "white-beans": "1fad8",
  edamame: "1fadb",
  "split-peas": ASSET.pot,
  // nuts and seeds
  "peanut-butter": "1f95c",
  "almond-butter": "1f330",
  tahini: ASSET.jar,
  chia: ASSET.jar,
  walnut: "1f330",
  "cashew-butter": "1f330",
  "sunflower-butter": "1f33b",
  "pumpkin-seeds": ASSET.jar,
  flaxseed: ASSET.jar,
  "hemp-seeds": ASSET.jar,
  // fats and oils
  "olive-oil": "1fad2",
  "coconut-milk": "1f965",
  "avocado-oil": "1f951",
  // herbs and spices
  dill: ASSET.herb,
  oregano: ASSET.herb,
  thyme: ASSET.herb,
  rosemary: ASSET.herb,
  ginger: "1fada",
  turmeric: "1fada",
  nutmeg: "1f330",
  "vanilla-bean-powder": ASSET.jar,
  "mild-curry-powder": ASSET.jar,
  cinnamon: ASSET.jar,
  garlic: "1f9c4",
  basil: ASSET.herb,
  "mild-paprika": ASSET.jar,
  // pantry
  honey: "1f36f",
  salt: "1f9c2",
  sugar: "1f36c",
  "vanilla-extract": ASSET.jar,
  "tomato-passata": ASSET.can,
  applesauce: "1f34e",
  "rice-cakes": "1f358",
  "veg-stock-low-sodium": ASSET.pot,
};

/**
 * Approximate mappings: the asset is truthful but not the exact food.
 * Each is a candidate for original artwork (see the prompt template in the doc).
 */
export const GAPS: Record<string, string> = {
  "oatmeal-infant": "bowl with spoon (no porridge emoji)",
  "rice-cereal": "bowl with spoon (no infant cereal emoji)",
  quinoa: "bowl of cooked rice (closest cooked grain)",
  couscous: "bowl of cooked rice (closest cooked grain)",
  barley: "sheaf of grain (closest whole grain)",
  "pasta-small": "spaghetti (no orzo/stars)",
  "corn-tortilla": "flatbread (same as flour tortilla)",
  zucchini: "cucumber (same family, near-identical look)",
  "butternut-squash": "jack-o-lantern pumpkin (closest squash; carved face)",
  pumpkin: "jack-o-lantern (carved face; no plain pumpkin emoji)",
  mushroom: "shallow pan of food (the only mushroom emoji is a red toadstool, which reads as poisonous)",
  cauliflower: "broccoli (same family; no cauliflower emoji)",
  asparagus: "leafy green (no asparagus emoji)",
  beet: "roasted sweet potato (closest root; root-vegetable emoji not in set)",
  kale: "leafy green",
  cabbage: "leafy green",
  leek: "onion (same family)",
  "swede-rutabaga": "potato (closest root)",
  "green-bean": "pea pod (closest pod)",
  plum: "peach (closest stone fruit)",
  apricot: "peach (closest stone fruit)",
  "dried-fruit": "grapes (raisins are dried grapes; no date emoji)",
  "mixed-berries": "blueberries",
  turkey: "poultry leg",
  pork: "cut of meat",
  "liver-chicken": "cut of meat (no offal emoji)",
  lamb: "meat on bone",
  salmon: "fish (whole; no fillet emoji, sushi avoided: raw fish is unsafe for babies)",
  cod: "fish (whole; no fillet emoji)",
  trout: "fish",
  "plaice-flounder": "fish",
  sardines: "canned food",
  "light-tuna-canned": "canned food",
  "yogurt-whole": "bowl with spoon (no yogurt emoji)",
  "greek-yogurt": "bowl with spoon",
  ricotta: "bowl with spoon",
  "cottage-cheese": "bowl with spoon",
  "cream-cheese": "bowl with spoon",
  mascarpone: "bowl with spoon",
  parmesan: "cheese wedge",
  lentils: "pot of food (dal; no lentil emoji)",
  "split-peas": "pot of food",
  chickpeas: "falafel (made from chickpeas)",
  tofu: "beans (soybeans; no tofu emoji)",
  "white-beans": "beans",
  edamame: "pea pod",
  "almond-butter": "chestnut (closest tree nut; no almond emoji)",
  walnut: "chestnut (closest tree nut)",
  "cashew-butter": "chestnut (closest tree nut)",
  nutmeg: "chestnut (closest whole spice nut)",
  "sunflower-butter": "sunflower",
  tahini: "jar",
  chia: "jar",
  "pumpkin-seeds": "jar",
  flaxseed: "jar",
  "hemp-seeds": "jar",
  "coconut-milk": "coconut",
  "avocado-oil": "avocado",
  dill: "herb sprig",
  oregano: "herb sprig",
  thyme: "herb sprig",
  rosemary: "herb sprig",
  basil: "herb sprig",
  turmeric: "ginger root (same rhizome family)",
  "vanilla-bean-powder": "jar",
  "mild-curry-powder": "jar",
  cinnamon: "jar",
  "mild-paprika": "jar",
  sugar: "candy (no sugar emoji)",
  "vanilla-extract": "jar",
  "tomato-passata": "canned food",
  applesauce: "apple",
  "veg-stock-low-sodium": "pot of food",
};

/** Codepoint for a food id; unknown ids get the generic bowl. */
export function foodImageCode(id: string): string {
  return FOOD_IMAGE[id] ?? ASSET.bowl;
}

/** Public URL of the image for a food id. */
export function foodImageSrc(id: string): string {
  return `/food/${foodImageCode(id)}.webp`;
}

/** Codepoints that read as "a container", not the food itself (deprioritised in meal compositions). */
export const GENERIC_CODES: ReadonlySet<string> = new Set([ASSET.bowl, ASSET.jar, ASSET.can, ASSET.pot, ASSET.herb]);
