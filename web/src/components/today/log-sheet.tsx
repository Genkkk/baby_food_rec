/**
 * LogSheet — the shared "how did it go?" sheet (brief §4.1/§4.2). Three big
 * faces, an optional reaction flag (with the emergency copy verbatim and an
 * AAP badge), an optional note, and first-taste handling: saving the first
 * log of a pick that introduces an allergen also starts its observation
 * window via introduceAllergen.
 */

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MealArt } from "@/components/food-art/meal-art";
import { LogFace, MealSlotIcon } from "@/components/food-art/icons";
import { PipBubble } from "@/components/pip/pip-bubble";
import { SourceLine } from "@/components/source-badge";
import { Button, Sheet, TextInput, Toggle } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { foodsInRecipe } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS, type AllergenGroup, type LogAmount, type LogSlot } from "@/lib/domain/types";
import { LOG_FACE_LABELS, formatDateShort, recipeName, slotLabel } from "@/lib/format";
import { AMOUNT_TONE, shortAllergen } from "./meal-facts";

const AMOUNTS: readonly LogAmount[] = ["loved", "some", "none"];

/** Rendered verbatim, never reworded (brief §8). */
const EMERGENCY_COPY =
  "If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now.";

/** A handful of confetti dots for a "loved it" save (brief §7.1 motion). */
function Confetti() {
  const dots = [
    { left: "10%", top: "6%", tone: "bg-peach", delay: "0s" },
    { left: "30%", top: "2%", tone: "bg-mint", delay: "0.12s" },
    { left: "52%", top: "8%", tone: "bg-butter", delay: "0.05s" },
    { left: "70%", top: "3%", tone: "bg-lilac", delay: "0.18s" },
    { left: "88%", top: "10%", tone: "bg-sky", delay: "0.08s" },
    { left: "20%", top: "16%", tone: "bg-berry", delay: "0.15s" },
    { left: "62%", top: "18%", tone: "bg-mint", delay: "0.02s" },
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10">
      {dots.map((d, i) => (
        <span
          key={i}
          style={{ left: d.left, top: d.top, animationDelay: d.delay }}
          className={"absolute h-2 w-2 animate-confetti rounded-full " + d.tone}
        />
      ))}
    </div>
  );
}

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

  // A re-open resets to the new preset (the sheet component stays mounted).
  useEffect(() => {
    if (open) {
      setAmount(presetAmount ?? "some");
      setReaction(false);
      setReactionNote("");
      setNote("");
      setPhase("form");
      setSavedFirstTaste(null);
    }
  }, [open, presetAmount]);

  const pick = slot !== "extra" ? app.state.plan?.meals[slot] ?? null : null;
  const planIsForDate = app.state.plan?.date === date;
  const alreadyLogged = app.state.logs.some((l) => l.date === date && l.mealSlot === slot);
  const firstTaste =
    planIsForDate && pick?.introducesAllergen && !app.state.exposures.some((e) => e.group === pick.introducesAllergen)
      ? pick.introducesAllergen
      : null;

  const save = () => {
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

  const title = (
    <span className="flex items-center gap-2">
      {slot !== "extra" ? <MealSlotIcon slot={slot} size={22} /> : null}
      {slotLabel(slot)}
    </span>
  );

  return (
    <Sheet
      open={open}
      onClose={phase === "saved" && reaction ? () => undefined : onClose}
      title={title}
      tone={reaction ? "berry" : "paper"}
      footer={
        phase === "form" ? (
          <Button full onClick={save}>
            Save
          </Button>
        ) : reaction ? (
          <Button full variant="berry" onClick={onClose}>
            Done
          </Button>
        ) : undefined
      }
    >
      {phase === "saved" && reaction ? (
        <div className="relative">
          <p className="text-[15px] font-bold leading-relaxed text-berry-deep">{EMERGENCY_COPY}</p>
          <div className="mt-3">
            <PipBubble mood="worried" tone="berry">
              <span className="block">
                {savedFirstTaste
                  ? "Noted — " +
                    shortAllergen(savedFirstTaste) +
                    " is on the watch list. Mark it on the allergen map and every plan will skip it until you clear it."
                  : "Noted — this meal is flagged with a reaction. Keep watching your baby and check in with your pediatrician."}
              </span>
              <Link
                href="/allergens"
                className="mt-1.5 inline-flex min-h-11 items-center font-display text-[14px] font-bold text-berry-deep underline underline-offset-4"
              >
                Open the allergen map
              </Link>
            </PipBubble>
          </div>
          <div className="mt-3">
            <SourceLine sources={["AAP"]}>Severe reaction guidance</SourceLine>
          </div>
        </div>
      ) : (
        <div className="relative">
          {phase === "saved" && amount === "loved" ? <Confetti /> : null}

          {recipeId ? (
            <div className="mb-3 flex items-center gap-3">
              <MealArt recipeId={recipeId} size={56} className="shrink-0" />
              <div className="min-w-0">
                <p className="font-display text-[17px] font-bold leading-tight text-cocoa">
                  {recipeName(recipeId)}
                </p>
                <p className="text-[12px] font-bold text-cocoa-soft">{formatDateShort(date)}</p>
              </div>
            </div>
          ) : (
            <p className="mb-3 text-[13px] font-bold text-cocoa-soft">{formatDateShort(date)}</p>
          )}

          {firstTaste && !alreadyLogged ? (
            <div className="mb-3 rounded-input border-2 border-lilac bg-lilac-soft px-3 py-2">
              <p className="text-[12px] font-bold leading-snug text-lilac-deep">
                First {shortAllergen(firstTaste)} taste — serve early in the day and watch for any
                reaction over the next 2 days ({ALLERGEN_LABELS[firstTaste]}).
              </p>
            </div>
          ) : null}

          <div className="grid grid-cols-3 gap-2" role="group" aria-label="How much did they eat?">
            {AMOUNTS.map((a) => {
              const active = amount === a;
              const t = AMOUNT_TONE[a];
              const softBg = a === "loved" ? "bg-mint-soft" : a === "some" ? "bg-sky-soft" : "bg-berry-soft";
              return (
                <button
                  key={a}
                  type="button"
                  aria-pressed={active}
                  aria-label={LOG_FACE_LABELS[a]}
                  disabled={phase === "saved"}
                  onClick={() => setAmount(a)}
                  className={
                    "flex min-h-11 flex-col items-center gap-1.5 rounded-2xl border-2 px-1 py-3 transition-colors " +
                    (active ? t.border + " " + softBg : "border-line bg-cream hover:border-line-strong")
                  }
                >
                  <LogFace amount={a} size={44} />
                  <span className="text-[12px] font-bold leading-none text-cocoa">{LOG_FACE_LABELS[a]}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4">
            <Toggle
              checked={reaction}
              onChange={setReaction}
              label="Any reaction after this meal? (rash, hives, vomiting)"
            />
          </div>

          {reaction ? (
            <div className="mt-3 rounded-input border-2 border-berry bg-berry-soft/60 p-3">
              <p className="text-[13px] font-bold leading-relaxed text-berry-deep">{EMERGENCY_COPY}</p>
              <div className="mt-2">
                <SourceLine sources={["AAP"]}>Severe reaction guidance</SourceLine>
              </div>
              <div className="mt-2">
                <TextInput
                  label="What did you notice?"
                  value={reactionNote}
                  onChange={(e) => setReactionNote(e.target.value)}
                  placeholder="e.g. small rash on cheeks after 20 minutes"
                />
              </div>
            </div>
          ) : null}

          <div className="mt-3">
            <TextInput
              label="How did it go? (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Loved the texture, spat the peas…"
            />
          </div>

          {phase === "saved" ? (
            <div className="mt-3">
              <PipBubble mood={amount === "loved" ? "excited" : "happy"} tone="mint">
                Logged — {LOG_FACE_LABELS[amount].toLowerCase()}.
              </PipBubble>
            </div>
          ) : null}
        </div>
      )}
    </Sheet>
  );
}
