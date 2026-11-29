# UK / Canada / Australia-NZ recipe research: provenance notes

Files: `uk-nhs.json` (56) and `uk-first-steps.json` (52). Researched by teammate "week" on 2026-11-29.

## Sources
* **NHS Best Start in Life** (formerly Start for Life), the recipe index at https://www.nhs.uk/best-start-in-life/baby/recipes-and-meal-ideas/ (97 recipe pages).
  Each page was downloaded over HTTPS (HTTP 200, URL recorded per recipe), with web_fetch spot checks matching the downloaded text.
  Age labels come from each page. Meal categories come from the site's own "Meal type" filter (`sourceMealCategory`).
* **First Steps Nutrition Trust, "Eating well: the first year"** (2015, reprinted 2022). The PDF is hosted by NHS Norfolk & Waveney (Just One Norfolk):
  https://www.justonenorfolk.nhs.uk/media/hrqn5dfl/eating-well-the-first-year-enlivened-for-web-14-dec-compressed.pdf.
  The recipes are labelled "7-9 months" / "10-12 months" and Breakfast / Savoury meal / Dessert, with the printed page recorded.
  web_fetch can't read PDFs, so the text was extracted locally from the downloaded PDF.

## Merging and exclusions
* NHS publishes many recipes in 2 or 3 age-stage versions (7-9 / 10-12 / 12+), with identical ingredients and only the texture or batch size changed.
  Each family is **one** entry: the earliest stage is the primary, and the later stages are in `alsoIn` with their own URL and stage label.
* Four First Steps recipes duplicate an NHS recipe. Each is kept on the NHS entry, with First Steps listed in `alsoIn`:
  African sweet potato stew, Spaghetti Bolognese, Creamy chicken and leek hotpot, Vegetable biryani.
* NHS "Broccoli" purée is dropped: teammate "account" keeps the US (Univ. of Illinois Extension) broccoli purée. Add the NHS URL to its `alsoIn`:
  https://www.nhs.uk/best-start-in-life/baby/recipes-and-meal-ideas/broccoli/
* Excluded under rule 5:
  * NHS "Egg fingers" and the "Breakfast eggs and tomato" family (eggs boiled 5 to 6 minutes, so the yolk is soft).
  * First Steps "Gram flour omelette with baked beans" (shop-bought baked beans with added salt and sugar for 10-12 months).
* Not used:
  * The First Steps family "Eating well recipe book": its baby-relevant recipes duplicate the first-year booklet, and the rest rely on bouillon or brine tuna.
  * HealthLink BC recipe PDFs (now 404).
  * Fraser Health and Raising Children Network (blocked by Cloudflare, HTTP 403).
  * Unlock Food (no stage-labelled baby recipes found).
  * NHS toddler section (no recipe pages).

## Conversions
* `amountSourceText` is the source line verbatim.
* `amountUs` / `amountMetric` are mechanical conversions: g to oz, ml to tsp/tbsp/cup, spoons to ml. Counted items stay as written.
* British names stay in the item text; notes give the US terms (swede = rutabaga, cornflour = cornstarch, weet bisks = whole-wheat biscuit cereal).
* `allergens` is keyword-derived from the ingredient lines. Note that vegetable oil spread may contain milk or soy.
* Prep and cook times are null where the source gives none.
