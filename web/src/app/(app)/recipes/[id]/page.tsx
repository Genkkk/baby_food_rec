import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { FOODS, foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { Card, Chip } from "@/components/ui";
import { SourceBadge, SourceLine } from "@/components/source-badge";
import { MedicalDisclaimer } from "@/components/disclaimer";
import { RecipeSafetyPanel } from "@/components/recipes/safety-panel";
import { SaveButton } from "@/components/recipes/save-button";
import { stageById } from "@/lib/domain/stages";
import {
  ALLERGEN_LABELS,
  MEAL_SLOT_LABELS,
  TEXTURE_LABELS,
} from "@/lib/domain/types";
import { ArrowLeft, ChefHat, Clock, Flame } from "lucide-react";
import { PrintButton } from "@/components/recipes/print-button";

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
    <div className="mx-auto max-w-3xl space-y-5 pb-10">
      <Link
        href="/recipes"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> All recipes
      </Link>

      <header>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="apricot">Stage {recipe.stage} · {stage.name}</Chip>
          <Chip tone="sage">{TEXTURE_LABELS[recipe.texture]}</Chip>
          <Chip tone="neutral">
            <Clock className="h-3 w-3" aria-hidden />
            {recipe.cookMin === 0
              ? "no cook"
              : recipe.prepMin + " prep · " + recipe.cookMin + " cook"}
          </Chip>
          {recipe.servingsPerBatch && recipe.servingsPerBatch > 1 && (
            <Chip tone="sky">makes {recipe.servingsPerBatch} portions</Chip>
          )}
        </div>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink">
          {recipe.name}
        </h1>
        <p className="mt-2 text-sm font-bold text-ink-soft">
          For {recipe.minAgeMonths}–{recipe.maxAgeMonths} month olds · good for{" "}
          {recipe.mealSlots.map((s) => MEAL_SLOT_LABELS[s].toLowerCase()).join(", ")}
          {recipe.approach.includes("blw") ? " · baby-led friendly" : ""}
        </p>
        <div className="mt-3 flex items-center gap-3">
          <SaveButton recipeId={recipe.id} />
          <span className="hidden print:inline">tinytable.app</span>
        </div>
      </header>

      {/* Live safety check for YOUR baby */}
      <RecipeSafetyPanel recipe={recipe} />

      <div className="grid gap-5 md:grid-cols-[1.3fr_1fr]">
        {/* Ingredients + steps */}
        <div className="space-y-5">
          <Card>
            <h2 className="font-display text-xl font-semibold text-ink">Ingredients</h2>
            <ul className="mt-3 space-y-2.5">
              {ingredients.map(({ foodId, amountUs, amountMetric, food }) => (
                <li key={foodId} className="flex items-baseline justify-between gap-3 border-b border-dashed border-ink/10 pb-2 last:border-0">
                  <span className="text-sm font-bold text-ink">
                    {food?.name ?? foodId}
                    {food?.allergenGroup && (
                      <span className="ml-2 align-middle">
                        <Chip tone="berry">{ALLERGEN_LABELS[food.allergenGroup]}</Chip>
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-right text-xs font-semibold text-ink-soft">
                    {amountUs}
                    <br />
                    <span className="text-ink-soft/60">{amountMetric}</span>
                  </span>
                </li>
              ))}
            </ul>
            {allergens.length > 0 && (
              <p className="mt-3 text-xs text-ink-soft">
                Contains {allergens.map((g) => ALLERGEN_LABELS[g].toLowerCase()).join(", ")} — one of
                the Big 9. First time? Offer a small amount in the morning and watch for ~2 hours.{" "}
                <SourceBadge source="AAP" />
              </p>
            )}
          </Card>

          <Card>
            <h2 className="font-display text-xl font-semibold text-ink">Method</h2>
            <ol className="mt-4 space-y-0">
              {recipe.steps.map((s, i) => (
                <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < recipe.steps.length - 1 && (
                    <span aria-hidden className="dotted-connector absolute left-[17px] top-9 h-[calc(100%-2rem)] w-0.5" />
                  )}
                  <span className="z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink/15 bg-apricot-soft font-display text-sm font-bold text-ink">
                    {i + 1}
                  </span>
                  <p className="pt-1.5 text-sm leading-relaxed text-ink">{s}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {/* Sidebar: nutrition, tips, safety notes */}
        <div className="space-y-5">
          {(n.kcal != null || n.ironMg != null || n.proteinG != null) && (
            <Card>
              <h2 className="font-display text-lg font-semibold text-ink">Per serving</h2>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                {n.kcal != null && <Stat label="Energy" value={n.kcal + " kcal"} />}
                {n.proteinG != null && <Stat label="Protein" value={n.proteinG + " g"} />}
                {n.ironMg != null && (
                  <Stat label="Iron" value={n.ironMg.toFixed(1) + " mg"} highlight />
                )}
                {n.calciumMg != null && <Stat label="Calcium" value={n.calciumMg + " mg"} />}
                {n.fatG != null && <Stat label="Fat" value={n.fatG + " g"} />}
                {n.fiberG != null && <Stat label="Fiber" value={n.fiberG + " g"} />}
              </dl>
              {n.ironMg != null && n.ironMg >= 1.5 && (
                <SourceLine sources={["AAP"]}>
                  Iron-rich picks matter daily from month six.
                </SourceLine>
              )}
            </Card>
          )}

          {recipe.tips && recipe.tips.length > 0 && (
            <Card className="bg-apricot-soft/40">
              <h2 className="font-display text-lg font-semibold text-ink">
                <ChefHat className="mr-1.5 inline h-4 w-4" aria-hidden /> Tips
              </h2>
              <ul className="mt-2 space-y-2">
                {recipe.tips.map((t) => (
                  <li key={t} className="flex gap-2 text-[13px] leading-relaxed text-ink">
                    <span className="text-clay">★</span> {t}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="bg-cream-deep/50 no-print">
            <h2 className="font-display text-lg font-semibold text-ink">Food notes</h2>
            <ul className="mt-2 space-y-2.5">
              {ingredients.map(({ foodId, food }) =>
                food?.notes ? (
                  <li key={foodId} className="text-[12px] leading-relaxed text-ink-soft">
                    <strong className="text-ink">{food.name}:</strong> {food.notes}
                  </li>
                ) : null,
              )}
            </ul>
          </Card>

          {recipe.sourceNote && (
            <Card className="border-forest/25 bg-sage-soft/40">
              <p className="text-[12px] leading-relaxed text-forest">
                <strong>Guidance alignment:</strong> {recipe.sourceNote}
              </p>
            </Card>
          )}

          <div className="no-print">
            <MedicalDisclaimer compact />
          </div>
        </div>
      </div>

      <div className="no-print flex items-center justify-between rounded-2xl border-2 border-ink/10 bg-paper px-5 py-3.5">
        <p className="text-xs font-semibold text-ink-soft">
          Recipe from TinyTable&apos;s screened library
        </p>
        <PrintButton />
      </div>
    </div>
  );
}

function Stat({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <dt className={"text-[10px] font-extrabold uppercase tracking-wider " + (highlight ? "text-clay-deep" : "text-ink-soft/70")}>
        {label}
      </dt>
      <dd className={"font-display text-lg font-semibold " + (highlight ? "text-clay-deep" : "text-ink")}>
        {value}
      </dd>
    </div>
  );
}
