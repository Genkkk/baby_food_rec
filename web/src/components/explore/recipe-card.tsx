/**
 * RecipeCard — one library tile, v4 "Kitchen Table": a flat colour field in
 * the recipe's first meal colour (its placemat) with an oversized plate
 * bleeding off the top-right edge. Name, stage, time, the personal safety
 * verdict and an iron mark sit bottom-left. The whole tile links to the
 * recipe detail page (one tap, brief §1.2).
 *
 * `feature` renders the wide editorial version used for the first tile.
 */

import Link from "next/link";
import { Clock, Zap } from "lucide-react";
import { MealArt } from "@/components/food-art/meal-art";
import { SafetyChip } from "@/components/safety/safety-chip";
import { Plate, type PlateTone } from "@/components/ui";
import type { MealSlot, Recipe, SafetyVerdict } from "@/lib/domain/types";
import { isIronRichRecipe } from "./lookup-engine";

/** Slot placemats (spec §3): breakfast saffron, lunch persimmon, snack sage, dinner plum. */
export const SLOT_FIELD: Record<MealSlot, { field: string; plate: PlateTone }> = {
  breakfast: { field: "bg-butter-soft", plate: "butter" },
  lunch: { field: "bg-peach-soft", plate: "peach" },
  snack: { field: "bg-mint-soft", plate: "mint" },
  dinner: { field: "bg-plum-soft", plate: "plum" },
};

export function slotFieldFor(recipe: Recipe) {
  return SLOT_FIELD[recipe.mealSlots[0] ?? "lunch"] ?? SLOT_FIELD.lunch;
}

export function RecipeCard({
  recipe,
  verdict,
  feature = false,
}: {
  recipe: Recipe;
  /** Null when there's no profile yet — the card simply shows no verdict. */
  verdict: SafetyVerdict | null;
  feature?: boolean;
}) {
  const totalMin = recipe.prepMin + recipe.cookMin;
  const iron = isIronRichRecipe(recipe);
  const { field, plate } = slotFieldFor(recipe);
  const plateSize = feature ? 190 : 128;

  return (
    <Link
      href={"/recipes/" + recipe.id}
      className={
        "group relative isolate flex h-full flex-col justify-end overflow-hidden rounded-card p-4 no-underline transition-transform duration-200 ease-out active:scale-[0.98] " +
        field +
        (feature ? " min-h-[260px] pr-[150px] sm:min-h-[240px]" : " min-h-[248px] pt-[96px]")
      }
    >
      <Plate
        size={plateSize}
        tone={plate}
        className={
          "absolute -z-10 transition-transform duration-300 ease-out group-hover:-rotate-6 group-hover:scale-[1.03] " +
          (feature ? "-right-10 top-1/2 -translate-y-1/2" : "-right-7 -top-7")
        }
      >
        <MealArt recipeId={recipe.id} size={Math.round(plateSize * 0.74)} />
      </Plate>

      {iron ? (
        <span className="absolute left-3 top-3 inline-flex min-h-[26px] items-center gap-1 rounded-full bg-ink px-2.5 text-[11px] font-extrabold text-cream">
          <Zap className="h-3 w-3 text-butter" aria-hidden />
          Iron-rich
        </span>
      ) : null}

      {feature ? <p className="kicker mb-1.5 text-cocoa-soft">Stage {recipe.stage} pick</p> : null}
      <p
        className={
          "font-display font-bold leading-[1.1] text-cocoa " +
          (feature ? "text-[26px]" : "line-clamp-3 text-[17px]")
        }
      >
        {recipe.name}
      </p>
      <p className="nums mt-2 flex items-center gap-1.5 text-[12px] font-bold text-cocoa-soft">
        {feature ? null : <span>Stage {recipe.stage}</span>}
        {feature ? null : <span aria-hidden>·</span>}
        <Clock className="h-3 w-3" aria-hidden />
        {totalMin} min
      </p>
      {verdict ? (
        <div className="mt-2">
          <SafetyChip verdict={verdict} size="sm" />
        </div>
      ) : null}
    </Link>
  );
}
