/**
 * RecipeCard: one library tile. A white panel with the recipe's Dish on its
 * first meal's soft halo, the name, texture and time, and at most one or two
 * quiet chips: "Iron-rich", and a verdict only when it's NOT a plain yes
 * ("Not yet" muted, "Has egg", "On your avoid list"). "Safe for your baby"
 * lives on the recipe page, not on every card. Whole tile is one link.
 * Server-safe: used by the static food guides too.
 */

import Link from "next/link";
import { ClockIcon } from "@phosphor-icons/react/dist/ssr";
import { Badge, Dish, cn } from "@/components/ds";
import { timeLabel } from "@/components/recipes/recipe-source";
import { verdictChip } from "@/components/safety/safety-chip";
import { TEXTURE_LABELS, type MealSlot, type Recipe, type SafetyVerdict } from "@/lib/domain/types";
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
  const chip = verdict && (verdict.blocked || verdict.warnings.length > 0) ? verdictChip(verdict) : null;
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
        {/* One line: the texture gives way (truncates) before the time does. */}
        <span className="t-footnote tabular mt-1 flex min-w-0 items-center gap-1.5 whitespace-nowrap text-fg-subtle">
          <span className="min-w-0 truncate">{TEXTURE_LABELS[recipe.texture]}</span>
          <span aria-hidden className="shrink-0">
            ·
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <ClockIcon size={14} aria-hidden />
            {timeLabel(recipe)}
          </span>
        </span>
        {chip || iron ? (
          <span className="mt-auto flex flex-wrap content-end gap-1.5 pt-2.5">
            {chip ? (
              <span title={chip.title}>
                <Badge tone={chip.tone}>{chip.label}</Badge>
              </span>
            ) : null}
            {iron ? <Badge tone="neutral">Iron-rich</Badge> : null}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
