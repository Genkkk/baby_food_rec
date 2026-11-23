"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui";
import { ALLERGEN_LABELS, MEAL_SLOT_LABELS, type MealSlot, type PlanPick, type Recipe } from "@/lib/domain/types";
import { ArrowRightLeft, Check, Clock, Flame, Heart, Sparkles } from "lucide-react";

const EMOJI: Record<MealSlot, string> = {
  breakfast: "🌅",
  lunch: "☀️",
  snack: "🫧",
  dinner: "🌙",
};

export function MealCard({
  slot,
  pick,
  recipe,
  onSwap,
  swapping,
  onMarkAllergenTried,
  allergenAlreadyLogged,
  units,
}: {
  slot: MealSlot;
  pick: PlanPick | null;
  recipe: Recipe | null;
  onSwap: () => void;
  swapping: boolean;
  onMarkAllergenTried?: () => void;
  allergenAlreadyLogged?: boolean;
  units: "us" | "metric";
}) {
  const [served, setServed] = useState(false);
  const introduces = pick?.introducesAllergen;

  return (
    <article
      className={
        "card-lift card relative p-5 " +
        (introduces ? "border-peach/60 bg-peach-soft/40" : "")
      }
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="label text-ink-soft">
          {EMOJI[slot]} {MEAL_SLOT_LABELS[slot]}
        </h3>
        {introduces && (
          <span className="label inline-flex items-center gap-1 rounded-full bg-peach px-2.5 py-1 text-white">
            <Sparkles className="h-3 w-3" aria-hidden />
            first {ALLERGEN_LABELS[introduces].toLowerCase()}
          </span>
        )}
      </div>

      {pick && recipe ? (
        <>
          <Link
            href={"/recipes/" + recipe.id}
            className="mt-2 block font-display text-xl font-bold leading-snug text-ink hover:text-peach-deep transition-colors"
          >
            {recipe.name}
          </Link>

          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{pick.reason}</p>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-ink-soft">
            <span className="inline-flex items-center gap-1 rounded-full bg-bg-warm px-2.5 py-1">
              <Clock className="h-3 w-3" aria-hidden />
              {recipe.prepMin + recipe.cookMin <= 0
                ? "no cook"
                : recipe.prepMin + recipe.cookMin <= 10
                  ? recipe.prepMin + recipe.cookMin + " min"
                  : recipe.prepMin + " prep · " + recipe.cookMin + " cook"}
            </span>
            {(recipe.nutritionPerServing.ironMg ?? 0) >= 1.5 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-peach-soft px-2.5 py-1 text-peach-deep">
                <Flame className="h-3 w-3" aria-hidden />
                iron {recipe.nutritionPerServing.ironMg?.toFixed(1)} mg
              </span>
            )}
            <span className="rounded-full bg-sage-soft px-2.5 py-1 text-sage-deep">
              {recipe.texture.replace(/_/g, " ")}
            </span>
          </div>

          {pick.safetyNotes.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {pick.safetyNotes.map((n) => (
                <p key={n} className="rounded-2xl bg-honey-soft/70 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-honey-deep">
                  {n}
                </p>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onSwap} disabled={swapping}>
              <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden />
              {swapping ? "Swapping…" : "Swap"}
            </Button>
            <Button
              variant={served ? "primary" : "ghost"}
              size="sm"
              onClick={() => setServed(true)}
              disabled={served}
            >
              <Check className="h-3.5 w-3.5" aria-hidden />
              {served ? "Served" : "Mark served"}
            </Button>
            {introduces && onMarkAllergenTried && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onMarkAllergenTried}
                disabled={allergenAlreadyLogged}
              >
                <Heart className="h-3.5 w-3.5" aria-hidden />
                {allergenAlreadyLogged ? "In tracker" : "Log first taste"}
              </Button>
            )}
          </div>
        </>
      ) : (
        <div className="mt-3">
          <p className="rounded-2xl border-2 border-dashed border-line px-4 py-5 text-center text-sm text-ink-faint">
            {swapping ? "Finding something lovely…" : "No safe pick for this slot — loosen filters or add more foods."}
          </p>
          <div className="mt-3 flex justify-center">
            <Button variant="secondary" size="sm" onClick={onSwap} disabled={swapping}>
              <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden />
              {swapping ? "Swapping…" : "Try again"}
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}
