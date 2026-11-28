"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-state";
import { ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import { Button, Callout, Sheet, useToast } from "@/components/ds";
import { SourceLine } from "@/components/source-badge";
import { ReactionNotice } from "./reaction-notice";
import { useAllergenActions } from "./use-allergen-actions";

const label = (g: AllergenGroup) => ALLERGEN_LABELS[g].replace(/\s*\([^)]*\)/, "");

/**
 * "How did egg go?": the verdict after an observation window. All good
 * clears the group; a reaction opens the reaction form with the emergency
 * copy, which puts the group on the avoid list.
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
  const toast = useToast();
  const { markCleared, markReacted } = useAllergenActions();
  const [step, setStep] = useState<VerdictStep>(initialStep);
  const [note, setNote] = useState("");
  // Keep the last group while the sheet animates out.
  const [shown, setShown] = useState<AllergenGroup | null>(group);

  const exposure = shown ? (state.exposures.find((e) => e.group === shown) ?? null) : null;

  useEffect(() => {
    if (group) {
      setShown(group);
      setStep(initialStep);
      setNote(state.exposures.find((e) => e.group === group)?.note ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group, initialStep]);

  const name = shown ? label(shown) : "";
  const lower = name.toLowerCase();

  const finish = (result: "cleared" | "reacted") => {
    if (!shown) return;
    if (result === "cleared") {
      markCleared(shown);
      toast.show({ message: `${name} cleared. Keep it in rotation.` });
    } else {
      markReacted(shown, note.trim() || undefined);
      toast.show({ message: `${name} is on the avoid list` });
    }
    onDone?.(result);
    onClose();
  };

  return (
    <Sheet
      open={group !== null}
      onClose={onClose}
      title={step === "choice" ? `How did ${lower} go?` : `A reaction to ${lower}`}
      description={exposure ? `First taste ${formatDateShort(exposure.firstTriedDate)}` : undefined}
      footer={
        step === "choice" ? (
          <div className="flex flex-col gap-2">
            <Button size="lg" block onClick={() => finish("cleared")}>
              All good, clear {lower}
            </Button>
            <Button variant="secondary" block className="text-danger" onClick={() => setStep("reaction")}>
              There was a reaction
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Button variant="danger" size="lg" block onClick={() => finish("reacted")}>
              Mark {lower} as reacted
            </Button>
            <Button variant="plain" block onClick={() => setStep("choice")}>
              Back
            </Button>
          </div>
        )
      }
    >
      {step === "choice" ? (
        <div className="flex flex-col gap-4">
          <p className="t-body text-fg">
            The watching window is over. If there were no signs of a reaction, clear {lower} and keep it on the menu.
          </p>
          <Callout tone="safe" title="Once cleared">
            Keep serving {lower} 2 to 3 times a week. Regular exposure is what keeps tolerance, not a one-off taste.
          </Callout>
          <SourceLine sources={["AAP", "LEAP"]}>Early, regular introduction of allergens is the current guidance.</SourceLine>
        </div>
      ) : shown ? (
        <ReactionNotice
          group={shown}
          suggested={[shown]}
          onGroup={() => undefined}
          note={note}
          onNote={setNote}
          noteLabel={`What happened with ${lower}?`}
          lockGroup
        />
      ) : null}
    </Sheet>
  );
}
