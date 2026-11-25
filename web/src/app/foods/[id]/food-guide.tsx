import Link from "next/link";
import { FoodArt } from "@/components/food-art/food-art";
import { MealArt } from "@/components/food-art/meal-art";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { ButtonLink, Card, Chip, Row } from "@/components/ui";
import { ALLERGEN_LABELS, type Food, type Nutrition } from "@/lib/domain/types";
import {
  chokingGuidance,
  firstSafeAge,
  firstTasteGuidance,
  firstTasteSources,
  relatedRecipes,
  shortName,
  summaryLine,
  verdictRows,
} from "./_lib";

/**
 * FoodGuide (TT-19) — the presentational body of /foods/<id>. Pure props,
 * no hooks, no client runtime: everything the static page shows is computed
 * from the safety engine in _lib.ts at build time.
 */

const NUTRITION_LABELS: { key: keyof Nutrition; label: string }[] = [
  { key: "kcal", label: "kcal" },
  { key: "proteinG", label: "g protein" },
  { key: "carbG", label: "g carbs" },
  { key: "fatG", label: "g fat" },
  { key: "fiberG", label: "g fiber" },
  { key: "ironMg", label: "mg iron" },
  { key: "calciumMg", label: "mg calcium" },
  { key: "zincMg", label: "mg zinc" },
  { key: "vitCMg", label: "mg vitamin C" },
  { key: "vitDUg", label: "µg vitamin D" },
  { key: "vitAUg", label: "µg vitamin A" },
  { key: "omega3G", label: "g omega-3" },
];

export function FoodGuide({ food }: { food: Food }) {
  const rows = verdictRows(food);
  const shape = chokingGuidance(food);
  const firstTaste = firstTasteGuidance(food);
  const name = shortName(food.name);
  const recipes = relatedRecipes(food);

  return (
    <main id="main" className="flex flex-col gap-5">
      <section className="rounded-card border-2 border-line bg-paper p-5 shadow-card">
        <div className="flex items-start gap-4">
          <FoodArt id={food.id} size={64} className="shrink-0" title={food.name} />
          <div className="min-w-0">
            <h1 className="font-display text-[26px] font-extrabold leading-tight tracking-tight text-cocoa">
              Can baby eat {name.toLowerCase()}?
            </h1>
            <p className="mt-1 text-[15px] leading-relaxed text-cocoa-soft">{summaryLine(food)}</p>
          </div>
        </div>
        <div className="mt-4">
          <ButtonLink href="/onboarding">Get a plan for your baby</ButtonLink>
          <p className="mt-2 text-[12px] leading-relaxed text-cocoa-soft">
            Pip screens every meal for age, allergens and choking rules — and sets the table daily,
            free.
          </p>
        </div>
      </section>

      <section aria-labelledby="by-age-title">
        <h2 id="by-age-title" className="font-display text-[20px] font-bold tracking-tight text-cocoa">
          By age
        </h2>
        <Card className="mt-2 divide-y-2 divide-line p-0">
          {rows.map((row) => (
            <div key={row.ageMonths} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
              <span className="w-12 shrink-0 font-display text-[15px] font-extrabold text-cocoa">
                {row.ageMonths} mo
              </span>
              <VerdictChip verdict={row.verdict} />
              <span className="min-w-0 flex-1 text-[13px] leading-relaxed text-cocoa-soft">
                {row.message !== null ? (
                  <>
                    <span className={row.verdict === "safe" ? "" : "font-bold " + (row.verdict === "never" ? "text-berry-deep" : "text-butter-deep")}>
                      {row.message}
                    </span>
                    <BadgeRow sources={row.sources} />
                  </>
                ) : (
                  <>
                    Fine at this age
                    {row.ageMonths === firstSafeAge(food) ? (
                      <span> — from {food.minAgeMonths} months</span>
                    ) : null}
                  </>
                )}
              </span>
            </div>
          ))}
        </Card>
      </section>

      {shape !== null ? (
        <section aria-label="Safe shape">
          <Card tone="sky" className="p-4">
            <p className="text-[12px] font-extrabold uppercase tracking-wide text-sky-deep">Safe shape</p>
            <p className="mt-1 text-[14px] leading-relaxed text-cocoa">{shape}</p>
            <BadgeRow sources={["AAP"]} />
          </Card>
        </section>
      ) : null}

      {firstTaste !== null ? (
        <section aria-label="First taste">
          <Card tone="lilac" className="p-4">
            <p className="text-[12px] font-extrabold uppercase tracking-wide text-lilac-deep">
              First taste{food.allergenGroup ? " — " + ALLERGEN_LABELS[food.allergenGroup].toLowerCase() : ""}
            </p>
            <p className="mt-1 text-[14px] font-bold leading-relaxed text-cocoa">{firstTaste}</p>
            <BadgeRow sources={firstTasteSources(food)} />
            <p className="mt-1.5 text-[13px] leading-relaxed text-cocoa-soft">
              TinyTable watches the window for you and asks how it went — then keeps serving it
              2–3× a week once it goes well.
            </p>
          </Card>
        </section>
      ) : null}

      {nutritionChips(food).length > 0 ? (
        <section aria-labelledby="nutrition-title">
          <h2 id="nutrition-title" className="font-display text-[20px] font-bold tracking-tight text-cocoa">
            Nutrition
          </h2>
          <p className="mt-1 text-[12px] text-cocoa-faint">Per 100 g, cooked where applicable (USDA averages).</p>
          <Row className="mt-2" gap="gap-2">
            {nutritionChips(food).map((c) => (
              <Chip key={c} tone="paper">
                {c}
              </Chip>
            ))}
          </Row>
        </section>
      ) : null}

      {recipes.length > 0 ? (
        <section aria-labelledby="recipes-title">
          <h2 id="recipes-title" className="font-display text-[20px] font-bold tracking-tight text-cocoa">
            Recipes with {name.toLowerCase()}
          </h2>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {recipes.map((recipe) => (
              <Link
                key={recipe.id}
                href={"/recipes/" + recipe.id}
                className="block rounded-card focus-visible:outline-none"
              >
                <Card lift className="flex h-full items-center gap-3 p-3 transition-colors hover:border-line-strong">
                  <MealArt recipeId={recipe.id} size={56} className="shrink-0" />
                  <div className="min-w-0">
                    <p className="font-display text-[15px] font-bold leading-snug text-cocoa">{recipe.name}</p>
                    <p className="mt-0.5 text-[12px] text-cocoa-soft">
                      Stage {recipe.stage} · {recipe.prepMin + recipe.cookMin} min
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-label="Get the plan">
        <Card tone="peach" className="flex flex-col items-center gap-3 p-5 text-center sm:flex-row sm:text-left">
          <p className="min-w-0 flex-1 text-[14px] leading-relaxed text-cocoa">
            Get a plan for your baby — four meals a day, screened and explained, with a cook mode
            and a journal. Free, and no account needed.
          </p>
          <ButtonLink href="/onboarding" size="lg">
            Get a plan for your baby
          </ButtonLink>
        </Card>
      </section>
    </main>
  );
}

function VerdictChip({ verdict }: { verdict: "safe" | "not_yet" | "never" }) {
  if (verdict === "safe") return <Chip tone="mint">Safe</Chip>;
  if (verdict === "not_yet") return <Chip tone="butter">Not yet</Chip>;
  return <Chip tone="berry">Never</Chip>;
}

function BadgeRow({ sources }: { sources: SourceKey[] }) {
  if (sources.length === 0) return null;
  return (
    <span className="ml-1.5 inline-flex gap-1 align-middle">
      {sources.map((s) => (
        <SourceBadge key={s} source={s} />
      ))}
    </span>
  );
}

function num(v: number): string {
  return Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10);
}

function nutritionChips(food: Food): string[] {
  const out: string[] = [];
  for (const { key, label } of NUTRITION_LABELS) {
    const v = food.nutrition[key];
    if (v !== undefined) out.push(num(v) + " " + label);
  }
  return out;
}
