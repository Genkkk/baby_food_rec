import { FoodArt } from "@/components/food-art/food-art";
import { RecipeCard } from "@/components/explore/recipe-card";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { ButtonLink, Chip, Plate } from "@/components/ui";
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

const VERDICT_STYLE = {
  safe: { node: "bg-mint-deep", track: "bg-mint", field: "bg-mint-soft" },
  not_yet: { node: "bg-butter-deep", track: "bg-butter", field: "bg-butter-soft" },
  never: { node: "bg-berry", track: "bg-berry", field: "bg-berry-soft" },
} as const;

export function FoodGuide({ food }: { food: Food }) {
  const rows = verdictRows(food);
  const shape = chokingGuidance(food);
  const firstTaste = firstTasteGuidance(food);
  const name = shortName(food.name);
  const recipes = relatedRecipes(food);
  const readyAt = firstSafeAge(food);
  const nutrition = nutritionStats(food);
  const heroField = rows.some((r) => r.verdict === "never")
    ? "bg-berry-soft"
    : readyAt !== null && readyAt <= 6
      ? "bg-mint-soft"
      : "bg-butter-soft";

  return (
    <main id="main" className="flex flex-col gap-10">
      {/* Hero: a placemat, one big plate, the question set large */}
      <section className={"relative isolate overflow-hidden rounded-[32px] px-5 pb-6 pt-6 sm:px-8 sm:pb-8 " + heroField}>
        <Plate size={200} tone="paper" className="absolute -right-12 -top-10 -z-10 sm:right-8 sm:top-1/2 sm:-translate-y-1/2">
          <FoodArt id={food.id} size={146} title={food.name} />
        </Plate>
        <p className="kicker text-cocoa-soft">Food guide</p>
        <h1 className="mt-24 max-w-[15ch] font-display text-[40px] font-extrabold leading-[1.02] text-cocoa sm:mt-2 sm:text-[48px]">
          Can baby eat {name.toLowerCase()}?
        </h1>
        <p className="mt-3 max-w-[42ch] text-[17px] leading-relaxed text-cocoa-soft">{summaryLine(food)}</p>

        <div className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-4">
          <div>
            <p className="kicker text-cocoa-faint">{readyAt !== null ? "Ready from" : "Verdict"}</p>
            <p className="nums mt-1 font-display font-extrabold leading-none text-cocoa">
              {readyAt !== null ? (
                <>
                  <span className="text-[56px]">{readyAt}</span>
                  <span className="ml-1 text-[20px]">months</span>
                </>
              ) : (
                <span className="text-[32px]">Off the menu</span>
              )}
            </p>
          </div>
          <div className="min-w-0 flex-1 basis-56">
            <ButtonLink href="/onboarding" variant="ink" full>
              Get a plan for your baby
            </ButtonLink>
          </div>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-cocoa-soft">
          Pip screens every meal for age, allergens and choking rules — and sets the table daily,
          free.
        </p>
      </section>

      {/* Verdict by age: a timeline from 6 to 24 months */}
      <section aria-labelledby="by-age-title">
        <ArticleHead id="by-age-title">By age</ArticleHead>
        {/* at-a-glance track */}
        <div aria-hidden className="mb-5 flex gap-1">
          {rows.map((row) => (
            <div key={row.ageMonths} className="flex-1">
              <div className={"h-2 rounded-full " + VERDICT_STYLE[row.verdict].track} />
              <p className="nums mt-1.5 text-[12px] font-bold text-cocoa-soft">{row.ageMonths}m</p>
            </div>
          ))}
        </div>
        <ol className="relative">
          {rows.map((row, i) => (
            <li key={row.ageMonths} className="relative grid grid-cols-[56px_20px_1fr] gap-x-3 pb-6 last:pb-0">
              <span className="nums pt-0.5 text-right font-display text-[22px] font-extrabold leading-none text-cocoa">
                {row.ageMonths}
                <span className="block text-[12px] font-bold text-cocoa-faint">months</span>
              </span>
              <span className="relative flex justify-center">
                {i < rows.length - 1 ? (
                  <span aria-hidden className="absolute bottom-[-4px] top-5 w-0.5 rounded-full bg-line-strong" />
                ) : null}
                <span aria-hidden className={"relative mt-1 h-4 w-4 rounded-full ring-4 ring-cream " + VERDICT_STYLE[row.verdict].node} />
              </span>
              <div className="min-w-0">
                <VerdictChip verdict={row.verdict} />
                <p className="mt-1.5 text-[15px] leading-relaxed text-cocoa-soft">
                  {row.message !== null ? (
                    <>
                      <span
                        className={
                          row.verdict === "safe"
                            ? ""
                            : "font-bold " + (row.verdict === "never" ? "text-berry-deep" : "text-butter-deep")
                        }
                      >
                        {row.message}
                      </span>
                      <BadgeRow sources={row.sources} />
                    </>
                  ) : (
                    <>
                      Fine at this age
                      {row.ageMonths === readyAt ? <span> — from {food.minAgeMonths} months</span> : null}
                    </>
                  )}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {shape !== null || firstTaste !== null ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {shape !== null ? (
            <section aria-label="Safe shape" className="rounded-card bg-sky-soft p-5">
              <p className="kicker text-sky-deep">Safe shape</p>
              <p className="mt-2 text-[16px] leading-relaxed text-cocoa">{shape}</p>
              <BadgeRow sources={["AAP"]} block />
            </section>
          ) : null}

          {firstTaste !== null ? (
            <section aria-label="First taste" className="rounded-card bg-lilac-soft p-5">
              <p className="kicker text-lilac-deep">
                First taste{food.allergenGroup ? " — " + ALLERGEN_LABELS[food.allergenGroup].toLowerCase() : ""}
              </p>
              <p className="mt-2 text-[16px] font-bold leading-relaxed text-cocoa">{firstTaste}</p>
              <BadgeRow sources={firstTasteSources(food)} block />
              <p className="mt-2 text-[14px] leading-relaxed text-cocoa-soft">
                TinyTable watches the window for you and asks how it went — then keeps serving it
                2–3× a week once it goes well.
              </p>
            </section>
          ) : null}
        </div>
      ) : null}

      {nutrition.length > 0 ? (
        <section aria-labelledby="nutrition-title">
          <ArticleHead id="nutrition-title">
            Nutrition
          </ArticleHead>
          <p className="-mt-1 mb-3 text-[13px] text-cocoa-faint">Per 100 g, cooked where applicable (USDA averages).</p>
          <dl className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {nutrition.map((n) => (
              <div key={n.label} className="rounded-2xl bg-paper px-3 py-3 shadow-card">
                <dt className="text-[12px] font-bold leading-tight text-cocoa-faint">{n.label}</dt>
                <dd className="nums mt-1 font-display text-[22px] font-bold leading-none text-cocoa">
                  {n.value}
                  <span className="ml-0.5 text-[12px] font-semibold text-cocoa-soft">{n.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {recipes.length > 0 ? (
        <section aria-labelledby="recipes-title">
          <ArticleHead id="recipes-title">Recipes with {name.toLowerCase()}</ArticleHead>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {recipes.map((recipe) => (
              <li key={recipe.id}>
                <RecipeCard recipe={recipe} verdict={null} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="Get the plan" className="theme-ink relative isolate overflow-hidden rounded-[32px] px-6 py-8">
        <Plate size={150} tone="peach" className="absolute -bottom-12 -right-10 -z-10 opacity-90">
          <FoodArt id={food.id} size={100} />
        </Plate>
        <p className="kicker text-butter">Free · no account needed</p>
        <p className="mt-2 max-w-[24ch] font-display text-[26px] font-extrabold leading-[1.1] text-cream">
          Four meals a day, screened and explained.
        </p>
        <p className="mt-2 max-w-[38ch] text-[15px] leading-relaxed text-cream/75">
          Get a plan for your baby, with a cook mode and a journal. Free, and no account needed.
        </p>
        <div className="mt-5">
          <ButtonLink href="/onboarding" size="lg">
            Get a plan for your baby
          </ButtonLink>
        </div>
      </section>
    </main>
  );
}

function ArticleHead({ id, kicker, children }: { id: string; kicker?: string; children: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3 border-b-2 border-cocoa pb-2">
      <h2 id={id} className="font-display text-[26px] font-extrabold leading-none text-cocoa">
        {children}
      </h2>
      {kicker ? <p className="kicker text-cocoa-faint">{kicker}</p> : null}
    </div>
  );
}

function VerdictChip({ verdict }: { verdict: "safe" | "not_yet" | "never" }) {
  if (verdict === "safe") return <Chip tone="mint">Safe</Chip>;
  if (verdict === "not_yet") return <Chip tone="butter">Not yet</Chip>;
  return <Chip tone="berry">Never</Chip>;
}

function BadgeRow({ sources, block = false }: { sources: SourceKey[]; block?: boolean }) {
  if (sources.length === 0) return null;
  return (
    <span className={block ? "mt-2 flex flex-wrap gap-1" : "ml-1.5 inline-flex gap-1 align-middle"}>
      {sources.map((s) => (
        <SourceBadge key={s} source={s} />
      ))}
    </span>
  );
}

function num(v: number): string {
  return Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10);
}

function nutritionStats(food: Food): { label: string; value: string; unit: string }[] {
  const out: { label: string; value: string; unit: string }[] = [];
  for (const { key, label } of NUTRITION_LABELS) {
    const v = food.nutrition[key];
    if (v === undefined) continue;
    const [unit, ...rest] = label.split(" ");
    out.push({ label: rest.length > 0 ? rest.join(" ") : "Energy", value: num(v), unit });
  }
  return out;
}
