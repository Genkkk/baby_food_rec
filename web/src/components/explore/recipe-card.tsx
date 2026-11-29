/**
 * RecipeCard: one library tile (v5). A white panel with the recipe's Dish
 * on its first meal's soft halo, the name, stage and time, the personal
 * safety verdict and an iron mark. The whole tile links to the recipe
 * (one tap). Server-safe: used by the static food guides too.
 */

import Link from "next/link";
import { ClockIcon, DropIcon } from "@phosphor-icons/react/dist/ssr";
import { Badge, Dish, cn } from "@/components/ds";
import { SafetyChip } from "@/components/safety/safety-chip";
import type { MealSlot, Recipe, SafetyVerdict } from "@/lib/domain/types";
import { splitName } from "./display";
import { isIronRichRecipe } from "./lookup-engine";

/** The slot tint a recipe wears: its first meal slot (lunch when unknown). */
export function slotToneFor(recipe: Recipe): MealSlot {
  return recipe.mealSlots[0] ?? "lunch";
}

export function RecipeCard({
  recipe,
  verdict,
  feature = false,
}: {
  recipe: Recipe;
  /** Null when there's no profile yet: the card simply shows no verdict. */
  verdict: SafetyVerdict | null;
  /** Wide horizontal layout (spans the grid row). */
  feature?: boolean;
}) {
  const totalMin = recipe.prepMin + recipe.cookMin;
  const iron = isIronRichRecipe(recipe);
  const tone = slotToneFor(recipe);
  const name = splitName(recipe.name);

  return (
    <Link
      href={"/recipes/" + recipe.id}
      className={cn(
        "group relative flex h-full rounded-panel bg-surface p-3 shadow-raised transition-[box-shadow,transform] duration-150 ease-[var(--ease-snappy)] hover:shadow-floating active:scale-[0.98]",
        feature ? "flex-row items-center gap-4" : "flex-col",
      )}
    >
      <span className={cn("flex justify-center", feature ? "shrink-0" : "pb-1 pt-2")}>
        <Dish
          recipeId={recipe.id}
          tone={tone}
          size={feature ? 132 : 120}
          className="transition-transform duration-300 ease-[var(--ease-snappy)] group-hover:-rotate-6"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col px-1 pb-1 pt-2">
        {/* Fixed rows (2-line name, 1-line note) so neighbouring cards align. */}
        <span className={cn("text-fg", feature ? "t-headline" : "t-body-strong line-clamp-2 min-h-[2.9em]")}>{name.main}</span>
        <span className="t-footnote mt-0.5 line-clamp-2 min-h-[1.45em] text-fg-muted">{name.note ?? ""}</span>
        <span className="t-footnote tabular mt-1 flex items-center gap-1.5 text-fg-subtle">
          <span>Stage {recipe.stage}</span>
          <span aria-hidden>·</span>
          <ClockIcon size={14} aria-hidden />
          <span>{totalMin} min</span>
        </span>
        {verdict || iron ? (
          <span className="mt-auto flex min-h-[2.1rem] flex-wrap content-end gap-1.5 pt-2.5">
            {verdict ? <SafetyChip verdict={verdict} size="sm" /> : null}
            {iron ? (
              <Badge tone="neutral" icon={<DropIcon size={12} weight="fill" aria-hidden />}>
                Iron-rich
              </Badge>
            ) : null}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
