# Sourced recipe library: research brief

Owner decision (2026-11-29): every recipe in TinyTable must come from a **professional, citable source**. Nothing may be invented from
general knowledge. Target: **at least 100 unique recipes** after merging, covering every age stage × meal slot.

## Allowed sources (public health / clinical / government / registered-dietitian bodies)

* US: USDA Team Nutrition & CACFP infant resources, USDA WIC / WIC Works and **state WIC programs** (e.g. CA, TX, WA, NY, MI WIC recipe pages),
  CDC infant & toddler nutrition, AAP HealthyChildren.org, university extension services (e.g. Penn State, Univ. of Illinois, Michigan State,
  UC ANR "Healthy recipes for babies"), Academy of Nutrition and Dietetics (eatright.org).
* UK: NHS Start for Life weaning recipes (by stage), First Steps Nutrition Trust ("Eating well: the first year", "Eating well: vegan infants").
* Canada: Health Canada, Caring for Kids (Canadian Paediatric Society), HealthLink BC, Unlock Food (Dietitians of Canada).
* Australia/NZ: Raising Children Network, Healthy WA, NSW Health, Health Navigator NZ, Nutrition Australia.
* NOT allowed: commercial brands/blogs, influencer sites, Solid Starts or other paid apps, recipe aggregators, AI content, anything without a named publisher.

## Rules

1. Each recipe must exist at a working URL you actually opened with `web_fetch` (record the URL and access date). If a page is a PDF booklet, record the PDF URL and page number.
2. **Ingredients and amounts come from the source.** Convert units (keep both US and metric) but do not change quantities beyond conversion.
3. **Method:** paraphrase the source steps faithfully in your own words (copyright), same order, same times/temperatures. Do not add steps that change the food. You may add nothing except unit conversions.
4. Age: use the source's stated age/stage. If the source gives none but it is from an infant feeding guide section (e.g. "7 to 9 months"), use that section. Otherwise skip the recipe.
5. Safety: skip recipes with honey (under 12 m), added salt/sugar/salty stock for under 12 m, whole nuts, whole grapes, raw/undercooked egg, high-mercury fish, cow's milk as a main drink under 12 m. Note "for 12m+" when the source says so.
6. No duplicates: if two sources publish the same recipe, keep one (prefer the most authoritative) and list the other in `alsoIn`.
7. Do not invent nutrition numbers. Leave `nutrition` empty unless the source states them.

## Output format (one JSON array per source family, `docs/research/recipes/<family>.json`)

```json
{
  "name": "Lentil and vegetable mash",
  "source": { "publisher": "NHS Start for Life", "title": "Lentil and vegetable mash", "url": "https://...", "accessed": "2026-11-29", "page": null },
  "alsoIn": [],
  "ageFromMonths": 7,
  "ageToMonths": 12,
  "sourceStageLabel": "7 to 9 months",
  "mealType": ["lunch", "dinner"],
  "texture": "mashed | puree | soft-pieces | finger-food | family",
  "servings": "4 baby portions",
  "prepMin": 10,
  "cookMin": 20,
  "ingredients": [ { "item": "red lentils", "amountSourceText": "50g", "amountUs": "1/4 cup", "amountMetric": "50 g" } ],
  "steps": ["Paraphrased step 1", "..."],
  "sourceTips": ["Storage/serving tips stated by the source, paraphrased"],
  "allergens": ["milk", "egg", "peanut", "tree_nut", "wheat", "soy", "sesame", "fish", "shellfish"],
  "notes": "anything the integrator must know"
}
```
