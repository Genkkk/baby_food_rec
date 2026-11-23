/**
 * RecipeCard — one library tile: art, name, stage, time, the personal
 * safety verdict, and an iron-rich sticker. The whole card links to the
 * recipe detail page (one tap, brief §1.2).
 */

import Link from "next/link";
import { Clock, Zap } from "lucide-react";
import { MealArt } from "@/components/food-art/meal-art";
import { SafetyChip } from "@/components/safety/safety-chip";
import { Card, Chip, Row, Sticker } from "@/components/ui";
import type { Recipe, SafetyVerdict } from "@/lib/domain/types";
import { isIronRichRecipe } from "./lookup-engine";

export function RecipeCard({
  recipe,
  verdict,
}: {
  recipe: Recipe;
  /** Null when there's no profile yet — the card simply shows no verdict. */
  verdict: SafetyVerdict | null;
}) {
  const totalMin = recipe.prepMin + recipe.cookMin;
  const iron = isIronRichRecipe(recipe);
  return (
    <Link
      href={"/recipes/" + recipe.id}
      className="group block h-full rounded-card focus-visible:outline-none"
    >
      <Card lift className="h-full p-3 transition-colors group-hover:border-line-strong group-focus-visible:border-peach">
        <div className="flex items-start gap-3">
          <MealArt recipeId={recipe.id} size={64} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[17px] font-bold leading-snug tracking-tight text-cocoa">
              {recipe.name}
            </p>
            <Row className="mt-2" gap="gap-1.5">
              <Chip tone="cocoa">Stage {recipe.stage}</Chip>
              <Chip tone="paper">
                <Clock className="h-3 w-3" aria-hidden />
                {totalMin} min
              </Chip>
              {verdict ? <SafetyChip verdict={verdict} size="sm" /> : null}
            </Row>
            {iron ? (
              <Sticker tone="butter" rotate={-2} className="mt-2.5">
                <Zap className="h-3 w-3" aria-hidden />
                Iron-rich
              </Sticker>
            ) : null}
          </div>
        </div>
      </Card>
    </Link>
  );
}
