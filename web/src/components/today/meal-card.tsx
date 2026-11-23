"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui";
import { ALLERGEN_LABELS, MEAL_SLOT_LABELS, type MealSlot, type PlanPick, type Recipe } from "@/lib/domain/types";
import { ArrowRightLeft, Check, Clock, Flame, Heart, Sparkles, X } from "lucide-react";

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
  swapFailed,
  onMarkAllergenTried,
  allergenAlreadyLogged,
  onReject,
  onUndoReject,
  rejected,
  emptyReason,
  units,
}: {
  slot: MealSlot;
  pick: PlanPick | null;
  recipe: Recipe | null;
  onSwap: () => void;
  swapping: boolean;
  /** US-10: swap ran but no safe alternative existed. */
  swapFailed?: boolean;
  onMarkAllergenTried?: () => void;
  allergenAlreadyLogged?: boolean;
  onReject?: () => void;
  onUndoReject?: () => void;
  rejected?: boolean;
  /** US-13: plain-English reason from the agent for an empty slot. */
  emptyReason?: string | null;
  units: "us" | "metric";
}) {
  const [served, setServed] = useState(false);
  const introduces = pick?.introducesAllergen;

  return (
    <article
      className={
        "card-lift card relative p-5 " +
        (introduces ? "border-peach/60 bg-peach-soft/40 " : "") +
        (rejected ? "opacity-70 " : "")
      }
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="label text-ink-soft">
          {EMOJI[slot]} {MEAL_SLOT_LABELS[slot]}
        </h2>
        {introduces && (
          <span className="label inline-flex items-center gap-1 rounded-full bg-peach-deep px-2.5 py-1 text-white">
            <Sparkles className="h-3 w-3" aria-hidden />
            first {ALLERGEN_LABELS[introduces].toLowerCase()}
          </span>
        )}
      </div>

      {pick && recipe ? (
        <>
          <Link
            href={"/recipes/" + recipe.id}
            className="mt-2 flex min-h-9 items-center font-display text-xl font-bold leading-snug text-ink hover:text-peach-deep transition-colors"
          >
            {recipe.name}
          </Link>

          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{pick.reason}</p>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs font-bold text-ink-soft">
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
                <p key={n} className="rounded-2xl bg-honey-soft/70 px-3.5 py-2.5 text-xs leading-relaxed text-honey-deep">
                  {n}
                </p>
              ))}
            </div>
          )}

          {rejected ? (
            <p role="status" aria-live="polite" className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-rose-soft px-3.5 py-2.5 text-[12px] font-semibold text-rose">
              <span>Marked as rejected — TinyTable will avoid this for ~10 days.</span>
              {onUndoReject && (
                <button type="button" onClick={onUndoReject} className="shrink-0 rounded-full bg-card px-2.5 py-1 text-xs font-bold text-ink-soft hover:text-ink">
                  Undo
                </button>
              )}
            </p>
          ) : (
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
              {onReject && !served && (
                <Button variant="ghost" size="sm" onClick={onReject} aria-label={"Reject " + recipe.name}>
                  <X className="h-3.5 w-3.5" aria-hidden />
                  Rejected
                </Button>
              )}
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
          )}

          {swapFailed && (
            <p role="alert" aria-live="polite" className="mt-3 rounded-2xl border border-honey/50 bg-honey-soft px-3.5 py-2.5 text-[12px] font-semibold leading-relaxed text-honey-deep">
              No safe swap for this slot with your current filters — keeping this meal. Try loosening a rule in Settings.
            </p>
          )}
        </>
      ) : (
        <div className="mt-3">
          <div role="status" aria-live="polite" className="rounded-2xl border-2 border-dashed border-line px-4 py-5 text-center">
            <p className="text-sm text-ink-faint">
              {swapping ? "Finding something lovely…" : emptyReason ?? "No safe pick for this slot with your current filters."}
            </p>
          </div>
          {!swapping && (
            <div className="mt-3 flex justify-center gap-2">
              <Button variant="secondary" size="sm" onClick={onSwap} disabled={swapping}>
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden />
                Try again
              </Button>
              <Link href="/settings">
                <Button variant="ghost" size="sm">Adjust filters</Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
