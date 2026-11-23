"use client";

/**
 * AddToToday — "Add to today's table" (brief §4.5).
 *
 * Opens a sheet to choose which of today's filled slots this recipe
 * replaces, re-runs the safety engine on confirm, shows a block verbatim
 * (and changes nothing) if the engine says no, and otherwise swaps the pick
 * in through the app state. No plan today → offer to set the table first.
 */

import Link from "next/link";
import { useState } from "react";
import { FOOD_INDEX } from "@/components/explore/lookup-engine";
import { Button, Card, Segmented, Sheet } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { recipeName, slotLabel } from "@/lib/format";
import { checkRecipe, introducedAllergens } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { localIsoDate } from "@/lib/domain/tracking";
import { SLOT_ORDER, type MealSlot, type Recipe } from "@/lib/domain/types";

export function AddToToday({ recipe }: { recipe: Recipe }) {
  const app = useApp();
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<MealSlot | null>(null);
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);
  const [added, setAdded] = useState<MealSlot | null>(null);

  const today = localIsoDate();
  const planToday = app.state.plan?.date === today ? app.state.plan : null;
  const profile = app.state.profile;
  const filled = planToday !== null ? SLOT_ORDER.filter((s) => planToday.meals[s] != null) : [];
  const slotChoices = filled.length > 0 ? filled : SLOT_ORDER;
  const effectiveSlot = slot ?? slotChoices[0] ?? null;

  const confirm = () => {
    if (effectiveSlot === null || !profile) return;
    const verdict = checkRecipe(recipe, FOOD_INDEX, {
      ageMonths: ageInMonths(profile.birthDate),
      profile: { allergenAvoid: profile.allergenAvoid },
      exposures: app.state.exposures,
    });
    if (verdict.blocked) {
      setBlockedMsg(verdict.messages.join(" "));
      return;
    }
    app.swapMealInPlan(effectiveSlot, {
      recipeId: recipe.id,
      reason: "You picked this one",
      safetyNotes: verdict.warnings,
      introducesAllergen:
        introducedAllergens(recipe, FOOD_INDEX, app.state.exposures, profile.allergenAvoid)[0] ?? null,
    });
    setBlockedMsg(null);
    setAdded(effectiveSlot);
    setSlot(null);
    setOpen(false);
  };

  return (
    <div>
      {added !== null ? (
        <p className="mb-2 text-center text-[13px] font-bold text-mint-deep" role="status">
          Added to today&rsquo;s {slotLabel(added).toLowerCase()} ✓
        </p>
      ) : null}
      <Button variant="secondary" full onClick={() => setOpen(true)}>
        Add to today&rsquo;s table
      </Button>

      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          setBlockedMsg(null);
        }}
        title="Add to today's table"
      >
        {planToday === null || profile === null ? (
          <div className="flex flex-col gap-4">
            <p className="text-[13px] leading-relaxed text-cocoa-soft">
              {profile === null
                ? "Add your baby's birthday first and this recipe can take a seat — I'll check it against the safety rules too."
                : "There's no plan for today yet. Set the table first, then this recipe can slot straight in."}
            </p>
            <Link
              href={profile === null ? "/onboarding" : "/today"}
              onClick={() => setOpen(false)}
              className="inline-flex h-12 w-full items-center justify-center rounded-full bg-peach font-display text-[15px] font-bold text-white shadow-pop transition-all hover:bg-peach-deep"
            >
              {profile === null ? "Add birthday" : "Set today's plan first"}
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <p className="text-[13px] leading-relaxed text-cocoa-soft">
              {recipe.name} takes one seat — pick the slot it replaces.
            </p>
            <Segmented
              ariaLabel="Slot to replace"
              options={slotChoices.map((s) => ({ value: s, label: slotLabel(s) }))}
              value={effectiveSlot ?? slotChoices[0]}
              onChange={(s) => {
                setSlot(s);
                setBlockedMsg(null);
              }}
            />
            {effectiveSlot !== null && planToday.meals[effectiveSlot] != null ? (
              <p className="text-[12px] text-cocoa-faint">
                Replaces{" "}
                {recipeName(planToday.meals[effectiveSlot]?.recipeId ?? null) || "the current pick"}
              </p>
            ) : null}
            {blockedMsg !== null ? (
              <Card tone="berry" className="p-3">
                <p className="text-[13px] font-bold leading-relaxed text-berry-deep">{blockedMsg}</p>
              </Card>
            ) : null}
            <Button full onClick={confirm}>
              Add it
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
