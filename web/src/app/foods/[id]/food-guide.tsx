import Link from "next/link";
import { monthsLabel } from "@/lib/format";
import { CheckCircleIcon, ClockCountdownIcon, MagnifyingGlassIcon, ProhibitIcon } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { Badge, ButtonLink, Callout, Dish, Panel, type BadgeTone } from "@/components/ds";
import { RecipeCard } from "@/components/explore/recipe-card";
import { answerFor } from "@/components/explore/lookup-engine";
import { CheckedAgainst } from "@/components/safety/checked-against";
import type { SourceKey } from "@/components/source-badge";
import { FOODS } from "@/data/foods";
import { ALLERGEN_LABELS, CATEGORY_LABELS, type Food, type Nutrition } from "@/lib/domain/types";
import {
  AGE_BANDS,
  chokingGuidance,
  firstSafeAge,
  firstTasteGuidance,
  firstTasteSources,
  relatedRecipes,
  shortName,
  summaryLine,
  verdictRows,
  type AgeRow,
  type BandVerdict,
} from "./_lib";

/**
 * FoodGuide (TT-19): the editorial body of /foods/<id>. Pure props, no
 * hooks, no client runtime: everything the static page shows is computed
 * from the safety engine in _lib.ts at build time, and engine strings render
 * verbatim in Callouts.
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

/** The guide speaks for a neutral 6-month-old: no avoid list, nothing tried yet. */
const NEUTRAL_6M = { ageMonths: 6, profile: { allergenAvoid: [] }, exposures: [] };

const VERDICT: Record<BandVerdict, { label: string; tone: BadgeTone; track: string; text: string }> = {
  safe: { label: "Safe", tone: "ok", track: "bg-ok", text: "text-ok" },
  not_yet: { label: "Not yet", tone: "info", track: "bg-info/45", text: "text-info" },
  never: { label: "Never", tone: "danger", track: "bg-danger", text: "text-danger" },
};

const VERDICT_ICON: Record<BandVerdict, ReactNode> = {
  safe: <CheckCircleIcon size={22} weight="fill" aria-hidden />,
  not_yet: <ClockCountdownIcon size={22} weight="fill" aria-hidden />,
  never: <ProhibitIcon size={22} weight="bold" aria-hidden />,
};

const VERDICT_ICON_SM: Record<BandVerdict, ReactNode> = {
  safe: <CheckCircleIcon size={13} weight="fill" aria-hidden />,
  not_yet: <ClockCountdownIcon size={13} weight="fill" aria-hidden />,
  never: <ProhibitIcon size={13} weight="bold" aria-hidden />,
};

interface AgeGroup {
  from: number;
  to: number;
  verdict: BandVerdict;
  /** The first band's engine message, verbatim (null when safe). */
  message: string | null;
  sources: SourceKey[];
}

/**
 * Merge neighbouring age bands with the same verdict into one row ("6 to 9
 * months: Not yet"), keeping the earliest band's engine sentence verbatim.
 */
function groupRows(rows: AgeRow[]): AgeGroup[] {
  const out: AgeGroup[] = [];
  for (const r of rows) {
    const last = out[out.length - 1];
    if (last && last.verdict === r.verdict) {
      last.to = r.ageMonths;
      continue;
    }
    out.push({ from: r.ageMonths, to: r.ageMonths, verdict: r.verdict, message: r.message, sources: r.sources });
  }
  return out;
}

export function FoodGuide({ food }: { food: Food }) {
  const rows = verdictRows(food);
  const shape = chokingGuidance(food);
  const firstTaste = firstTasteGuidance(food);
  const name = shortName(food.name);
  const recipes = relatedRecipes(food);
  const readyAt = firstSafeAge(food);
  const nutrition = nutritionStats(food);
  const groups = groupRows(rows);
  // The page verdict, said once. A true hazard (honey, salt, never-foods) is a
  // danger Callout with the rule verbatim; "too young for it yet" is a calm info line.
  const firstBlocked = rows[0].verdict !== "safe" && rows[0].message !== null ? rows[0] : null;
  const hazard = firstBlocked !== null && (readyAt === null || answerFor(food, NEUTRAL_6M).kind === "redline");
  const pageSources: SourceKey[] = [
    ...rows.flatMap((r) => r.sources),
    ...(shape !== null ? (["AAP"] as SourceKey[]) : []),
    ...firstTasteSources(food),
  ];
  const more = FOODS.filter((f) => f.category === food.category && f.id !== food.id).slice(0, 10);

  return (
    <main id="main" className="flex flex-col gap-12">
      {/* Hero: the question, the answer, the dish */}
      <section aria-labelledby="guide-title" className="grid items-center gap-6 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <p className="t-footnote text-fg-subtle">Food guide · {CATEGORY_LABELS[food.category]}</p>
          <h1 id="guide-title" className="t-display mt-2 max-w-[16ch] text-fg">
            Can baby eat {name.toLowerCase()}?
          </h1>
          {firstBlocked ? (
            // Blocked first, then when it opens up: the danger line leads.
            <>
              <Callout
                tone={hazard ? "danger" : "info"}
                className="mt-4 max-w-[46ch]"
                title={readyAt === null ? "Not for babies" : "Not before " + monthsLabel(readyAt)}
              >
                <span className="text-fg">
                  {hazard ? firstBlocked.message : "Usually offered from " + readyAt + " months, once babies are ready for it."}
                </span>
              </Callout>
              {readyAt !== null ? (
                <p className="t-headline mt-3 flex max-w-[34ch] items-start gap-2 text-ok">
                  <span className="mt-[3px] shrink-0">{VERDICT_ICON.safe}</span>
                  <span className="text-fg">{summaryLine(food)}</span>
                </p>
              ) : null}
            </>
          ) : (
            <p className="t-headline mt-3 flex max-w-[34ch] items-start gap-2 text-ok">
              <span className="mt-[3px] shrink-0">{VERDICT_ICON.safe}</span>
              <span className="text-fg">{summaryLine(food)}</span>
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-5">
            <div>
              <p className="t-footnote text-fg-subtle">{readyAt !== null ? "Ready from" : "Verdict"}</p>
              <p className="tabular mt-1 font-heading font-semibold leading-none tracking-tight text-fg">
                {readyAt !== null ? (
                  <>
                    <span className="text-[52px]">{readyAt}</span>
                    <span className="ml-1.5 text-[20px]">months</span>
                  </>
                ) : (
                  <span className="text-[30px]">Off the menu</span>
                )}
              </p>
            </div>
            <ButtonLink
              href={"/explore?q=" + encodeURIComponent(name)}
              variant="secondary"
              icon={<MagnifyingGlassIcon size={18} aria-hidden />}
            >
              Check it for your baby
            </ButtonLink>
          </div>
        </div>
        <div className="order-first flex justify-center sm:order-none">
          <Dish foodId={food.id} size={208} tone="neutral" title={food.name} />
        </div>
      </section>

      {/* Verdict by age, 6 to 24 months */}
      <section aria-labelledby="by-age-title">
        <h2 id="by-age-title" className="t-headline text-fg">
          By age
        </h2>
        <p className="t-footnote mt-0.5 text-fg-subtle">At each well-child checkup age.</p>
        <div aria-hidden className="mt-4 flex gap-1">
          {rows.map((row) => (
            <div key={row.ageMonths} className="flex-1">
              <div className={"h-2 rounded-full " + VERDICT[row.verdict].track} />
              <p className="t-caption tabular mt-1.5 text-fg-subtle">{row.ageMonths} mo</p>
            </div>
          ))}
        </div>
        <ol className="mt-4 divide-y divide-hairline overflow-hidden rounded-panel bg-surface shadow-raised">
          {groups.map((g) => (
            <li key={g.from} className="grid grid-cols-[88px_1fr] gap-3 px-4 py-4 md:grid-cols-[120px_1fr] md:px-5">
              <p className="tabular pt-0.5 font-heading text-[20px] font-semibold leading-tight text-fg">
                {g.from === g.to ? g.from : g.from + " to " + g.to}
                <span className="t-caption mt-0.5 block font-sans text-fg-subtle">months</span>
              </p>
              <div className="min-w-0">
                <Badge tone={VERDICT[g.verdict].tone} icon={VERDICT_ICON_SM[g.verdict]}>
                  {VERDICT[g.verdict].label}
                </Badge>
                {g.message !== null ? (
                  <p className="t-callout mt-1.5 text-fg-muted">
                    {g.verdict === "never" || readyAt === null ? "Not served to babies or toddlers." : "Wait until " + monthsLabel(readyAt) + "."}
                  </p>
                ) : (
                  <p className="t-callout mt-1.5 text-fg-muted">
                    {g.to === AGE_BANDS[AGE_BANDS.length - 1]
                      ? "Fine to serve from " + g.from + " months on" + (shape !== null ? ", in the safe shape below." : ".")
                      : "Fine to serve at " + (g.from === g.to ? g.from + " months." : g.from + " to " + g.to + " months.")}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      {shape !== null || firstTaste !== null ? (
        <section aria-label="How to serve it" className="grid gap-3 sm:grid-cols-2">
          {shape !== null ? (
            <Callout tone="warn" title="Safe shape">
              <span className="text-fg">{shape}</span>
            </Callout>
          ) : null}
          {firstTaste !== null ? (
            <Callout
              tone="info"
              title={"First taste" + (food.allergenGroup ? ": " + ALLERGEN_LABELS[food.allergenGroup].toLowerCase() : "")}
            >
              <span className="font-semibold text-fg">{firstTaste}</span>
              <span className="mt-2 block">
                TinyTable watches the window for you and asks how it went, then keeps serving it 2 to 3 times a week once it
                goes well.
              </span>
            </Callout>
          ) : null}
        </section>
      ) : null}

      {nutrition.length > 0 ? (
        <section aria-labelledby="nutrition-title">
          <h2 id="nutrition-title" className="t-headline text-fg">
            Nutrition
          </h2>
          <p className="t-footnote mt-0.5 text-fg-subtle">Per 100 g, cooked where applicable (USDA averages).</p>
          <dl className="mt-4 grid grid-cols-3 gap-x-4 gap-y-5 rounded-panel bg-surface p-4 shadow-raised sm:grid-cols-4 md:p-5">
            {nutrition.map((n) => (
              <div key={n.label} className="min-w-0">
                <dt className="t-footnote text-fg-subtle">{n.label}</dt>
                <dd className="tabular mt-1 font-heading text-[22px] font-semibold leading-none text-fg">
                  {n.value}
                  <span className="ml-0.5 text-[13px] font-medium text-fg-muted">{n.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {recipes.length > 0 ? (
        <section aria-labelledby="recipes-title">
          <h2 id="recipes-title" className="t-headline text-fg">
            Recipes with {name.toLowerCase()}
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {recipes.map((recipe) => (
              <li key={recipe.id}>
                <RecipeCard recipe={recipe} verdict={null} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <CheckedAgainst sources={pageSources.length > 0 ? pageSources : ["AAP"]} className="-mt-6" />

      <Panel tone="brand" as="section" aria-label="Get the plan" className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="t-headline text-brand-fg">Four meals a day, screened and explained.</p>
          <p className="t-callout mt-1.5 max-w-[44ch] text-brand-fg">
            Get a plan for your baby, with a cook mode and a journal. Free, and no account needed.
          </p>
        </div>
        <ButtonLink href="/onboarding" size="lg" className="shrink-0">
          Get a plan for your baby
        </ButtonLink>
      </Panel>

      {more.length > 0 ? (
        <nav aria-labelledby="more-title">
          <h2 id="more-title" className="t-body-strong text-fg">
            More {CATEGORY_LABELS[food.category].toLowerCase()} guides
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {more.map((f) => (
              <li key={f.id}>
                <Link
                  href={"/foods/" + f.id}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface py-1 pl-1.5 pr-4 text-[14px] font-semibold text-fg ring-1 ring-inset ring-hairline-strong transition-colors hover:bg-sunken/60"
                >
                  <Dish foodId={f.id} size={32} halo={false} />
                  {shortName(f.name)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </main>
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
    out.push({ label: rest.length > 0 ? capitalize(rest.join(" ")) : "Energy", value: num(v), unit });
  }
  return out;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
