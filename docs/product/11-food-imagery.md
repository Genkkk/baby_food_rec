# Food imagery: style spec, prompt template, licensing and mapping

Status: active (2026-11-29). Replaces the hand-drawn kawaii SVG gallery (`food-art/gallery.tsx`, `shapes.tsx`, `primitives.tsx`, removed).
Owner decision: every food and ingredient picture uses **Microsoft Fluent Emoji, 3D style** (MIT). This doc is the art direction for
those assets and the brief for any original image we commission or generate later, so new pictures sit next to the Fluent ones
without looking foreign.

## 1. Where the images live and how they render

* Files: `web/public/food/<codepoint>.webp`, copied unmodified from `@lobehub/fluent-emoji-3d@1.1.0` (`web/.assets-src`). Only the
  assets in use are copied (69 files, about 312 KB total, 256×256, 2 to 8 KB each).
* Map: `web/src/components/food-art/food-images.ts`, `FOOD_IMAGE` (food id → codepoint) and `GAPS` (approximate mappings).
* Components (`web/src/components/food-art`):
  * `FoodArt({ id, size, title, className, priority })`: a plain `<img>` with `width`/`height`, `loading="lazy"`,
    `decoding="async"`, `alt=""` + `aria-hidden` unless `title` is given. No per-image JS. Unknown ids fall back to the bowl.
  * `MealArt({ recipeId, size, title })`: up to 3 ingredient images composed as a served plate. The hero is 68% of the box, top
    centre, with a soft drop shadow; two sides at 50% tuck in behind it at the lower left and right. **Hero rule: the ingredients
    the recipe title names define the dish, in title order** ("Beef curry with rice" = beef + rice; synonyms: toast → bread,
    fish → any fish, risotto/pilaf/biryani → rice, dal → lentils). Adjective-only mentions ("cheesy", "creamy", "eggy") come next,
    then unnamed ingredients (real food before container stand-ins, then by category). The jack-o-lantern and a glass of milk are
    never the hero when anything else exists. Herbs, spices, water, salt, sugar, oils and formula are skipped, and two ingredients
    that share one picture are shown once.
  * `hasFoodArt(id)`: true when the id has a mapped image.
  * `ds/Dish` puts either of these on the white plate. The allergen stickers (`safety/allergen-sticker`) use `FoodArt` with their
    signature foods and need no change.
* UI icons are never food art: status, slots and actions use Phosphor (`@phosphor-icons/react`). The old `LogFace`/`MealSlotIcon`
  SVGs were replaced by Phosphor marks in the journal.

## 2. Style spec (the Fluent 3D look, in art-direction terms)

Use this vocabulary when briefing an illustrator or an image model, and when judging whether a new asset belongs.

* **Medium and render:** soft 3D render, "clay / soft-plastic" material with a light satin sheen. Smooth, simplified forms (no
  photoreal texture, no pores, no noise); details are sculpted as a few clean bevels and grooves, not painted.
* **View:** a single object (or a tight cluster: three grapes, a pod with peas), seen in a slight **three-quarter, front-and-above view**
  (camera roughly 20 to 30° above, object rotated about 15 to 30°). Never flat top-down, never a full scene.
* **Lighting:** soft studio key light from the **top left**, gentle wrap-around fill, a faint rim light. Soft gradients across every
  surface, one small specular highlight per major form. **Ambient occlusion** in creases; no hard cast shadow on a ground plane.
* **Color:** saturated but not neon; true-to-food hues lifted about 10% in brightness and saturation. Each form is a **smooth two- or three-stop
  gradient** of its own hue (lighter toward the light, deeper and slightly warmer in the shade), plus a touch of **subsurface glow** on
  fruit, dairy and anything translucent.
* **Proportions:** slightly chunky and rounded ("friendly"), edges softened, stems and leaves thickened. Readable as the food at 24 px.
* **Framing:** transparent background, object centred, filling about 80 to 90% of a square canvas with even padding. No outline stroke,
  no text, no face, no props (no plates, cutlery or boards unless the object *is* the container: jar, can, bowl, pot).
* **Delivery:** 256×256 (and a 512 master), webp with alpha, sRGB, file name = food id for originals (`/public/food/<food-id>.webp`),
  codepoint for Fluent assets.

### Safety and truthfulness rules (non-negotiable)

1. Show food in a form that is **safe and appropriate for babies** or neutral: no whole grapes or nuts presented as finger food, no
   raw fish (sushi), no honey presented as a food for under 12 months (the honey pot is used for the "honey" lookup page, which is a
   warning page), no alcohol, no candy styling for real foods.
2. **Truthful over cute:** never picture one food as a different food that a parent could confuse with it. If no exact asset exists,
   use the same food in another form, the same botanical family, or an honest container (jar, can, bowl, pot), and record it in `GAPS`.
3. Nothing that reads as poisonous or spoiled (the red toadstool is banned for mushrooms).

## 3. Prompt template for original assets

Use this to generate or commission originals that match the set (replace the bracketed parts). Keep the negative list.

```
A single [FOOD, in its baby-safe serving form, e.g. "steamed broccoli floret"], 3D icon in the style of Microsoft Fluent Emoji 3D:
soft clay-like 3D render with a light satin sheen, simplified rounded chunky forms, smooth multi-stop color gradients true to the food,
gentle subsurface glow, soft studio lighting from the top left with soft fill and faint rim light, subtle ambient occlusion,
one small specular highlight per form, three-quarter view from slightly above, centered, filling 85% of a square canvas,
transparent background, no outline, no text, no face, no plate, no shadow on the ground, readable at 24 pixels.
Negative: photorealistic, texture noise, harsh shadows, flat vector, line art, outlines, cartoon face, eyes, mascot,
plate, cutlery, table, hands, text, watermark, neon, pastel wash-out, sushi, whole nuts, whole grapes, toadstool.
```

Review checklist for a new asset: sits in a row with 5 Fluent foods without standing out; reads at 24 px and at 96 px on the white
Dish plate; colors true to the food; passes the safety rules above; transparent background; 256×256 webp under 20 KB.

## 4. Mapping rules

1. Exact food emoji when one exists (carrot `1f955`, egg `1f95a`, avocado `1f951`, banana `1f34c`, honey `1f36f`, salt `1f9c2`…).
2. Otherwise, in this order: the same food in another form (applesauce → apple, raisins → grapes), the same family or look-alike
   (zucchini → cucumber, cauliflower → broccoli, leek → onion), then an honest container: **bowl** `1f963` (porridges, yogurts, soft
   cheeses, unknown ids), **jar** `1fad9` (seed butters, ground seeds, spice powders), **can** `1f96b` (canned fish, passata),
   **pot of food** `1f372` (stock, dal, split peas), **herb sprig** `1f33f` (leafy herbs).
3. Tree-nut allergen group uses the chestnut `1f330` (closest tree nut) so the tree-nut sticker never looks like the peanut one; soy uses
   beans `1fad8` (soybeans) for tofu.
4. New foods added to `data/foods.ts` must be added to `FOOD_IMAGE` (a test fails otherwise: `food-art.test.tsx`), and to `GAPS`
   when approximate. Copy any newly used codepoint from `web/.assets-src/package/assets/` to `web/public/food/`.

## 5. Gaps (approximate mappings, priority queue for original art)

Highest value first: foods that appear often in plans or on allergen surfaces.

| Food id | Shown as | Why |
|---|---|---|
| beet | **derived** `x-beet.webp`: the Fluent onion bulb recolored beet magenta | no beet emoji; the sweet potato was already used for sweet potato |
| mushroom | shallow pan of food `1f958` | the only mushroom emoji is a red toadstool (reads as poisonous) |
| salmon, cod, trout, plaice-flounder | fish `1f41f` | no fillet emoji; sushi avoided (raw fish is unsafe for babies) |
| yogurt-whole, greek-yogurt (and soy-yogurt, fromage-frais, creme-fraiche) | glass of milk `1f95b` | no yogurt emoji; the blue bowl read as a "blue blob" in QA |
| ricotta, cottage-cheese, cream-cheese, mascarpone | cheese wedge `1f9c0` | no soft-cheese emoji |
| oatmeal-infant, rice-cereal (and other porridges/cereals) | bowl of cooked grain `1f35a` | no porridge emoji; the blue bowl read as a blob |
| tofu | beans `1fad8` | no tofu emoji (soybeans) |
| lentils, split-peas | pot of food `1f372` | no lentil emoji (cooked as dal/soup) |
| almond-butter, cashew-butter, walnut, nutmeg | chestnut `1f330` | no almond/cashew/walnut emoji |
| tahini, chia, flaxseed, hemp-seeds, pumpkin-seeds | jar `1fad9` | no seed emoji |
| pumpkin, butternut-squash | jack-o-lantern `1f383` | no plain pumpkin; has a carved face (replace first among produce) |
| zucchini | cucumber `1f952` | same family |
| cauliflower | broccoli `1f966` | same family |
| asparagus, kale, cabbage | leafy green `1f96c` | no specific emoji |
| swede-rutabaga | potato `1f954` | closest root |
| leek | onion `1f9c5` | same family |
| green-bean, edamame | pea pod `1fadb` | closest pod |
| plum, apricot | peach `1f351` | closest stone fruit |
| dried-fruit | grapes `1f347` | raisins are dried grapes; no date emoji |
| mixed-berries, raspberry | strawberry `1f353` | blueberries read as grapes at small sizes |
| turkey | poultry leg `1f357` | |
| pork, liver-chicken | cut of meat `1f969` | no pork/offal emoji |
| lamb | meat on bone `1f356` | |
| sardines, light-tuna-canned, tomato-passata | can `1f96b` | sold canned |
| chickpeas | falafel `1f9c6` | made from chickpeas |
| white-beans | beans `1fad8` | |
| quinoa, couscous | cooked rice `1f35a` | closest cooked grain |
| barley | sheaf of grain `1f33e` | |
| pasta-small | spaghetti `1f35d` | no orzo/stars |
| corn-tortilla | flatbread `1fad3` | same as flour tortilla |
| parmesan | cheese wedge `1f9c0` | |
| sunflower-butter | sunflower `1f33b` | |
| coconut-milk | coconut `1f965` | |
| avocado-oil | avocado `1f951` | |
| dill, oregano, thyme, rosemary, basil | herb `1f33f` | |
| turmeric | ginger root `1fada` | same rhizome family |
| vanilla-bean-powder, vanilla-extract, mild-curry-powder, cinnamon, mild-paprika | jar `1fad9` | |
| sugar | candy `1f36c` | no sugar emoji |
| applesauce | apple `1f34e` | |
| veg-stock-low-sodium | pot of food `1f372` | |

Added with the v6 (NHS-sourced) food list, 2026-11-29:

| Food id | Shown as | Why |
|---|---|---|
| soy-yogurt, fromage-frais, creme-fraiche, ground-rice, semolina, wheat-biscuit-cereal, shredded-wheat, instant-oats, stewed-fruit | bowl `1f963` | no specific emoji |
| soy-mince, kidney-beans, butter-beans, mixed-beans | beans `1fad8` | |
| chicken-stock-low-sodium | pot of food `1f372` | |
| mozzarella | cheese wedge `1f9c0` | no fresh-cheese emoji |
| vegetable-oil-spread | butter `1f9c8` | |
| vegetable-oil | pouring liquid `1fad7` | |
| mayonnaise, cornstarch, allspice, cloves, cumin, chilli-powder, garam-masala, black-pepper | jar `1fad9` | |
| egg-noodles | steaming bowl `1f35c` | |
| haddock, white-fish | fish `1f41f` | no fillet emoji |
| ham, cooked-meat | cut of meat `1f969` | bacon avoided (processed meat) |
| sugar-snap-peas | pea pod `1fadb` | |
| brown-rice | cooked rice `1f35a` | |
| cornmeal, baby-corn | corn `1f33d` | |
| wheat-flour | sheaf of grain `1f33e` | |
| breadcrumbs | bread `1f35e` | |
| breadstick | baguette `1f956` | |
| pitta-bread | flatbread `1fad3` | |
| english-muffin | bagel `1f96f` | closest round bread |
| parsnip | carrot `1f955` | same family, but orange (replace early) |
| callaloo, lettuce, rhubarb | leafy green `1f96c` | |
| spring-onion | onion `1f9c5` | |
| cherry-tomato | tomato `1f345` | |
| tomato-paste, canned-tomatoes | can `1f96b` | |
| mixed-vegetables | green salad `1f957` | closest mix |
| plantain | banana `1f34c` | same family |
| raspberry | strawberry `1f353` | closest red berry |
| prunes, dried-figs | grapes `1f347` | closest dried fruit |
| dried-apricot | peach `1f351` | |
| sunflower-seeds | sunflower `1f33b` | |
| coriander, mixed-herbs, mint, parsley, chives | herb `1f33f` | |

Exact matches added: water `1f4a7`, breast-milk-formula (baby bottle `1f37c`), soy-milk (glass of milk `1f95b`), eggplant `1f346`,
melon `1f348`, lemon `1f34b`.

The machine-readable copy of these tables is `GAPS` in `food-images.ts`.

## 6. Licensing and attribution

* Fluent Emoji © Microsoft Corporation, **MIT License** (github.com/microsoft/fluentui-emoji). The webp packaging is
  `@lobehub/fluent-emoji-3d` © LobeHub, MIT.
* The full license text ships next to the files: `web/public/food/LICENSE-fluent-emoji.txt` (MIT requires the notice to accompany
  copies). Attribution line for the privacy/credits page: "Food illustrations: Fluent Emoji by Microsoft, MIT License."
* Assets are used unmodified except `x-beet.webp`, a recolor of the onion (`1f9c5`) made with a small hue script; derived files
  are prefixed `x-` and carry the same MIT notice. Originals produced from the template in §3 are our own work and are named by food id, not codepoint.
