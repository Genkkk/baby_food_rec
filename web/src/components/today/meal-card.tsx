"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui";
import { ALLERGEN_LABELS, MEAL_SLOT_LABELS, type MealSlot, type PlanPick, type Recipe } from "@/lib/domain/types";
import { ArrowRightLeft, Check, Clock, Egg, Flame, Link2 } from "lucide-react";

const TIME_MARKERS: Record<MealSlot, string> = {
  breakfast: "07:00",
  lunch: "12:00",
  snack: "15:30",
  dinner: "18:00",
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
    <article className="relative pl-16 sm:pl-20">
      {/* rail node */}
      <div className="absolute left-0 top-1.5 flex flex-col items-center">
        <span
          className={
            "flex h-10 w-10 items-center justify-center rounded-xl border font-mono text-[10px] font-semibold " +
            (introduces
              ? "border-apricot/60 bg-apricot/10 text-apricot animate-pulse-soft"
              : introduces === undefined
                ? "border-line bg-ink-2 text-text-low"
                : "border-lime/40 bg-lime/10 text-lime")
          }
          aria-hidden
        >
          {TIME_MARKERS[slot]}
        </span>
      </div>

      <div
        className={
          "panel-raised rounded-2xl p-5 " +
          (introduces ? "border-apricot/30" : "")
        }
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="hud text-text-low">{MEAL_SLOT_LABELS[slot]}</h3>
          {introduces && (
            <span className="hud inline-flex items-center gap-1.5 rounded-md border border-apricot/40 bg-apricot/10 px-2 py-1 text-apricot">
              <Egg className="h-3 w-3" aria-hidden />
              first {ALLERGEN_LABELS[introduces].toLowerCase()}
            </span>
          )}
        </div>

        {pick && recipe ? (
          <>
            <Link
              href={"/recipes/" + recipe.id}
              className="mt-2.5 block font-display text-[1.35rem] leading-tight text-text-hi hover:text-lime transition-colors"
            >
              {recipe.name}
            </Link>

            <p className="mt-2 text-[13px] leading-relaxed text-text-mid">{pick.reason}</p>

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <span className="hud inline-flex items-center gap-1.5 rounded-md border border-line bg-white/[0.03] px-2 py-1 text-text-mid">
                <Clock className="h-3 w-3" aria-hidden />
                {recipe.prepMin + recipe.cookMin <= 0
                  ? "no cook"
                  : recipe.prepMin + recipe.cookMin <= 10
                    ? recipe.prepMin + recipe.cookMin + " MIN"
                    : recipe.prepMin + "+" + recipe.cookMin + " MIN"}
              </span>
              {(recipe.nutritionPerServing.ironMg ?? 0) >= 1.5 && (
                <span className="hud inline-flex items-center gap-1.5 rounded-md border border-lime/30 bg-lime/10 px-2 py-1 text-lime">
                  <Flame className="h-3 w-3" aria-hidden />
                  IRON {recipe.nutritionPerServing.ironMg?.toFixed(1)} MG
                </span>
              )}
              <span className="hud rounded-md border border-line bg-white/[0.03] px-2 py-1 text-text-mid">
                {recipe.texture.replace(/_/g, " ").toUpperCase()}
              </span>
            </div>

            {pick.safetyNotes.length > 0 && (
              <div className="mt-3.5 space-y-1.5">
                {pick.safetyNotes.map((n) => (
                  <p
                    key={n}
                    className="rounded-lg border border-apricot/20 bg-apricot/5 px-3 py-2 text-[11.5px] leading-relaxed text-apricot"
                  >
                    {n}
                  </p>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={onSwap} disabled={swapping}>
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
                  <Link2 className="h-3.5 w-3.5" aria-hidden />
                  {allergenAlreadyLogged ? "In tracker" : "Log first taste"}
                </Button>
              )}
            </div>
          </>
        ) : (
          <div className="mt-3">
            <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-text-low">
              {swapping
                ? "Searching candidates…"
                : "No safe pick for this slot — loosen filters or add more foods."}
            </p>
            <div className="mt-3 flex justify-center">
              <Button variant="outline" size="sm" onClick={onSwap} disabled={swapping}>
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden />
                {swapping ? "Swapping…" : "Try again"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
