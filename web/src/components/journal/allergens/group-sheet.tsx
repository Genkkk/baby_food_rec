"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-state";
import { daysSince, spotlightRecipeIdFor } from "@/lib/domain/allergens";
import { RECIPES } from "@/data/recipes";
import type { AllergenGroup } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import { Button, Card, Plate, Sheet } from "@/components/ui";
import { SourceLine } from "@/components/source-badge";
import { ReactionNotice } from "../reaction-notice";
import { useAllergenActions } from "../use-allergen-actions";
import { ButtonLink } from "../button-link";
import { MealArt, Pip } from "../art";
import { shortAllergenLabel } from "./allergen-grid";

type Step = "view" | "reaction" | "confirm-clear";

/**
 * One Big-9 group: where it stands and the one or two things the parent
 * can do about it — start it, clear it, log a reaction, or (with a confirm
 * that explains the implication) clear a reaction.
 */
export function GroupSheet({ group, onClose, onReaction }: { group: AllergenGroup | null; onClose: () => void; onReaction: (g: AllergenGroup) => void }) {
  const { state } = useApp();
  const { markReacted, markCleared, startObserving } = useAllergenActions();
  const [step, setStep] = useState<Step>("view");
  const [note, setNote] = useState("");

  const exposure = group ? state.exposures.find((e) => e.group === group) ?? null : null;
  const avoided = group ? (state.profile?.allergenAvoid ?? []).includes(group) : false;

  useEffect(() => {
    if (group) {
      setStep("view");
      setNote(exposure?.note ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group]);

  if (!group) return null;
  const name = shortAllergenLabel(group);
  const lower = name.toLowerCase();
  const status = exposure?.status === "reacted" ? "reacted" : avoided ? "avoided" : (exposure?.status ?? "untried");
  const observingAnother = state.exposures.some((e) => e.status === "observing" && e.group !== group);
  const spotlight = spotlightRecipeIdFor(group, RECIPES);
  const recipe = spotlight ? RECIPES.find((r) => r.id === spotlight) : null;
  const daysLeft = exposure ? Math.max(0, 2 - daysSince(exposure.firstTriedDate) + 1) : 0;

  const close = () => {
    setStep("view");
    onClose();
  };

  return (
    <Sheet
      open={group !== null}
      onClose={onClose}
      tone={status === "reacted" || step === "reaction" ? "berry" : status === "cleared" ? "mint" : "paper"}
      title={
        <span className="flex items-center gap-2">
          {name}
          <span className="text-[13px] font-normal capitalize text-cocoa-soft">
            {status === "observing" ? (daysLeft === 1 ? "watching · 1 day left" : `watching · ${daysLeft} days left`) : status}
          </span>
        </span>
      }
      footer={
        step === "view" ? (
          status === "untried" ? (
            <Button variant="lilac" full disabled={observingAnother} onClick={() => { startObserving(group); close(); }}>
              Start {lower} today
            </Button>
          ) : status === "observing" ? (
            <div className="flex flex-col gap-2">
              <Button variant="mint" full onClick={() => { markCleared(group); close(); }}>
                All good — clear it
              </Button>
              <Button variant="secondary" full className="text-berry-deep ring-berry/40 hover:ring-berry" onClick={() => setStep("reaction")}>
                Log a reaction
              </Button>
            </div>
          ) : status === "cleared" ? (
            <Button variant="secondary" full className="text-berry-deep ring-berry/40 hover:ring-berry" onClick={() => setStep("reaction")}>
              Report a reaction
            </Button>
          ) : status === "reacted" ? (
            <Button variant="secondary" full onClick={() => setStep("confirm-clear")}>
              Clear reaction…
            </Button>
          ) : (
            <ButtonLink href="/me" variant="secondary" full>
              Manage allergies in Me
            </ButtonLink>
          )
        ) : step === "reaction" ? (
          <div className="flex flex-col gap-2">
            <Button variant="berry" full onClick={() => { markReacted(group, note.trim() || undefined); close(); }}>
              Mark {lower} as reacted
            </Button>
            <Button variant="ghost" full onClick={() => setStep("view")}>
              Back
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Button variant="mint" full onClick={() => { markCleared(group); close(); }}>
              Yes, clear it
            </Button>
            <Button variant="ghost" full onClick={() => setStep("view")}>
              Cancel
            </Button>
          </div>
        )
      }
    >
      {step === "reaction" ? (
        <ReactionNotice group={group} suggested={[group]} onGroup={() => undefined} note={note} onNote={setNote} noteLabel={`What happened with ${lower}?`} />
      ) : step === "confirm-clear" ? (
        <div className="flex flex-col gap-3">
          <Card tone="berry" className="p-3">
            <p className="text-[15px] font-bold leading-snug text-cocoa">
              Clearing the reaction puts {lower} back on the table in every plan.
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-cocoa">
              Only do this if it was a mistake, or your pediatrician says {lower} is safe to try again. TinyTable
              can&apos;t tell whether an allergy has been outgrown.
            </p>
          </Card>
          <p className="text-[12px] leading-relaxed text-cocoa-faint">
            Educational information — not medical advice. Always check with your pediatrician, especially for allergies and feeding concerns.
          </p>
        </div>
      ) : status === "untried" ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <Pip mood="thinking" size={40} />
            <p className="text-[14px] leading-relaxed text-cocoa">
              {lower.charAt(0).toUpperCase() + lower.slice(1)} hasn&apos;t been tried yet. Pick a day with nothing else
              new on the table, start with about ½ teaspoon early in the day, and watch closely for the next 2 days.
            </p>
          </div>
          {observingAnother ? (
            <Card tone="butter" className="p-3 text-[13px] leading-relaxed text-cocoa">
              One new group at a time — finish watching {shortAllergenLabel(state.exposures.find((e) => e.status === "observing")!.group).toLowerCase()} first.
            </Card>
          ) : null}
          {recipe ? (
            <div className="flex items-center gap-3 rounded-[20px] bg-cream p-2 pl-2">
              <Plate size={52} tone="lilac">
                <MealArt recipeId={recipe.id} size={40} />
              </Plate>
              <span className="min-w-0 flex-1 font-display text-[15px] font-bold leading-tight text-cocoa">{recipe.name}</span>
              <ButtonLink href={`/recipes/${recipe.id}`} variant="secondary" className="shrink-0 px-4">
                See recipe
              </ButtonLink>
            </div>
          ) : null}
          <SourceLine sources={["AAP", "LEAP"]}>Early introduction, one group at a time, then keep serving it regularly.</SourceLine>
        </div>
      ) : status === "observing" ? (
        <div className="flex flex-col gap-3">
          <p className="text-[14px] leading-relaxed text-cocoa">
            First taste {formatDateShort(exposure!.firstTriedDate)}. {daysLeft === 1 ? "One more day" : `${daysLeft} more days`} to
            watch for rash, hives, vomiting or swelling. Keep the rest of the menu to foods already tolerated.
          </p>
          {exposure?.note ? <p className="text-[13px] text-cocoa-soft">Note: {exposure.note}</p> : null}
          <SourceLine sources={["AAP", "NHS"]}>Watch closely after a new allergen; serve it early in the day.</SourceLine>
        </div>
      ) : status === "cleared" ? (
        <div className="flex flex-col gap-3">
          <p className="text-[14px] leading-relaxed text-cocoa">
            Cleared{exposure?.resolvedAt ? ` on ${formatDateShort(exposure.resolvedAt)}` : ""}. Keep serving {lower} 2–3 times a
            week — regular exposure is what keeps tolerance.
          </p>
          {exposure?.note ? <p className="text-[13px] text-cocoa-soft">Note: {exposure.note}</p> : null}
          <SourceLine sources={["LEAP"]}>Sustained tolerance comes from continued exposure, not a single taste.</SourceLine>
        </div>
      ) : status === "reacted" ? (
        <div className="flex flex-col gap-3">
          <Card tone="paper" className="p-3">
            <p className="text-[15px] font-bold text-cocoa">
              Reacted{exposure?.resolvedAt ? ` on ${formatDateShort(exposure.resolvedAt)}` : ""}.
            </p>
            {exposure?.note ? <p className="mt-1 text-[13px] leading-relaxed text-cocoa">{exposure.note}</p> : null}
            <p className="mt-2 text-[13px] leading-relaxed text-cocoa-soft">
              {name} is on the avoid list — every plan, swap and recipe skips it until you clear the reaction.
            </p>
          </Card>
          <p className="text-[13px] leading-relaxed text-cocoa-soft">
            If it happens again and is severe, call emergency services. Talk to your pediatrician before offering {lower} again.
          </p>
          <p className="text-[12px] leading-relaxed text-cocoa-faint">
            Educational information — not medical advice. Always check with your pediatrician, especially for allergies and feeding concerns.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-[14px] leading-relaxed text-cocoa">
            {name} is on the avoid list from your baby&apos;s profile, so it never appears in a plan. You can change
            this in Me.
          </p>
        </div>
      )}
    </Sheet>
  );
}

