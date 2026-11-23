"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-state";
import { ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import { Button, Card, Sheet } from "@/components/ui";
import { SourceLine } from "@/components/source-badge";
import { ReactionNotice } from "./reaction-notice";
import { useAllergenActions } from "./use-allergen-actions";

const label = (g: AllergenGroup) => ALLERGEN_LABELS[g].replace(/\s*\([^)]*\)/, "");

/**
 * "How did egg go?" — the verdict after an observation window (brief `4.4).
 * All good → cleared (mint). Reaction → the berry reaction form with the
 * emergency copy, which puts the group on the avoid list.
 */
type VerdictStep = "choice" | "reaction";

export function VerdictSheet({
  group,
  initialStep = "choice",
  onClose,
  onDone,
}: {
  /** The group awaiting a verdict, or null to keep the sheet closed. */
  group: AllergenGroup | null;
  /** "reaction" skips straight to the reaction form (e.g. from "Log a reaction"). */
  initialStep?: VerdictStep;
  onClose: () => void;
  onDone?: (result: "cleared" | "reacted") => void;
}) {
  const { state } = useApp();
  const { markCleared, markReacted } = useAllergenActions();
  const [step, setStep] = useState<VerdictStep>(initialStep);
  const [note, setNote] = useState("");

  const exposure = group ? state.exposures.find((e) => e.group === group) ?? null : null;

  useEffect(() => {
    if (group) {
      setStep(initialStep);
      setNote(exposure?.note ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group, initialStep]);

  if (!group) return null;
  const name = label(group);
  const lower = name.toLowerCase();

  const finish = (result: "cleared" | "reacted") => {
    if (result === "cleared") markCleared(group);
    else markReacted(group, note.trim() || undefined);
    onDone?.(result);
    onClose();
  };

  return (
    <Sheet
      open={group !== null}
      onClose={onClose}
      tone={step === "reaction" ? "berry" : "paper"}
      title={step === "choice" ? `How did ${lower} go?` : `A reaction to ${lower}`}
      footer={
        step === "choice" ? (
          <div className="flex flex-col gap-2">
            <Button variant="mint" full onClick={() => finish("cleared")}>
              All good — clear {lower}
            </Button>
            <Button variant="berry" full onClick={() => setStep("reaction")}>
              There was a reaction
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Button variant="berry" full onClick={() => finish("reacted")}>
              Mark {lower} as reacted
            </Button>
            <Button variant="ghost" full onClick={() => setStep("choice")}>
              Back
            </Button>
          </div>
        )
      }
    >
      {step === "choice" ? (
        <div className="flex flex-col gap-3">
          <p className="text-[15px] leading-relaxed text-cocoa">
            First {lower} taste was {exposure ? formatDateShort(exposure.firstTriedDate) : "a few days ago"}. The watching window is
            over — if there were no signs of a reaction, mark it cleared and keep {lower} in rotation.
          </p>
          <Card tone="mint" className="p-3">
            <p className="text-[14px] font-bold text-cocoa">Once cleared</p>
            <p className="text-[13px] leading-relaxed text-cocoa-soft">
              Keep serving {lower} 2–3 times a week. Regular exposure is what keeps tolerance — not a one-off taste.
            </p>
          </Card>
          <SourceLine sources={["AAP", "LEAP"]}>Early, regular introduction of allergens is the current guidance.</SourceLine>
        </div>
      ) : (
        <ReactionNotice
          group={group}
          suggested={[group]}
          onGroup={() => undefined}
          note={note}
          onNote={setNote}
          noteLabel={`What happened with ${lower}?`}
        />
      )}
    </Sheet>
  );
}
