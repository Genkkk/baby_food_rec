"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui";
import { ALLERGEN_LABELS, MEAL_SLOT_LABELS, type MealSlot, type PlanPick, type Recipe } from "@/lib/domain/types";
import { ArrowRightLeft, Check, Clock, Flame, X } from "lucide-react";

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
}: {
  slot: MealSlot;
  pick: PlanPick | null;
  recipe: Recipe | null;
  onSwap: () => void;
  swapping: boolean;
  swapFailed?: boolean;
  onMarkAllergenTried?: () => void;
  allergenAlreadyLogged?: boolean;
  onReject?: () => void;
  onUndoReject?: () => void;
  rejected?: boolean;
  emptyReason?: string | null;
  units: "us" | "metric";
}) {
  const [served, setServed] = useState(false);
  const introduces = pick?.introducesAllergen;

  return (
    <article className={"card p-4 " + (introduces ? "border-amber/40 bg-amber-soft/30 " : "") + (rejected ? "opacity-60" : "")}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold text-ink-soft">{MEAL_SLOT_LABELS[slot]}</h2>
        {introduces && (
          <span className="rounded-full bg-amber px-2 py-0.5 text-[11px] font-semibold text-white">
            first {ALLERGEN_LABELS[introduces].toLowerCase()}
          </span>
        )}
      </div>

      {pick && recipe ? (
        <>
          <Link
            href={"/recipes/" + recipe.id}
            className="mt-1.5 flex min-h-9 items-center font-semibold leading-snug text-ink underline-offset-2 hover:underline"
          >
            {recipe.name}
          </Link>

          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{pick.reason}</p>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
            <span className="nums inline-flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden />
              {recipe.prepMin + recipe.cookMin <= 0 ? "no cook" : recipe.prepMin + recipe.cookMin + " min"}
            </span>
            {(recipe.nutritionPerServing.ironMg ?? 0) >= 1.5 && (
              <span className="nums inline-flex items-center gap-1 text-amber-deep">
                <Flame className="h-3 w-3" aria-hidden />
                {recipe.nutritionPerServing.ironMg?.toFixed(1)} mg iron
              </span>
            )}
            <span className="text-ink-faint">{recipe.texture.replace(/_/g, " ")}</span>
          </div>

          {pick.safetyNotes.length > 0 && (
            <div className="mt-2.5 space-y-1.5">
              {pick.safetyNotes.map((n) => (
                <p key={n} className="rounded-lg bg-amber-soft px-3 py-2 text-[12px] leading-relaxed text-amber-deep">{n}</p>
              ))}
            </div>
          )}

          {rejected ? (
            <p role="status" aria-live="polite" className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-berry-soft px-3 py-2 text-[13px] font-medium text-berry">
              <span>Rejected. Avoided for about 10 days.</span>
              {onUndoReject && (
                <button type="button" onClick={onUndoReject} className="rounded bg-card px-2 py-0.5 text-xs font-semibold text-ink-soft hover:text-ink">
                  Undo
                </button>
              )}
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={onSwap} disabled={swapping}>
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden />
                {swapping ? "Swapping" : "Swap"}
              </Button>
              <Button variant={served ? "primary" : "ghost"} size="sm" onClick={() => setServed(true)} disabled={served}>
                <Check className="h-3.5 w-3.5" aria-hidden />
                {served ? "Served" : "Served?"}
              </Button>
              {onReject && !served && (
                <Button variant="ghost" size="sm" onClick={onReject} aria-label={"Reject " + recipe.name}>
                  <X className="h-3.5 w-3.5" aria-hidden />
                  Rejected
                </Button>
              )}
              {introduces && onMarkAllergenTried && (
                <Button variant="ghost" size="sm" onClick={onMarkAllergenTried} disabled={allergenAlreadyLogged}>
                  {allergenAlreadyLogged ? "Logged" : "Log first taste"}
                </Button>
              )}
            </div>
          )}

          {swapFailed && (
            <p role="alert" aria-live="polite" className="mt-2.5 rounded-lg border border-amber/30 bg-amber-soft px-3 py-2 text-[13px] font-medium text-amber-deep">
              No safe swap for this meal under your current rules. Keeping this one.
            </p>
          )}
        </>
      ) : (
        <div className="mt-2">
          <p role="status" aria-live="polite" className="rounded-lg border border-dashed border-line-strong px-3 py-4 text-center text-[13px] text-ink-faint">
            {swapping ? "Finding an alternative" : emptyReason ?? "No safe option for this meal under your current rules."}
          </p>
          {!swapping && (
            <div className="mt-2.5 flex justify-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={onSwap}>
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden />Try again
              </Button>
              <Link href="/settings"><Button variant="ghost" size="sm">Adjust rules</Button></Link>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
