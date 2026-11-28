"use client";

/**
 * RecipeDetail (/recipes/[id]) — everything in the data, read-only (§4.5):
 * hero with the personal verdict (engine strings verbatim + source
 * badges), Cook this, favourite (Pro) and "Add to today's table", then
 * ingredients (both units), steps, tips, nutrition chips and the source
 * note. Unknown id → a teaching empty state, never a dead end.
 */

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { ChevronLeft, CookingPot } from "lucide-react";
import { RECIPES } from "@/data/recipes";
import { FoodArt } from "@/components/food-art/food-art";
import { MealArt } from "@/components/food-art/meal-art";
import {
  FOOD_INDEX,
  sourcesForCode,
  sourcesForText,
  sourcesForWarning,
  verdictMessages,
} from "@/components/explore/lookup-engine";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { SafetyChip } from "@/components/safety/safety-chip";
import { Button, ButtonLink, EmptyState, Plate } from "@/components/ui";
import { slotFieldFor } from "@/components/explore/recipe-card";
import { useApp } from "@/lib/app-state";
import { amountFor } from "@/lib/format";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { TEXTURE_LABELS, type Nutrition, type Recipe } from "@/lib/domain/types";
import { AddToToday } from "./add-to-today";
import { FavouriteButton } from "./favourite-button";

export function RecipeDetail() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const recipe = RECIPES.find((r) => r.id === id) ?? null;

  if (!recipe) {
    return (
      <EmptyState
        title="Recipe not found"
        body="This one may have been renamed or is still in the kitchen. The library has plenty more."
        action={
          <ButtonLink href="/explore">Back to the library</ButtonLink>
        }
      />
    );
  }

  return <RecipeBody recipe={recipe} />;
}

function RecipeBody({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const { state } = useApp();
  const profile = state.profile;

  const verdict = useMemo(() => {
    if (!profile) return null;
    return checkRecipe(recipe, FOOD_INDEX, {
      ageMonths: ageInMonths(profile.birthDate),
      profile: { allergenAvoid: profile.allergenAvoid },
      exposures: state.exposures,
    });
  }, [recipe, profile, state.exposures]);

  const totalMin = recipe.prepMin + recipe.cookMin;
  const nutrition = nutritionStats(recipe);
  const { field, plate } = slotFieldFor(recipe);
  const issues = verdict ? verdictMessages(verdict) : [];
  const warnings = verdict ? verdict.warnings : [];

  return (
    <article className="flex flex-col gap-8 pb-4">
      {/* Placemat hero: the recipe's meal colour, one big plate */}
      <header className={"relative isolate overflow-hidden rounded-[32px] px-5 pb-6 pt-4 " + field}>
        <div className="flex items-center justify-between">
          <Link
            href="/explore"
            className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pl-1 pr-3 text-[14px] font-bold text-cocoa-soft no-underline transition-colors hover:bg-cocoa/[0.06] hover:text-cocoa"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden />
            Library
          </Link>
          <FavouriteButton recipeId={recipe.id} />
        </div>
        <Plate size={236} tone={plate} className="absolute -right-16 top-14 -z-10 sm:right-6 sm:top-8">
          <MealArt recipeId={recipe.id} size={180} />
        </Plate>
        <div className="mt-28 max-w-[78%] sm:mt-10 sm:max-w-[60%]">
          <p className="kicker text-cocoa-soft">
            Stage {recipe.stage} · {TEXTURE_LABELS[recipe.texture]}
          </p>
          <h1 className="mt-1.5 font-display text-[32px] font-extrabold leading-[1.04] text-cocoa">{recipe.name}</h1>
          {verdict ? (
            <div className="mt-3">
              <SafetyChip verdict={verdict} />
            </div>
          ) : null}
        </div>
      </header>

      {/* Facts: one clean stat row */}
      <dl className="-mt-2 grid grid-cols-3 divide-x divide-line">
        <Stat label="Total" value={String(totalMin)} unit="min" sub={"prep " + recipe.prepMin + " · cook " + recipe.cookMin} />
        <Stat label="From" value={String(recipe.minAgeMonths)} unit="mo" sub={"up to " + recipe.maxAgeMonths + " months"} />
        <Stat
          label="Makes"
          value={String(recipe.servingsPerBatch ?? 1)}
          unit={recipe.servingsPerBatch ? "portions" : "serving"}
          sub={nutrition.find((n) => n.key === "iron")?.label ?? undefined}
        />
      </dl>

      {/* Safety: the engine speaks verbatim, sources beside every line */}
      {verdict === null ? (
        <section aria-label="Safety check" className="rounded-card bg-cream-deep/70 p-4">
          <p className="text-[14px] leading-relaxed text-cocoa-soft">
            Add your baby&rsquo;s birthday and I&rsquo;ll screen this recipe for age, allergens and
            choking rules.{" "}
            <Link href="/onboarding" className="font-bold text-peach-deep underline underline-offset-2">
              Add birthday
            </Link>
          </p>
        </section>
      ) : issues.length > 0 || warnings.length > 0 ? (
        <section aria-labelledby="safety-title" className="overflow-hidden rounded-card bg-paper shadow-card">
          <h2 id="safety-title" className="kicker px-5 pt-4 text-cocoa-faint">
            Safety check
          </h2>
          <ul className="divide-y divide-line">
            {issues.map(({ code, message }) => (
              <li key={code + message} className="flex gap-3 px-5 py-3.5">
                <span aria-hidden className="mt-2 h-2 w-2 shrink-0 rounded-full bg-berry" />
                <p className="text-[15px] font-bold leading-relaxed text-berry-deep">
                  {message}
                  <BadgeRow sources={sourcesForCode(code)} />
                </p>
              </li>
            ))}
            {warnings.map((warning) => (
              <li key={warning} className="flex gap-3 px-5 py-3.5">
                <span aria-hidden className="mt-2 h-2 w-2 shrink-0 rounded-full bg-butter" />
                <p className="text-[15px] font-semibold leading-relaxed text-butter-deep">
                  {warning}
                  <BadgeRow sources={sourcesForWarning(warning)} />
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-col gap-2.5">
        <Button size="lg" full icon={<CookingPot />} onClick={() => router.push("/cook/" + recipe.id)}>
          Cook this
        </Button>
        <AddToToday recipe={recipe} />
      </div>

      <section aria-labelledby="ingredients-title">
        <SectionHead id="ingredients-title" kicker={recipe.ingredients.length + " things"}>
          Ingredients
        </SectionHead>
        <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
          {recipe.ingredients.map((ing) => {
            const food = FOOD_INDEX.get(ing.foodId);
            return (
              <li key={ing.foodId} className="flex min-h-14 items-center gap-3 border-b border-line py-2">
                <Plate size={40} tone="paper">
                  <FoodArt id={ing.foodId} size={30} />
                </Plate>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-bold leading-snug text-cocoa">{food?.name ?? ing.foodId}</span>
                  <span className="nums block text-[14px] leading-snug text-cocoa-soft">
                    {amountFor(ing, profile?.units ?? "us")}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="steps-title">
        <SectionHead id="steps-title" kicker={recipe.steps.length + " steps"}>
          Method
        </SectionHead>
        <ol className="flex flex-col gap-5">
          {recipe.steps.map((step, i) => (
            <li key={i} className="grid grid-cols-[48px_1fr] items-baseline gap-3">
              <span aria-hidden className="nums font-display text-[34px] font-extrabold leading-none text-peach">
                {String(i + 1).padStart(2, "0")}
              </span>
              <p className="text-[17px] leading-relaxed text-cocoa">
                <span className="sr-only">Step {i + 1}: </span>
                {step}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {recipe.tips && recipe.tips.length > 0 ? (
        <section aria-labelledby="tips-title" className="rounded-card bg-butter-soft px-5 py-5">
          <h2 id="tips-title" className="font-display text-[20px] font-bold text-cocoa">
            Tips
          </h2>
          <ul className="mt-3 space-y-2.5">
            {recipe.tips.map((tip, i) => (
              <li key={i} className="flex items-start gap-3 text-[15px] leading-relaxed text-cocoa">
                <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-butter-deep" />
                {tip}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {nutrition.length > 0 ? (
        <section aria-labelledby="nutrition-title">
          <SectionHead id="nutrition-title">Nutrition per serving</SectionHead>
          <dl className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {nutrition.map((n) => (
              <div key={n.key} className="rounded-2xl bg-paper px-3 py-3 shadow-card">
                <dt className="kicker text-cocoa-faint">{n.name}</dt>
                <dd className="nums mt-1 font-display text-[22px] font-bold leading-none text-cocoa">
                  {n.value}
                  <span className="ml-0.5 text-[13px] font-semibold text-cocoa-soft">{n.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {recipe.sourceNote ? (
        <section aria-label="Source" className="border-t border-line pt-4">
          <p className="text-[13px] leading-relaxed text-cocoa-soft">
            {recipe.sourceNote}
            <BadgeRow sources={sourcesForText(recipe.sourceNote)} />
          </p>
        </section>
      ) : null}
    </article>
  );
}

function SectionHead({ id, kicker, children }: { id: string; kicker?: string; children: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 border-b-2 border-cocoa pb-2">
      <h2 id={id} className="font-display text-[24px] font-extrabold leading-none text-cocoa">
        {children}
      </h2>
      {kicker ? <p className="kicker text-cocoa-faint">{kicker}</p> : null}
    </div>
  );
}

function Stat({ label, value, unit, sub }: { label: string; value: string; unit: string; sub?: string }) {
  return (
    <div className="px-3 first:pl-1">
      <dt className="kicker text-cocoa-faint">{label}</dt>
      <dd className="mt-1">
        <span className="nums font-display text-[28px] font-extrabold leading-none text-cocoa">{value}</span>
        <span className="ml-1 text-[13px] font-semibold text-cocoa-soft">{unit}</span>
        {sub ? <span className="mt-1 block text-[12px] leading-tight text-cocoa-faint">{sub}</span> : null}
      </dd>
    </div>
  );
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

/** kcal · protein · iron · calcium · omega-3, only the fields present. */
function nutritionStats(recipe: Recipe): { key: string; name: string; value: string; unit: string; label: string }[] {
  const n: Partial<Nutrition> = recipe.nutritionPerServing;
  const out: { key: string; name: string; value: string; unit: string; label: string }[] = [];
  const add = (key: string, name: string, v: number | undefined, unit: string, word: string) => {
    if (v !== undefined) out.push({ key, name, value: num(v), unit, label: num(v) + " " + unit + " " + word });
  };
  add("kcal", "Energy", n.kcal, "kcal", "");
  add("protein", "Protein", n.proteinG, "g", "protein");
  add("iron", "Iron", n.ironMg, "mg", "iron");
  add("calcium", "Calcium", n.calciumMg, "mg", "calcium");
  add("omega3", "Omega-3", n.omega3G, "g", "omega-3");
  return out;
}
