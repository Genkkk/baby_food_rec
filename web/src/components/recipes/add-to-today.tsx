"use client";

/**
 * AddToToday: "Add to today" (brief §4.5).
 *
 * Opens a sheet to choose which of today's slots this recipe takes,
 * re-runs the safety engine on confirm, shows a block verbatim (and changes
 * nothing) if the engine says no, and otherwise swaps the pick in through
 * the app state with an Undo toast. No plan today, or no profile, means a
 * clear way to set the table first.
 */

import { CalendarPlusIcon, CheckCircleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button, ButtonLink, Callout, Dish, Segmented, Sheet, useToast } from "@/components/ds";
import { FOOD_INDEX } from "@/components/explore/lookup-engine";
import { useApp } from "@/lib/app-state";
import { checkRecipe, introducedAllergens } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { localIsoDate } from "@/lib/domain/tracking";
import { SLOT_ORDER, type MealSlot, type Recipe } from "@/lib/domain/types";
import { recipeName, slotLabel } from "@/lib/format";

export function AddToToday({ recipe }: { recipe: Recipe }) {
  const app = useApp();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<MealSlot | null>(null);
  const [blocked, setBlocked] = useState<string[] | null>(null);
  const [added, setAdded] = useState<MealSlot | null>(null);

  const today = localIsoDate();
  const planToday = app.state.plan?.date === today ? app.state.plan : null;
  const profile = app.state.profile;
  const filled = planToday !== null ? SLOT_ORDER.filter((s) => planToday.meals[s] != null) : [];
  const slotChoices = filled.length > 0 ? filled : SLOT_ORDER;
  const preferred = slotChoices.find((s) => recipe.mealSlots.includes(s)) ?? slotChoices[0] ?? null;
  const effectiveSlot = slot ?? preferred;
  const current = effectiveSlot !== null && planToday ? planToday.meals[effectiveSlot] ?? null : null;
  const ready = planToday !== null && profile !== null;

  const close = () => {
    setOpen(false);
    setBlocked(null);
  };

  const confirm = () => {
    if (effectiveSlot === null || !profile) return;
    const verdict = checkRecipe(recipe, FOOD_INDEX, {
      ageMonths: ageInMonths(profile.birthDate),
      profile: { allergenAvoid: profile.allergenAvoid },
      exposures: app.state.exposures,
    });
    if (verdict.blocked) {
      setBlocked(verdict.messages);
      return;
    }
    const previous = planToday?.meals[effectiveSlot] ?? null;
    const target = effectiveSlot;
    app.swapMealInPlan(target, {
      recipeId: recipe.id,
      reason: "You picked this one",
      safetyNotes: verdict.warnings,
      introducesAllergen: introducedAllergens(recipe, FOOD_INDEX, app.state.exposures, profile.allergenAvoid)[0] ?? null,
    });
    setBlocked(null);
    setAdded(target);
    setSlot(null);
    setOpen(false);
    toast.show({
      message: "Added to today's " + slotLabel(target).toLowerCase(),
      action: {
        label: "Undo",
        onClick: () => {
          app.swapMealInPlan(target, previous);
          setAdded(null);
        },
      },
    });
  };

  return (
    <div>
      <Button
        variant="secondary"
        size="lg"
        block
        icon={added !== null ? <CheckCircleIcon size={20} weight="fill" className="text-brand" aria-hidden /> : <CalendarPlusIcon size={20} aria-hidden />}
        onClick={() => setOpen(true)}
      >
        {added !== null ? "On today's " + slotLabel(added).toLowerCase() : "Add to today"}
      </Button>
      {added !== null ? (
        <p className="sr-only" role="status">
          Added to today&rsquo;s {slotLabel(added).toLowerCase()}
        </p>
      ) : null}

      <Sheet
        open={open}
        onClose={close}
        title="Add to today"
        description={ready ? recipe.name + " takes one seat at today's table." : undefined}
        footer={
          ready ? (
            <Button block size="lg" onClick={confirm} disabled={effectiveSlot === null}>
              {effectiveSlot !== null ? "Add to " + slotLabel(effectiveSlot).toLowerCase() : "Add it"}
            </Button>
          ) : undefined
        }
      >
        {!ready ? (
          <div className="flex flex-col gap-4">
            <p className="t-callout text-fg-muted">
              {profile === null
                ? "Add your baby's birthday first. Then this recipe can take a seat, checked against the safety rules."
                : "There's no plan for today yet. Set the table first, then this recipe can slot straight in."}
            </p>
            <ButtonLink href={profile === null ? "/onboarding" : "/today"} onClick={() => setOpen(false)} block size="lg">
              {profile === null ? "Add birthday" : "Set today's plan first"}
            </ButtonLink>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <Segmented
              label="Meal to replace"
              options={slotChoices.map((s) => ({ value: s, label: slotLabel(s) }))}
              value={effectiveSlot ?? slotChoices[0]}
              onChange={(s) => {
                setSlot(s);
                setBlocked(null);
              }}
            />
            {current ? (
              <div className="flex items-center gap-3 rounded-control bg-sunken px-3 py-2.5">
                <Dish recipeId={current.recipeId} size={40} halo={false} />
                <p className="t-footnote min-w-0 text-fg-muted">
                  Replaces <span className="font-semibold text-fg">{recipeName(current.recipeId) || "the current pick"}</span>
                </p>
              </div>
            ) : null}
            {blocked !== null ? (
              <Callout tone="danger" title="This one can't go on the table">
                <ul className="space-y-1">
                  {blocked.map((m) => (
                    <li key={m} className="text-fg">
                      {m}
                    </li>
                  ))}
                </ul>
              </Callout>
            ) : null}
          </div>
        )}
      </Sheet>
    </div>
  );
}
