"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-state";
import { daysSince, spotlightRecipeIdFor } from "@/lib/domain/allergens";
import { RECIPES } from "@/data/recipes";
import type { AllergenGroup } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import { Button, ButtonLink, Callout, Dish, Panel, Sheet, useToast } from "@/components/ds";
import { AllergenSticker } from "@/components/safety/allergen-sticker";
import { SourceLine } from "@/components/source-badge";
import { DISCLAIMER_COPY, ReactionNotice } from "../reaction-notice";
import { useAllergenActions } from "../use-allergen-actions";
import { shortAllergenLabel } from "./allergen-grid";

type Step = "view" | "reaction" | "confirm-clear";

/**
 * One Big-9 group: where it stands and the one or two things the parent can
 * do about it: start it, clear it, log a reaction, or (behind a confirm
 * that explains the implication, the one irreversible-feeling step) clear
 * a reaction.
 */
export function GroupSheet({ group, onClose }: { group: AllergenGroup | null; onClose: () => void; onReaction?: (g: AllergenGroup) => void }) {
  const { state } = useApp();
  const toast = useToast();
  const { markReacted, markCleared, startObserving } = useAllergenActions();
  const [step, setStep] = useState<Step>("view");
  const [note, setNote] = useState("");
  // Keep the last group while the sheet animates out.
  const [shown, setShown] = useState<AllergenGroup | null>(group);

  useEffect(() => {
    if (group) {
      setShown(group);
      setStep("view");
      setNote(state.exposures.find((e) => e.group === group)?.note ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group]);

  if (!shown) return null;
  const g = shown;
  const exposure = state.exposures.find((e) => e.group === g) ?? null;
  const avoided = (state.profile?.allergenAvoid ?? []).includes(g);
  const name = shortAllergenLabel(g);
  const lower = name.toLowerCase();
  const status = exposure?.status === "reacted" ? "reacted" : avoided ? "avoided" : (exposure?.status ?? "untried");
  const observingOther = state.exposures.find((e) => e.status === "observing" && e.group !== g) ?? null;
  const spotlight = spotlightRecipeIdFor(g, RECIPES);
  const recipe = spotlight ? RECIPES.find((r) => r.id === spotlight) : null;
  const daysLeft = exposure ? Math.max(0, 2 - daysSince(exposure.firstTriedDate) + 1) : 0;

  const statusLine =
    status === "observing"
      ? `Watching, ${daysLeft === 1 ? "1 day left" : `${daysLeft} days left`}`
      : status === "untried"
        ? "Not tried yet"
        : status === "cleared"
          ? "Cleared"
          : status === "reacted"
            ? "Reacted"
            : "On the avoid list";

  const close = () => {
    setStep("view");
    onClose();
  };

  return (
    <Sheet
      open={group !== null}
      onClose={onClose}
      title={step === "reaction" ? `A reaction to ${lower}` : step === "confirm-clear" ? `Clear the ${lower} reaction?` : name}
      description={step === "view" ? statusLine : undefined}
      footer={
        step === "view" ? (
          status === "untried" ? (
            <Button
              size="lg"
              block
              disabled={observingOther !== null}
              onClick={() => {
                startObserving(g);
                toast.show({ message: `${name} started. Watching for 2 days.` });
                close();
              }}
            >
              Start {lower} today
            </Button>
          ) : status === "observing" ? (
            <div className="flex flex-col gap-2">
              <Button
                size="lg"
                block
                onClick={() => {
                  markCleared(g);
                  toast.show({ message: `${name} cleared. Keep it in rotation.` });
                  close();
                }}
              >
                All good, clear it
              </Button>
              <Button variant="secondary" block className="text-danger" onClick={() => setStep("reaction")}>
                Log a reaction
              </Button>
            </div>
          ) : status === "cleared" ? (
            <Button variant="secondary" size="lg" block className="text-danger" onClick={() => setStep("reaction")}>
              Report a reaction
            </Button>
          ) : status === "reacted" ? (
            <Button variant="secondary" size="lg" block onClick={() => setStep("confirm-clear")}>
              Clear reaction…
            </Button>
          ) : (
            <ButtonLink href="/me" variant="secondary" size="lg" block>
              Manage allergies in Me
            </ButtonLink>
          )
        ) : step === "reaction" ? (
          <div className="flex flex-col gap-2">
            <Button
              variant="danger"
              size="lg"
              block
              onClick={() => {
                markReacted(g, note.trim() || undefined);
                toast.show({ message: `${name} is on the avoid list` });
                close();
              }}
            >
              Mark {lower} as reacted
            </Button>
            <Button variant="plain" block onClick={() => setStep("view")}>
              Back
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Button
              size="lg"
              block
              onClick={() => {
                markCleared(g);
                toast.show({ message: `${name} is back on the menu` });
                close();
              }}
            >
              Yes, clear it
            </Button>
            <Button variant="plain" block onClick={() => setStep("view")}>
              Cancel
            </Button>
          </div>
        )
      }
    >
      {step === "reaction" ? (
        <ReactionNotice group={g} suggested={[g]} onGroup={() => undefined} note={note} onNote={setNote} noteLabel={`What happened with ${lower}?`} lockGroup />
      ) : step === "confirm-clear" ? (
        <div className="flex flex-col gap-4">
          <Callout tone="warn" title={`Clearing the reaction puts ${lower} back on the table in every plan.`}>
            Only do this if it was a mistake, or your pediatrician says {lower} is safe to try again. TinyTable can&apos;t tell whether an allergy
            has been outgrown.
          </Callout>
          <p className="t-footnote text-fg-muted">{DISCLAIMER_COPY}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <AllergenSticker group={g} status={status} daysLeft={status === "observing" ? daysLeft : undefined} size={64} showLabel={false} />
            <p className="t-callout min-w-0 flex-1 text-fg-muted">
              {status === "untried"
                ? `Pick a day with nothing else new on the table. Start with about ½ teaspoon early in the day, and watch closely for the next 2 days.`
                : status === "observing"
                  ? `First taste ${formatDateShort(exposure!.firstTriedDate)}. ${daysLeft === 1 ? "One more day" : `${daysLeft} more days`} to watch for rash, hives, vomiting or swelling.`
                  : status === "cleared"
                    ? `Cleared${exposure?.resolvedAt ? ` on ${formatDateShort(exposure.resolvedAt)}` : ""}. Keep serving ${lower} 2 to 3 times a week. Regular exposure keeps tolerance.`
                    : status === "reacted"
                      ? `Reacted${exposure?.resolvedAt ? ` on ${formatDateShort(exposure.resolvedAt)}` : ""}. Talk to your pediatrician before offering ${lower} again.`
                      : `Listed as an allergy in your baby's profile. You can change this in Me.`}
            </p>
          </div>

          {status === "reacted" || status === "avoided" ? (
            <Callout tone="danger" title={`${name} is on the avoid list`}>
              Every plan, swap and recipe skips it{status === "reacted" ? " until you clear the reaction" : ""}.
            </Callout>
          ) : null}

          {status === "untried" && observingOther ? (
            <Callout tone="warn">One new group at a time. Finish watching {shortAllergenLabel(observingOther.group).toLowerCase()} first.</Callout>
          ) : null}

          {status === "untried" && recipe ? (
            <div className="flex items-center gap-3 rounded-control bg-sunken/70 p-2.5 pr-3">
              <Dish recipeId={recipe.id} size={52} tone="brand" />
              <div className="min-w-0 flex-1">
                <p className="t-caption text-fg-muted">First-taste recipe</p>
                <p className="t-callout line-clamp-2 font-semibold text-fg">{recipe.name}</p>
              </div>
              <ButtonLink href={`/recipes/${recipe.id}`} variant="secondary" size="md" className="px-4">
                See recipe
              </ButtonLink>
            </div>
          ) : null}

          {status === "observing" ? <p className="t-callout text-fg-muted">Keep the rest of the menu to foods already tolerated.</p> : null}

          {exposure?.note && status !== "reacted" ? <p className="t-footnote text-fg-muted">Note: {exposure.note}</p> : null}

          {status === "reacted" ? (
            <>
              {exposure?.note ? (
                <Panel tone="danger" className="p-4">
                  <p className="t-footnote font-semibold text-danger">What happened</p>
                  <p className="t-callout mt-0.5 text-fg">{exposure.note}</p>
                </Panel>
              ) : null}
              <p className="t-callout text-fg-muted">If it happens again and is severe, call emergency services.</p>
              <p className="t-footnote text-fg-muted">{DISCLAIMER_COPY}</p>
            </>
          ) : null}

          {status === "untried" ? (
            <SourceLine sources={["AAP", "LEAP"]}>Early introduction, one group at a time, then keep serving it regularly.</SourceLine>
          ) : status === "observing" ? (
            <SourceLine sources={["AAP", "NHS"]}>Watch closely after a new allergen; serve it early in the day.</SourceLine>
          ) : status === "cleared" ? (
            <SourceLine sources={["LEAP"]}>Sustained tolerance comes from continued exposure, not a single taste.</SourceLine>
          ) : null}
        </div>
      )}
    </Sheet>
  );
}
