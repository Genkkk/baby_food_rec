"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Chip } from "@/components/ui";
import { ALLERGEN_LABELS, type MealSlot, type PlanPick, type Recipe } from "@/lib/domain/types";
import { MEAL_SLOT_LABELS } from "@/lib/domain/types";
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  Clock,
  Egg,
  Flame,
  Link2,
} from "lucide-react";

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

  return (
    <article
      className={
        "group relative rounded-3xl border-2 bg-paper p-5 transition-shadow hover:shadow-[var(--shadow-lift)] " +
        (pick?.introducesAllergen ? "border-clay/40" : "border-ink/10")
      }
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold uppercase tracking-widest text-ink-soft">
          {MEAL_SLOT_LABELS[slot]}
        </h3>
        {pick?.introducesAllergen && (
          <Chip tone="clay">
            <Egg className="h-3 w-3" aria-hidden />
            first {ALLERGEN_LABELS[pick.introducesAllergen].toLowerCase()}
          </Chip>
        )}
      </div>

      {pick && recipe ? (
        <>
          <Link
            href={"/recipes/" + recipe.id}
            className="mt-2 block font-display text-xl font-semibold leading-snug text-forest hover:underline decoration-clay decoration-2 underline-offset-4"
          >
            {recipe.name}
          </Link>

          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{pick.reason}</p>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-bold text-ink-soft">
            <span className="inline-flex items-center gap-1 rounded-full bg-cream-deep px-2 py-1">
              <Clock className="h-3 w-3" aria-hidden />
              {recipe.prepMin + recipe.cookMin <= 0
                ? "no cook"
                : recipe.prepMin + recipe.cookMin <= 10
                  ? recipe.prepMin + recipe.cookMin + " min"
                  : recipe.prepMin + " prep · " + recipe.cookMin + " cook"}
            </span>
            {(recipe.nutritionPerServing.ironMg ?? 0) >= 1.5 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#fbe4da] px-2 py-1 text-clay-deep">
                <Flame className="h-3 w-3" aria-hidden />
                iron {recipe.nutritionPerServing.ironMg?.toFixed(1)} mg
              </span>
            )}
            {recipe.texture && (
              <span className="rounded-full bg-sage-soft px-2 py-1 text-forest">
                {recipe.texture.replace("_", " ")}
              </span>
            )}
          </div>

          {pick.safetyNotes.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {pick.safetyNotes.map((n) => (
                <p
                  key={n}
                  className="flex items-start gap-1.5 rounded-xl bg-apricot-soft/70 px-3 py-2 text-[11px] leading-relaxed text-[#7a5410]"
                >
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                  {n}
                </p>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={onSwap}
              disabled={swapping}
            >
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
            {pick.introducesAllergen && onMarkAllergenTried && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onMarkAllergenTried}
                disabled={allergenAlreadyLogged}
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden />
                {allergenAlreadyLogged ? "Logged in tracker" : "Log first taste"}
              </Button>
            )}
          </div>
        </>
      ) : (
        <div className="mt-3">
          <p className="rounded-xl border-2 border-dashed border-ink/15 px-3 py-4 text-center text-sm text-ink-soft/70">
            {swapping
              ? "Finding something great…"
              : "No safe pick for this slot — loosen filters or check back after adding more foods."}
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
