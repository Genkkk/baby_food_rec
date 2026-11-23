import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { MedicalDisclaimer } from "@/components/disclaimer";
import { SourceBadge, SourceLine } from "@/components/source-badge";
import { RecipeSafetyPanel } from "@/components/recipes/safety-panel";
import { SaveButton } from "@/components/recipes/save-button";
import { PrintButton } from "@/components/recipes/print-button";
import { UnitToggle } from "@/components/recipes/unit-toggle";
import { Amount } from "@/components/recipes/amount";
import { stageById } from "@/lib/domain/stages";
import { ALLERGEN_LABELS, MEAL_SLOT_LABELS, TEXTURE_LABELS } from "@/lib/domain/types";
import { ArrowLeft } from "lucide-react";

export function generateStaticParams() {
  return RECIPES.map((r) => ({ id: r.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) return { title: "Recipe not found" };
  return {
    title: recipe.name + " (" + recipe.minAgeMonths + " to " + recipe.maxAgeMonths + " months)",
    description: recipe.steps[0].slice(0, 120) + ". A " + TEXTURE_LABELS[recipe.texture].toLowerCase() + " recipe from TinyTable's screened library.",
  };
}

export default async function RecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) notFound();

  const foods = foodIndex();
  const stage = stageById(recipe.stage);
  const ingredients = recipe.ingredients.map((i) => ({ ...i, food: foods.get(i.foodId) }));
  const allergens = [...new Set(recipe.ingredients.map((i) => foods.get(i.foodId)?.allergenGroup).filter((g): g is NonNullable<typeof g> => g != null))];
  const n = recipe.nutritionPerServing;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <Link href="/recipes" className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All recipes
      </Link>

      <header>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-soft">
          <span className="nums">{recipe.minAgeMonths} to {recipe.maxAgeMonths} months</span>
          <span>{TEXTURE_LABELS[recipe.texture]}</span>
          <span className="nums">{recipe.cookMin === 0 ? "no cook" : recipe.prepMin + " min prep, " + recipe.cookMin + " min cook"}</span>
          {recipe.servingsPerBatch && recipe.servingsPerBatch > 1 && <span>makes {recipe.servingsPerBatch}</span>}
          <span>Stage {recipe.stage}, {stage.name}</span>
        </div>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{recipe.name}</h1>
        <p className="mt-2 text-[13px] text-ink-soft">
          For {recipe.mealSlots.map((s) => MEAL_SLOT_LABELS[s].toLowerCase()).join(", ")}
          {recipe.approach.includes("blw") ? ". Baby-led friendly." : "."}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2 no-print">
          <SaveButton recipeId={recipe.id} />
          <UnitToggle />
          <PrintButton />
        </div>
      </header>

      <RecipeSafetyPanel recipe={recipe} />

      <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <section>
            <h2 className="text-sm font-semibold text-ink">Ingredients</h2>
            <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-card">
              {ingredients.map(({ foodId, amountUs, amountMetric, food }) => (
                <li key={foodId} className="flex items-baseline justify-between gap-4 px-4 py-2.5">
                  <span className="text-sm text-ink">
                    {food?.name ?? foodId}
                    {food?.allergenGroup && <span className="ml-2 rounded-full bg-berry-soft px-2 py-0.5 text-[11px] font-medium text-berry align-middle">{ALLERGEN_LABELS[food.allergenGroup]}</span>}
                  </span>
                  <Amount us={amountUs} metric={amountMetric} />
                </li>
              ))}
            </ul>
            {allergens.length > 0 && (
              <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                Contains {allergens.map((g) => ALLERGEN_LABELS[g].toLowerCase()).join(", ")}. First time? Offer a small
                amount in the morning and watch for about two hours. <SourceBadge source="AAP" />
              </p>
            )}
          </section>

          <section>
            <h2 className="text-sm font-semibold text-ink">Method</h2>
            <ol className="mt-3 space-y-0">
              {recipe.steps.map((s, i) => (
                <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < recipe.steps.length - 1 && <span aria-hidden className="dotted-connector absolute left-[13px] top-7 h-[calc(100%-1.8rem)] w-0.5" />}
                  <span className="nums z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-clay text-[12px] font-semibold text-white">{i + 1}</span>
                  <p className="pt-1 text-sm leading-relaxed text-ink">{s}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          {(n.kcal != null || n.ironMg != null || n.proteinG != null) && (
            <section className="card p-4">
              <h2 className="text-sm font-semibold text-ink">Per serving</h2>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                {n.kcal != null && <Stat label="Energy" value={n.kcal + " kcal"} />}
                {n.proteinG != null && <Stat label="Protein" value={n.proteinG + " g"} />}
                {n.ironMg != null && <Stat label="Iron" value={n.ironMg.toFixed(1) + " mg"} highlight />}
                {n.calciumMg != null && <Stat label="Calcium" value={n.calciumMg + " mg"} />}
                {n.fatG != null && <Stat label="Fat" value={n.fatG + " g"} />}
                {n.fiberG != null && <Stat label="Fiber" value={n.fiberG + " g"} />}
              </dl>
              {n.ironMg != null && n.ironMg >= 1.5 && <SourceLine sources={["AAP"]}>Iron-rich picks matter daily from month six.</SourceLine>}
            </section>
          )}

          {recipe.tips && recipe.tips.length > 0 && (
            <section className="rounded-xl border border-amber/40 bg-amber-soft/40 p-4">
              <h2 className="text-sm font-semibold text-ink">Tips</h2>
              <ul className="mt-2 space-y-2">
                {recipe.tips.map((t) => <li key={t} className="text-[13px] leading-relaxed text-ink">{t}</li>)}
              </ul>
            </section>
          )}

          <section className="card-flat p-4 no-print">
            <h2 className="text-sm font-semibold text-ink">Food notes</h2>
            <ul className="mt-2 space-y-2.5">
              {ingredients.map(({ foodId, food }) => food?.notes ? <li key={foodId} className="text-[12px] leading-relaxed text-ink-soft"><span className="font-medium text-ink">{food.name}.</span> {food.notes}</li> : null)}
            </ul>
          </section>

          {recipe.sourceNote && (
            <section className="card-flat border-clay/30 bg-clay-soft/40 p-4">
              <p className="text-[12px] leading-relaxed text-clay"><span className="font-semibold">Guidance alignment.</span> {recipe.sourceNote}</p>
            </section>
          )}

          <div className="no-print"><MedicalDisclaimer compact /></div>
        </aside>
      </div>
    </div>
  );
}

function Stat({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <dt className={"text-xs " + (highlight ? "font-medium text-amber-deep" : "text-ink-faint")}>{label}</dt>
      <dd className={"nums mt-0.5 text-lg font-semibold " + (highlight ? "text-amber-deep" : "text-ink")}>{value}</dd>
    </div>
  );
}
