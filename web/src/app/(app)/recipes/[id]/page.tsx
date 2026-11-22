import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { MedicalDisclaimer } from "@/components/disclaimer";
import { SourceLine } from "@/components/source-badge";
import { RecipeSafetyPanel } from "@/components/recipes/safety-panel";
import { SaveButton } from "@/components/recipes/save-button";
import { PrintButton } from "@/components/recipes/print-button";
import { stageById } from "@/lib/domain/stages";
import {
  ALLERGEN_LABELS,
  MEAL_SLOT_LABELS,
  TEXTURE_LABELS,
} from "@/lib/domain/types";
import { ArrowLeft } from "lucide-react";

export function generateStaticParams() {
  return RECIPES.map((r) => ({ id: r.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) return { title: "Recipe not found" };
  return {
    title: recipe.name + " (" + recipe.minAgeMonths + "–" + recipe.maxAgeMonths + " months)",
    description:
      recipe.steps[0].slice(0, 120) + "… A " + TEXTURE_LABELS[recipe.texture].toLowerCase() + " recipe from TinyTable's safety-screened library.",
  };
}

export default async function RecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) notFound();

  const foods = foodIndex();
  const stage = stageById(recipe.stage);
  const ingredients = recipe.ingredients.map((i) => ({
    ...i,
    food: foods.get(i.foodId),
  }));
  const allergens = [
    ...new Set(
      recipe.ingredients
        .map((i) => foods.get(i.foodId)?.allergenGroup)
        .filter((g): g is NonNullable<typeof g> => g != null),
    ),
  ];
  const n = recipe.nutritionPerServing;

  return (
    <div className="mx-auto max-w-3xl space-y-7 pb-10">
      <Link
        href="/recipes"
        className="inline-flex items-center gap-2 text-xs font-semibold text-text-mid hover:text-lime transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> LIBRARY
      </Link>

      <header>
        <div className="flex flex-wrap items-center gap-2">
          <span className="hud rounded-md border border-line bg-white/[0.03] px-2 py-1 text-text-mid">
            STAGE {recipe.stage} · {stage.name.toUpperCase()}
          </span>
          <span className="hud rounded-md border border-line bg-white/[0.03] px-2 py-1 text-text-mid">
            {TEXTURE_LABELS[recipe.texture].toUpperCase()}
          </span>
          <span className="hud rounded-md border border-line bg-white/[0.03] px-2 py-1 font-mono text-text-mid">
            {String(recipe.minAgeMonths).padStart(2, "0")}–{String(recipe.maxAgeMonths).padStart(2, "0")} MO
          </span>
          {recipe.servingsPerBatch && recipe.servingsPerBatch > 1 && (
            <span className="hud rounded-md border border-line bg-white/[0.03] px-2 py-1 text-text-mid">
              ×{recipe.servingsPerBatch} PORTIONS
            </span>
          )}
        </div>
        <h1 className="mt-5 font-display text-5xl leading-[1.02] tracking-tight text-text-hi">
          {recipe.name}
        </h1>
        <p className="mt-3 text-xs text-text-mid">
          good for {recipe.mealSlots.map((s) => MEAL_SLOT_LABELS[s].toLowerCase()).join(", ")}
          {recipe.approach.includes("blw") ? " · baby-led friendly" : ""}
        </p>
        <div className="mt-5 flex items-center gap-3 no-print">
          <SaveButton recipeId={recipe.id} />
          <PrintButton />
        </div>
      </header>

      {/* Live safety check for YOUR baby */}
      <RecipeSafetyPanel recipe={recipe} />

      <div className="grid gap-6 md:grid-cols-[1.25fr_1fr]">
        <div className="space-y-6">
          {/* Ingredients */}
          <section className="panel-raised rounded-2xl p-6">
            <p className="hud text-text-low">Ingredients</p>
            <ul className="mt-4 space-y-3">
              {ingredients.map(({ foodId, amountUs, amountMetric, food }) => (
                <li key={foodId} className="flex items-baseline justify-between gap-4 border-b border-dashed border-line pb-3 last:border-0 last:pb-0">
                  <span className="text-sm font-semibold text-text-hi">
                    {food?.name ?? foodId}
                    {food?.allergenGroup && (
                      <span className="hud ml-2.5 rounded border border-berry/30 bg-berry/10 px-1.5 py-0.5 text-berry align-middle">
                        {ALLERGEN_LABELS[food.allergenGroup].toUpperCase()}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-right font-mono text-[11px] leading-relaxed text-text-mid">
                    {amountUs}
                    <br />
                    <span className="text-text-low">{amountMetric}</span>
                  </span>
                </li>
              ))}
            </ul>
            {allergens.length > 0 && (
              <p className="mt-4 text-xs leading-relaxed text-text-low">
                Contains {allergens.map((g) => ALLERGEN_LABELS[g].toLowerCase()).join(", ")} — one of
                the Big 9. First time? Offer a small amount in the morning and
                watch for ~2 hours.
              </p>
            )}
          </section>

          {/* Method */}
          <section className="panel-raised rounded-2xl p-6">
            <p className="hud text-text-low">Method</p>
            <ol className="mt-5 space-y-0">
              {recipe.steps.map((s, i) => (
                <li key={i} className="relative flex gap-5 pb-6 last:pb-0">
                  {i < recipe.steps.length - 1 && (
                    <span aria-hidden className="rail absolute left-[15px] top-9 h-[calc(100%-2.2rem)] w-0.5" />
                  )}
                  <span className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-lime/30 bg-lime/10 font-mono text-xs font-semibold text-lime">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <p className="pt-1 text-sm leading-relaxed text-text-mid">{s}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {(n.kcal != null || n.ironMg != null || n.proteinG != null) && (
            <section className="panel-raised rounded-2xl p-6">
              <p className="hud text-text-low">Per serving</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
                {n.kcal != null && <Stat label="Energy" value={n.kcal + " kcal"} />}
                {n.proteinG != null && <Stat label="Protein" value={n.proteinG + " g"} />}
                {n.ironMg != null && <Stat label="Iron" value={n.ironMg.toFixed(1) + " mg"} highlight />}
                {n.calciumMg != null && <Stat label="Calcium" value={n.calciumMg + " mg"} />}
                {n.fatG != null && <Stat label="Fat" value={n.fatG + " g"} />}
                {n.fiberG != null && <Stat label="Fiber" value={n.fiberG + " g"} />}
              </dl>
              {n.ironMg != null && n.ironMg >= 1.5 && (
                <SourceLine sources={["AAP"]}>
                  Iron-rich picks matter daily from month six.
                </SourceLine>
              )}
            </section>
          )}

          {recipe.tips && recipe.tips.length > 0 && (
            <section className="panel-raised rounded-2xl border-apricot/25 p-6">
              <p className="hud text-apricot">Field notes</p>
              <ul className="mt-4 space-y-3">
                {recipe.tips.map((t) => (
                  <li key={t} className="flex gap-3 text-[13px] leading-relaxed text-text-mid">
                    <span className="font-mono text-apricot" aria-hidden>›</span> {t}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="panel rounded-2xl p-6 no-print">
            <p className="hud text-text-low">Food notes</p>
            <ul className="mt-3.5 space-y-3">
              {ingredients.map(({ foodId, food }) =>
                food?.notes ? (
                  <li key={foodId} className="text-[12px] leading-relaxed text-text-mid">
                    <span className="font-semibold text-text-hi">{food.name}:</span> {food.notes}
                  </li>
                ) : null,
              )}
            </ul>
          </section>

          {recipe.sourceNote && (
            <section className="panel rounded-2xl border-mint/20 p-6">
              <p className="hud text-mint">Guidance alignment</p>
              <p className="mt-2.5 text-[12px] leading-relaxed text-text-mid">{recipe.sourceNote}</p>
            </section>
          )}

          <div className="no-print">
            <MedicalDisclaimer compact />
          </div>
        </div>
      </div>

      <div className="no-print flex items-center justify-between rounded-xl border border-line px-5 py-3.5">
        <p className="hud text-text-low">Screened library · tinytable</p>
        <PrintButton />
      </div>
    </div>
  );
}

function Stat({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <dt className={"hud " + (highlight ? "text-lime" : "text-text-low")}>{label}</dt>
      <dd className={"mt-1.5 font-mono text-lg font-semibold " + (highlight ? "text-lime" : "text-text-hi")}>
        {value}
      </dd>
    </div>
  );
}
