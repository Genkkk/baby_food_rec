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
    title: recipe.name + " (" + recipe.minAgeMonths + "–" + recipe.maxAgeMonths + " months)",
    description: recipe.steps[0].slice(0, 120) + "… A " + TEXTURE_LABELS[recipe.texture].toLowerCase() + " recipe from TinyTable's safety-screened library.",
  };
}

export default async function RecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) notFound();

  const foods = foodIndex();
  const stage = stageById(recipe.stage);
  const ingredients = recipe.ingredients.map((i) => ({ ...i, food: foods.get(i.foodId) }));
  const allergens = [
    ...new Set(recipe.ingredients.map((i) => foods.get(i.foodId)?.allergenGroup).filter((g): g is NonNullable<typeof g> => g != null)),
  ];
  const n = recipe.nutritionPerServing;

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-10">
      <Link href="/recipes" className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All recipes
      </Link>

      <header>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-honey-soft px-3 py-1 text-[11px] font-bold text-honey-deep">
            Stage {recipe.stage} · {stage.name}
          </span>
          <span className="rounded-full bg-sage-soft px-3 py-1 text-[11px] font-bold text-sage-deep">
            {TEXTURE_LABELS[recipe.texture]}
          </span>
          <span className="rounded-full bg-bg-warm px-3 py-1 text-[11px] font-bold text-ink-soft">
            {recipe.cookMin === 0 ? "no cook" : recipe.prepMin + " prep · " + recipe.cookMin + " cook"}
          </span>
          {recipe.servingsPerBatch && recipe.servingsPerBatch > 1 && (
            <span className="rounded-full bg-sky-soft px-3 py-1 text-[11px] font-bold text-sky-deep">
              makes {recipe.servingsPerBatch}
            </span>
          )}
        </div>
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-ink">{recipe.name}</h1>
        <p className="mt-2 text-sm font-semibold text-ink-soft">
          For {recipe.minAgeMonths}–{recipe.maxAgeMonths} month olds · good for{" "}
          {recipe.mealSlots.map((s) => MEAL_SLOT_LABELS[s].toLowerCase()).join(", ")}
          {recipe.approach.includes("blw") ? " · baby-led friendly" : ""}
        </p>
        <div className="mt-4 flex items-center gap-3 no-print">
          <SaveButton recipeId={recipe.id} />
          <PrintButton />
        </div>
      </header>

      <RecipeSafetyPanel recipe={recipe} />

      <div className="grid gap-5 md:grid-cols-[1.3fr_1fr]">
        <div className="space-y-5">
          <section className="card p-5">
            <h2 className="font-display text-xl font-bold text-ink">Ingredients</h2>
            <ul className="mt-3 space-y-2.5">
              {ingredients.map(({ foodId, amountUs, amountMetric, food }) => (
                <li key={foodId} className="flex items-baseline justify-between gap-3 border-b border-dashed border-line pb-2.5 last:border-0 last:pb-0">
                  <span className="text-sm font-bold text-ink">
                    {food?.name ?? foodId}
                    {food?.allergenGroup && (
                      <span className="ml-2 inline-flex rounded-full bg-rose-soft px-2 py-0.5 text-[10px] font-bold text-rose align-middle">
                        {ALLERGEN_LABELS[food.allergenGroup]}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-right text-xs font-semibold text-ink-soft">
                    {amountUs}
                    <br />
                    <span className="text-ink-faint">{amountMetric}</span>
                  </span>
                </li>
              ))}
            </ul>
            {allergens.length > 0 && (
              <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                Contains {allergens.map((g) => ALLERGEN_LABELS[g].toLowerCase()).join(", ")} — one of
                the Big 9. First time? Offer a small amount in the morning and
                watch for ~2 hours. <SourceBadge source="AAP" />
              </p>
            )}
          </section>

          <section className="card p-5">
            <h2 className="font-display text-xl font-bold text-ink">Method</h2>
            <ol className="mt-4 space-y-0">
              {recipe.steps.map((s, i) => (
                <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < recipe.steps.length - 1 && (
                    <span aria-hidden className="dotted-connector absolute left-[17px] top-9 h-[calc(100%-2rem)] w-0.5" />
                  )}
                  <span className="z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-honey font-display text-sm font-bold text-ink shadow-[0_2px_0_0_var(--color-ink)]">
                    {i + 1}
                  </span>
                  <p className="pt-1.5 text-sm leading-relaxed text-ink">{s}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-5">
          {(n.kcal != null || n.ironMg != null || n.proteinG != null) && (
            <section className="card p-5">
              <h2 className="font-display text-lg font-bold text-ink">Per serving</h2>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                {n.kcal != null && <Stat label="Energy" value={n.kcal + " kcal"} />}
                {n.proteinG != null && <Stat label="Protein" value={n.proteinG + " g"} />}
                {n.ironMg != null && <Stat label="Iron" value={n.ironMg.toFixed(1) + " mg"} highlight />}
                {n.calciumMg != null && <Stat label="Calcium" value={n.calciumMg + " mg"} />}
                {n.fatG != null && <Stat label="Fat" value={n.fatG + " g"} />}
                {n.fiberG != null && <Stat label="Fiber" value={n.fiberG + " g"} />}
              </dl>
              {n.ironMg != null && n.ironMg >= 1.5 && (
                <SourceLine sources={["AAP"]}>Iron-rich picks matter daily from month six.</SourceLine>
              )}
            </section>
          )}

          {recipe.tips && recipe.tips.length > 0 && (
            <section className="card-cozy border-honey/50 p-5">
              <h2 className="font-display text-lg font-bold text-ink">💛 Tips</h2>
              <ul className="mt-2 space-y-2">
                {recipe.tips.map((t) => (
                  <li key={t} className="flex gap-2 text-[13px] leading-relaxed text-ink">
                    <span className="text-peach-deep" aria-hidden>★</span> {t}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card bg-card-soft p-5 no-print">
            <h2 className="font-display text-lg font-bold text-ink">Food notes</h2>
            <ul className="mt-2 space-y-2.5">
              {ingredients.map(({ foodId, food }) =>
                food?.notes ? (
                  <li key={foodId} className="text-[12px] leading-relaxed text-ink-soft">
                    <strong className="text-ink">{food.name}:</strong> {food.notes}
                  </li>
                ) : null,
              )}
            </ul>
          </section>

          {recipe.sourceNote && (
            <section className="card border-sage/40 bg-sage-soft/40 p-5">
              <p className="text-[12px] leading-relaxed text-sage-deep">
                <strong>Guidance alignment:</strong> {recipe.sourceNote}
              </p>
            </section>
          )}

          <div className="no-print"><MedicalDisclaimer compact /></div>
        </div>
      </div>

      <div className="no-print flex items-center justify-between rounded-2xl border-[1.5px] border-line bg-card px-5 py-3.5">
        <p className="text-xs font-semibold text-ink-soft">From TinyTable&apos;s screened library</p>
        <PrintButton />
      </div>
    </div>
  );
}

function Stat({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <dt className={"label " + (highlight ? "text-peach-deep" : "text-ink-faint")}>{label}</dt>
      <dd className={"mt-1 font-display text-lg font-bold " + (highlight ? "text-peach-deep" : "text-ink")}>{value}</dd>
    </div>
  );
}
