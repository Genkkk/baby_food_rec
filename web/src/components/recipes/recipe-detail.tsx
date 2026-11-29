"use client";

/**
 * RecipeDetail (/recipes/[id]): everything in the data, read-only. A hero
 * Dish with the recipe's published source right under the title ("From NHS
 * …", linked, plus "Also in…"), one facts row (time, age, portions), the
 * safety check (engine strings verbatim in Callouts: danger only for true
 * hazards, "not yet" is info, a clear check is ok) with one plain source
 * line, Start cooking / Add to today / Favorite / Print, then ingredients
 * with units, method, storage safety, tips, related recipes and a Source
 * section. Unknown id is a teaching empty state, never a dead end.
 */

import { ArrowSquareOutIcon, BookOpenTextIcon, CaretLeftIcon, CookingPotIcon, ForkKnifeIcon, PrinterIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Button,
  ButtonLink,
  Callout,
  Dish,
  EmptyState,
  List,
  ListItem,
  Panel,
  Section,
  SectionHeader,
  Segmented,
} from "@/components/ds";
import {
  FOOD_INDEX,
  sourcesForCode,
  sourcesForWarning,
  verdictMessages,
} from "@/components/explore/lookup-engine";
import { splitName } from "@/components/explore/display";
import { RecipeCard, slotToneFor } from "@/components/explore/recipe-card";
import { CheckedAgainst } from "@/components/safety/checked-against";
import type { SourceKey } from "@/components/source-badge";
import { RECIPES } from "@/data/recipes";
import { useApp } from "@/lib/app-state";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { TEXTURE_LABELS, type Nutrition, type Recipe } from "@/lib/domain/types";
import { amountIn } from "@/components/recipes/amount";
import { track } from "@/lib/track";
import { AddToToday } from "./add-to-today";
import { ingredientLine, isStorageTip, legacySourceNote, recipeAlsoIn, recipeSource, timeStated, type RecipeSourceInfo } from "./recipe-source";
import { FavouriteButton } from "./favourite-button";

export function RecipeDetail() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const recipe = RECIPES.find((r) => r.id === id) ?? null;

  if (!recipe) {
    return (
      <EmptyState
        art={<Dish size={96} />}
        title="Recipe not found"
        body="This one may have been renamed or is still in the kitchen. The library has plenty more."
        action={<ButtonLink href="/explore">Back to recipes</ButtonLink>}
      />
    );
  }

  return <RecipeBody recipe={recipe} />;
}

function RecipeBody({ recipe }: { recipe: Recipe }) {
  const { state } = useApp();
  const profile = state.profile;
  const [units, setUnits] = useState<"us" | "metric">(profile?.units ?? "us");

  useEffect(() => {
    track("recipe_viewed");
  }, [recipe.id]);

  const verdict = useMemo(() => {
    if (!profile) return null;
    return checkRecipe(recipe, FOOD_INDEX, {
      ageMonths: ageInMonths(profile.birthDate),
      profile: { allergenAvoid: profile.allergenAvoid },
      exposures: state.exposures,
    });
  }, [recipe, profile, state.exposures]);

  const totalMin = recipe.prepMin + recipe.cookMin;
  const hasTime = timeStated(recipe);
  const source = recipeSource(recipe);
  const alsoIn = recipeAlsoIn(recipe);
  const legacyNote = legacySourceNote(recipe);
  const storageTips = (recipe.tips ?? []).filter(isStorageTip);
  const otherTips = (recipe.tips ?? []).filter((t) => !isStorageTip(t));
  const nutrition = nutritionStats(recipe);
  const allIssues = verdict ? verdictMessages(verdict) : [];
  // Red is for true hazards (redlines, avoid list, choking); "too young for it" is a calm "not yet".
  const hazards = allIssues.filter((i) => !AGE_CODES.has(i.code));
  const notYet = allIssues.filter((i) => AGE_CODES.has(i.code));
  const warnings = verdict ? verdict.warnings : [];
  const safetySources: SourceKey[] = [
    ...allIssues.flatMap((i) => sourcesForCode(i.code)),
    ...warnings.flatMap((w) => sourcesForWarning(w)),
  ];
  const ageMonths = profile ? ageInMonths(profile.birthDate) : null;
  const babyName = profile?.name?.trim() || "your baby";
  const servings = recipe.servingsPerBatch ?? 1;
  const foldNutrition = nutrition.length === 1;
  const related = relatedTo(recipe);
  const cookHref = "/cook/" + recipe.id + "?back=" + encodeURIComponent("/recipes/" + recipe.id);

  return (
    <article className="pb-4">
      {/* Top bar: back to Foods, print */}
      <div className="-mx-2 flex items-center justify-between print:hidden">
        <Link
          href="/explore"
          className="t-callout inline-flex min-h-11 items-center gap-1 rounded-full pl-1.5 pr-3 font-semibold text-fg-muted transition-colors hover:bg-fg/[0.05] hover:text-fg"
        >
          <CaretLeftIcon size={18} weight="bold" aria-hidden />
          Foods
        </Link>
        <Button
          variant="plain"
          size="sm"
          icon={<PrinterIcon size={18} aria-hidden />}
          onClick={() => {
            track("print", { what: "recipe" });
            window.print();
          }}
        >
          Print
        </Button>
      </div>

      {/* Hero: the Dish, the name, the verdict */}
      <header className="mt-2 flex flex-col items-center text-center sm:flex-row sm:items-center sm:gap-8 sm:text-left">
        <Dish recipeId={recipe.id} tone={slotToneFor(recipe)} size={184} title={recipe.name} />
        <div className="mt-5 min-w-0 sm:mt-0">
          <p className="t-footnote text-fg-subtle">{TEXTURE_LABELS[recipe.texture]}</p>
          <h1 className="t-title mt-1 text-fg md:text-[2rem]">{recipe.name}</h1>
          {source ? (
            <p className="t-callout mt-2 text-fg-muted">
              From{" "}
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand-fg underline decoration-brand-fg/30 underline-offset-2 hover:decoration-current"
              >
                {source.publisher}
                <ArrowSquareOutIcon size={14} className="ml-0.5 inline align-[-2px]" aria-hidden />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              {alsoIn.length > 0 ? (
                <span className="block t-footnote mt-0.5 text-fg-subtle">
                  Also in{" "}
                  {alsoIn.map((a, i) => (
                    <span key={a.url}>
                      {i > 0 ? (i === alsoIn.length - 1 ? " and " : ", ") : null}
                      <a href={a.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-fg-muted underline underline-offset-2">
                        {a.publisher}
                      </a>
                    </span>
                  ))}
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
      </header>

      {/* Facts */}
      {/* Facts: only what the source states (unknown portions are left out, not "Not stated"). */}
      <dl
        className="mt-6 grid divide-x divide-hairline rounded-panel bg-surface py-4 shadow-raised"
        style={{ gridTemplateColumns: "repeat(" + (2 + (recipe.servingsPerBatch ? 1 : 0) + (foldNutrition ? 1 : 0)) + ", minmax(0, 1fr))" }}
      >
        {hasTime ? <Fact label="Total time" value={totalMin} unit="min" /> : <Fact label="Time" value="Not stated" small />}
        <Fact label="Age" value={recipe.minAgeMonths} unit="mo+" />
        {recipe.servingsPerBatch ? <Fact label="Portions" value={servings} /> : null}
        {foldNutrition ? <Fact label={nutrition[0].name} value={nutrition[0].value} unit={nutrition[0].unit} /> : null}
      </dl>

      {/* Safety: the engine speaks verbatim; one plain source line for the section */}
      <Section aria-label="Safety check" className="mt-5 flex flex-col gap-2.5 md:mt-6">
        {verdict === null ? (
          <Callout
            tone="info"
            title="Get a personal safety check"
            action={
              <ButtonLink href="/onboarding" variant="secondary" size="sm">
                Add birthday
              </ButtonLink>
            }
          >
            Add your baby&rsquo;s birthday and every recipe is screened for age, allergens and choking rules.
          </Callout>
        ) : allIssues.length === 0 && warnings.length === 0 ? (
          <Callout tone="safe">
            Fine for {babyName} at {ageMonths} months. Screened for age, allergens and choking rules.
          </Callout>
        ) : (
          <>
            {hazards.length > 0 ? (
              <Callout tone="danger" title={"Not for " + babyName + " right now"}>
                <ul className="space-y-1.5">
                  {hazards.map(({ code, message }) => (
                    <li key={code + message} className="text-fg">
                      {message}
                    </li>
                  ))}
                </ul>
              </Callout>
            ) : null}
            {notYet.length > 0 ? (
              <Callout tone="info" title="Not yet">
                <ul className="space-y-1.5">
                  {notYet.map(({ code, message }) => (
                    <li key={code + message} className="text-fg">
                      {message}
                    </li>
                  ))}
                </ul>
              </Callout>
            ) : null}
            {warnings.map((warning) => (
              <Callout key={warning} tone="warn">
                <span className="text-fg">{warning}</span>
              </Callout>
            ))}
          </>
        )}
        {verdict !== null ? <CheckedAgainst sources={safetySources.length > 0 ? safetySources : ["AAP"]} className="px-1" /> : null}
      </Section>

      {/* Actions: one primary */}
      <div className="mt-5 grid grid-cols-2 gap-2.5 print:hidden sm:grid-cols-[1.5fr_1fr_1fr]">
        <ButtonLink href={cookHref} size="lg" block className="col-span-2 sm:col-span-1" icon={<CookingPotIcon size={20} weight="bold" aria-hidden />}>
          Start cooking
        </ButtonLink>
        <AddToToday recipe={recipe} />
        <FavouriteButton recipeId={recipe.id} block />
      </div>

      <Section aria-labelledby="ingredients-title" className="scroll-mt-24">
        <div className="mb-3 flex items-end justify-between gap-3">
          <SectionHeader
            id="ingredients-title"
            title="Ingredients"
            description={recipe.ingredients.length === 1 ? "1 thing" : recipe.ingredients.length + " things"}
            className="mb-0"
          />
          <Segmented
            label="Units"
            block={false}
            value={units}
            onChange={setUnits}
            options={[
              { value: "us", label: "US" },
              { value: "metric", label: "Metric" },
            ]}
          />
        </div>
        <List label="Ingredients">
          {recipe.ingredients.map((ing) => {
            const food = FOOD_INDEX.get(ing.foodId);
            return (
              <ListItem
                key={ing.foodId}
                leading={<Dish foodId={ing.foodId} size={44} />}
                title={ingredientLine(ing, food?.name)}
                subtitle={<span className="tabular">{amountIn(ing, units)}</span>}
              />
            );
          })}
        </List>
      </Section>

      <Section aria-labelledby="steps-title">
        <SectionHeader
          id="steps-title"
          title="Method"
          description={
            (hasTime ? recipe.prepMin + " min prep, " + recipe.cookMin + " min cook · " : "") +
            (recipe.steps.length === 1 ? "1 step" : recipe.steps.length + " steps")
          }
        />
        <ol className="flex flex-col gap-4">
          {recipe.steps.map((step, i) => (
            <li key={i} className="flex gap-3.5">
              <span
                aria-hidden
                className="tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft font-heading text-[15px] font-semibold text-brand-fg"
              >
                {i + 1}
              </span>
              <p className="t-body pt-0.5 text-fg">
                <span className="sr-only">Step {i + 1}: </span>
                {step}
              </p>
            </li>
          ))}
        </ol>
      </Section>

      {storageTips.length > 0 ? (
        <Section aria-label="Storing it safely" className="mt-6 md:mt-6">
          <Callout tone="warn" title="Storing it safely">
            <ul className="space-y-1.5">
              {storageTips.map((tip) => (
                <li key={tip} className="text-fg">
                  {tip}
                </li>
              ))}
            </ul>
          </Callout>
        </Section>
      ) : null}

      {otherTips.length > 0 ? (
        <Section aria-labelledby="tips-title">
          <Panel tone="sunken">
            <h2 id="tips-title" className="t-headline text-fg">
              Tips
            </h2>
            <ul className="mt-3 space-y-2.5">
              {otherTips.map((tip, i) => (
                <li key={i} className="t-callout flex items-start gap-3 text-fg">
                  <ForkKnifeIcon size={16} className="mt-[3px] shrink-0 text-fg-subtle" aria-hidden />
                  {tip}
                </li>
              ))}
            </ul>
          </Panel>
        </Section>
      ) : null}

      {nutrition.length > 1 ? (
        <Section aria-labelledby="nutrition-title">
          <SectionHeader id="nutrition-title" title="Nutrition" description="Per serving" />
          <dl className="grid grid-cols-3 gap-x-4 gap-y-5 rounded-panel bg-surface p-4 shadow-raised sm:grid-cols-5 md:p-5">
            {nutrition.map((n) => (
              <div key={n.key} className="min-w-0">
                <dt className="t-footnote text-fg-subtle">{n.name}</dt>
                <dd className="tabular mt-1 font-heading text-[22px] font-semibold leading-none text-fg">
                  {n.value}
                  <span className="ml-0.5 text-[13px] font-medium text-fg-muted">{n.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
        </Section>
      ) : null}

      {related.length > 0 ? (
        <Section aria-labelledby="related-title" className="print:hidden">
          <SectionHeader id="related-title" title="More like this" />
          <ul className="grid grid-cols-2 gap-3">
            {related.map((r) => (
              <li key={r.id}>
                <RecipeCard recipe={r} verdict={null} />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {source || legacyNote ? (
        <Section aria-labelledby="source-title">
          <SectionHeader id="source-title" title="Source" />
          <Panel className="flex gap-3">
            <BookOpenTextIcon size={22} className="mt-0.5 shrink-0 text-fg-subtle" aria-hidden />
            <div className="min-w-0 space-y-2">
              {source ? <SourceRow s={source} /> : null}
              {alsoIn.map((a) => (
                <p key={a.url} className="t-footnote text-fg-muted">
                  Also in{" "}
                  <a href={a.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-fg underline underline-offset-2">
                    {a.publisher}
                    {a.title ? ", " + a.title : ""}
                  </a>
                  {a.stage ? " (" + a.stage + ")" : ""}
                </p>
              ))}
              {legacyNote ? <p className="t-footnote text-fg-muted">{legacyNote}</p> : null}
              <p className="t-footnote text-fg-subtle">Tips are paraphrased from the source. Safety checks are TinyTable&rsquo;s own.</p>
            </div>
          </Panel>
        </Section>
      ) : null}
    </article>
  );
}

/** Age-only blocks: a calm "not yet", never red. */
const AGE_CODES = new Set(["food_under_min_age", "recipe_age_out_of_range"]);

function SourceRow({ s }: { s: RecipeSourceInfo }) {
  const accessed = s.accessed ? formatAccessed(s.accessed) : null;
  return (
    <div>
      <p className="t-body-strong text-fg">{s.publisher}</p>
      <a
        href={s.url}
        target="_blank"
        rel="noopener noreferrer"
        className="t-callout inline-flex min-h-11 items-center gap-1 font-semibold text-brand-fg underline decoration-brand-fg/30 underline-offset-2 hover:decoration-current"
      >
        {s.title || "View the original recipe"}
        <ArrowSquareOutIcon size={14} aria-hidden />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      {s.page || accessed ? (
        <p className="t-footnote text-fg-subtle">
          {[s.page ? "Page " + s.page : null, accessed ? "Accessed " + accessed : null].filter(Boolean).join(" · ")}
        </p>
      ) : null}
    </div>
  );
}

function formatAccessed(iso: string): string {
  const d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/** One fact: a big number with its unit, a short label underneath. */
function Fact({ label, value, unit, small = false }: { label: string; value: string | number; unit?: string; small?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col-reverse items-center px-2 text-center">
      <dt className="t-caption mt-1 text-balance text-fg-subtle">{label}</dt>
      <dd className={"tabular whitespace-nowrap font-heading font-semibold leading-none text-fg " + (small ? "text-[17px]" : "text-[22px]")}>
        {value}
        {unit ? <span className="ml-0.5 text-[13px] font-medium text-fg-muted">{unit}</span> : null}
      </dd>
    </div>
  );
}

const STAPLE_CATEGORIES = new Set(["fat_oil", "herb_spice", "pantry"]);

/** Up to 4 recipes sharing a main ingredient (first two non-staples), data order. */
function relatedTo(recipe: Recipe): Recipe[] {
  const keys = recipe.ingredients
    .map((i) => i.foodId)
    .filter((id) => !STAPLE_CATEGORIES.has(FOOD_INDEX.get(id)?.category ?? ""))
    .slice(0, 2);
  const seen = new Set([splitName(recipe.name).main.toLowerCase()]);
  const out: Recipe[] = [];
  for (const r of RECIPES) {
    if (r.id === recipe.id || !r.ingredients.some((i) => keys.includes(i.foodId))) continue;
    // Two recipes can share a display name (a puree and its finger-food twin): show one.
    const key = splitName(r.name).main.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
    if (out.length === 4) break;
  }
  return out;
}

function num(v: number): string {
  return Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10);
}

/** kcal, protein, iron, calcium, omega-3: only the fields present. */
function nutritionStats(recipe: Recipe): { key: string; name: string; value: string; unit: string }[] {
  const n: Partial<Nutrition> = recipe.nutritionPerServing;
  const out: { key: string; name: string; value: string; unit: string }[] = [];
  const add = (key: string, name: string, v: number | undefined, unit: string) => {
    if (v !== undefined) out.push({ key, name, value: num(v), unit });
  };
  add("kcal", "Energy", n.kcal, "kcal");
  add("protein", "Protein", n.proteinG, "g");
  add("iron", "Iron", n.ironMg, "mg");
  add("calcium", "Calcium", n.calciumMg, "mg");
  add("omega3", "Omega-3", n.omega3G, "g");
  return out;
}
