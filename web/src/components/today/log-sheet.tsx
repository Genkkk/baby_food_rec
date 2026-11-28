/**
 * LogSheet: the shared "how did it go?" sheet (brief §4.1/§4.2), used by
 * Today (notes and reactions) and Cook (logging after cooking). Three answers,
 * an optional reaction flag (with the emergency copy verbatim and an AAP
 * source), an optional note, and first-taste handling: saving the first log
 * of a pick that introduces an allergen also starts its observation window
 * via introduceAllergen.
 */

"use client";

import { CheckCircleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Callout, Dish, Sheet, Switch, TextField } from "@/components/ds";
import { SourceLine } from "@/components/source-badge";
import { useAllergenActions } from "@/components/journal/use-allergen-actions";
import { foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { useApp } from "@/lib/app-state";
import { foodsInRecipe } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS, type AllergenGroup, type LogAmount, type LogSlot, type MealSlot } from "@/lib/domain/types";
import { formatDateShort, recipeName, slotLabel } from "@/lib/format";
import { track } from "@/lib/track";
import { LOG_LABELS, LogChoices } from "./log-choices";
import { shortAllergen } from "./meal-facts";

/** Rendered verbatim, never reworded (brief §8). */
export const EMERGENCY_COPY =
  "If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now.";

export interface LogSheetProps {
  open: boolean;
  onClose: () => void;
  slot: LogSlot;
  date: string;
  recipeId?: string | null;
  presetAmount?: LogAmount;
}

export function LogSheet({ open, onClose, slot, date, recipeId = null, presetAmount }: LogSheetProps) {
  const app = useApp();
  const [amount, setAmount] = useState<LogAmount>(presetAmount ?? "some");
  const [reaction, setReaction] = useState(false);
  const [reactionNote, setReactionNote] = useState("");
  const [note, setNote] = useState("");
  const [phase, setPhase] = useState<"form" | "saved">("form");
  const [savedFirstTaste, setSavedFirstTaste] = useState<AllergenGroup | null>(null);
  const { markReacted } = useAllergenActions();
  const [markedGroup, setMarkedGroup] = useState<AllergenGroup | null>(null);

  // A re-open (closed -> open) resets to the new preset and the saved note.
  // We deliberately do NOT react to presetAmount changes while open: the
  // parent derives it from the log this sheet just saved, and resetting then
  // would wipe the "Logged" confirmation before anyone sees it.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      const existing = app.state.logs.find((l) => l.date === date && l.mealSlot === slot) ?? null;
      setAmount(presetAmount ?? existing?.amount ?? "some");
      setReaction(false);
      setReactionNote("");
      setNote(existing?.note ?? "");
      setPhase("form");
      setSavedFirstTaste(null);
      setMarkedGroup(null);
    }
    wasOpen.current = open;
  }, [open, presetAmount, app.state.logs, date, slot]);

  const pick = slot !== "extra" ? app.state.plan?.meals[slot as MealSlot] ?? null : null;
  const planIsForDate = app.state.plan?.date === date;
  const alreadyLogged = app.state.logs.some((l) => l.date === date && l.mealSlot === slot);
  const firstTaste =
    planIsForDate && pick?.introducesAllergen && !app.state.exposures.some((e) => e.group === pick.introducesAllergen)
      ? pick.introducesAllergen
      : null;

  // TT-02: when a reaction is logged, the meal's only plausible allergen
  // group is offered for one-tap exclusion, so the safety promise holds on
  // the most stressful path too.
  const candidateGroup = (() => {
    if (firstTaste) return firstTaste;
    if (savedFirstTaste) return savedFirstTaste;
    if (!recipeId) return null;
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return null;
    const groups = new Set<AllergenGroup>();
    for (const ing of recipe.ingredients) {
      const g = foodIndex().get(ing.foodId)?.allergenGroup;
      if (g) groups.add(g);
    }
    const untried = [...groups].filter((g) => !app.state.profile?.allergenAvoid.includes(g));
    return untried.length === 1 ? untried[0] : null;
  })();

  const save = () => {
    track("meal_logged", { reaction, amount });
    app.logMeal({
      date,
      mealSlot: slot,
      recipeId: recipeId ?? null,
      foodIds: foodsInRecipe(recipeId ?? null, []),
      amount,
      reaction,
      reactionNote: reaction && reactionNote.trim() ? reactionNote.trim() : undefined,
      note: note.trim() ? note.trim() : undefined,
    });
    if (firstTaste && !alreadyLogged) {
      app.introduceAllergen(firstTaste, date);
      setSavedFirstTaste(firstTaste);
    }
    setPhase("saved");
  };

  // A clean save closes itself after a beat; a reaction keeps the sheet open
  // so the emergency guidance and the allergen-map path stay on screen.
  useEffect(() => {
    if (phase !== "saved" || reaction) return;
    const t = window.setTimeout(onClose, 1400);
    return () => window.clearTimeout(t);
  }, [phase, reaction, onClose]);

  const name = recipeId ? recipeName(recipeId) : "";
  const title = phase === "saved" && reaction ? "Reaction logged" : `How did ${slotLabel(slot).toLowerCase()} go?`;
  const description = [name, formatDateShort(date)].filter(Boolean).join(" · ");

  return (
    <Sheet
      open={open}
      // After a reaction is saved, the sheet stays until "Done": the
      // emergency guidance must not be swiped away by accident.
      onClose={phase === "saved" && reaction ? () => undefined : onClose}
      title={title}
      description={description}
      footer={
        phase === "form" ? (
          <Button block size="lg" onClick={save}>
            Save
          </Button>
        ) : reaction ? (
          <Button block size="lg" variant="secondary" onClick={onClose}>
            Done
          </Button>
        ) : undefined
      }
    >
      {phase === "saved" && reaction ? (
        <div className="space-y-3">
          <Callout tone="danger">{EMERGENCY_COPY}</Callout>
          <SourceLine sources={["AAP"]}>Severe reaction guidance</SourceLine>
          <p className="t-callout text-fg-muted">
            {savedFirstTaste
              ? `Noted: ${shortAllergen(savedFirstTaste)} is on the watch list. Keep watching your baby and check in with your pediatrician.`
              : "Noted: this meal is flagged with a reaction. Keep watching your baby and check in with your pediatrician."}{" "}
            <Link href="/allergens" className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
              Open the allergen map
            </Link>
          </p>
          {candidateGroup && markedGroup !== candidateGroup ? (
            <Callout
              tone="warn"
              title={`Mark ${shortAllergen(candidateGroup)} as reacted?`}
              action={
                <Button
                  variant="danger"
                  onClick={() => {
                    track("reaction_marked", { group: candidateGroup });
                    markReacted(candidateGroup, reactionNote.trim() || undefined);
                    setMarkedGroup(candidateGroup);
                  }}
                >
                  Yes, mark {shortAllergen(candidateGroup)}
                </Button>
              }
            >
              Every plan will skip it until you clear it.
            </Callout>
          ) : null}
          {candidateGroup && markedGroup === candidateGroup ? (
            <Callout
              tone="safe"
              title={`${shortAllergen(candidateGroup)[0].toUpperCase()}${shortAllergen(candidateGroup).slice(1)} is on the avoid list`}
              action={
                <Button
                  variant="secondary"
                 
                  onClick={() => {
                    app.resolveAllergen(candidateGroup, "observing");
                    const avoid = app.state.profile?.allergenAvoid ?? [];
                    app.updateProfile({ allergenAvoid: avoid.filter((g) => g !== candidateGroup) });
                    setMarkedGroup(null);
                  }}
                >
                  Undo
                </Button>
              }
            >
              Every plan will skip it.
            </Callout>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          {recipeId ? (
            <div className="flex items-center gap-3">
              <Dish recipeId={recipeId} size={56} tone={slot !== "extra" ? (slot as MealSlot) : "neutral"} />
              <p className="t-body-strong min-w-0 text-fg">{name}</p>
            </div>
          ) : null}

          {firstTaste && !alreadyLogged ? (
            <Callout tone="info" title={`First ${shortAllergen(firstTaste)} taste`}>
              Serve it early in the day and watch for any reaction over the next 2 days ({ALLERGEN_LABELS[firstTaste]}).
            </Callout>
          ) : null}

          <LogChoices value={amount} onPick={setAmount} disabled={phase === "saved"} label="How much did they eat?" />

          <div className="flex min-h-14 items-center justify-between gap-4 rounded-control bg-sunken px-4 py-2">
            <p className="t-callout text-fg">
              Any reaction after this meal?
              <span className="t-footnote block text-fg-subtle">Rash, hives, vomiting</span>
            </p>
            <Switch checked={reaction} onChange={setReaction} label="Any reaction after this meal? (rash, hives, vomiting)" disabled={phase === "saved"} />
          </div>

          {reaction ? (
            <div className="space-y-3">
              <Callout tone="danger">{EMERGENCY_COPY}</Callout>
              <SourceLine sources={["AAP"]}>Severe reaction guidance</SourceLine>
              <TextField
                label="What did you notice?"
                value={reactionNote}
                onChange={(e) => setReactionNote(e.target.value)}
                placeholder="Small rash on cheeks after 20 minutes"
              />
            </div>
          ) : null}

          <TextField
            label="Note"
            optional
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Loved the texture, spat out the peas"
          />

          {phase === "saved" ? (
            <Callout tone="safe" icon={<CheckCircleIcon size={20} weight="fill" aria-hidden />}>
              <span role="status">Logged: {LOG_LABELS[amount].toLowerCase()}.</span>
            </Callout>
          ) : null}
        </div>
      )}
    </Sheet>
  );
}
