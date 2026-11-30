"use client";

/**
 * The single health-moment slot on Today (TT-07 · TT-20 · TT-21), v6
 * simplification: at most ONE card, and it is one line plus one action.
 *
 * Priority: a well visit 0-3 days out, the 24-month graduation, then a life
 * mode that is on. The texture ladder and the "different kind of week?"
 * chooser no longer live on Today (see ModeCard / TextureLadderCard for the
 * screens that host them).
 */

import { AirplaneTiltIcon, GraduationCapIcon, StethoscopeIcon, ThermometerIcon, XIcon } from "@phosphor-icons/react";
import { useState, type ReactNode } from "react";
import { Button, ButtonLink, IconButton, Panel, useToast } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { ageInMonths } from "@/lib/domain/stages";
import { localIsoDate } from "@/lib/domain/tracking";
import { buildOnePagerText, upcomingVisit, visitPrep } from "@/lib/domain/visits";
import { track } from "@/lib/track";
import { shareText } from "./share";

/** Remember, per device, that a moment was put off for today (or for good). */
function useDismissal(key: string, forGood = false): [boolean, () => void] {
  const storageKey = `tinytable.health.${key}`;
  const read = () => {
    if (typeof window === "undefined") return false;
    try {
      const v = window.localStorage.getItem(storageKey);
      return forGood ? v !== null : v === localIsoDate();
    } catch {
      return false;
    }
  };
  const [dismissed, setDismissed] = useState(read);
  const dismiss = () => {
    try {
      window.localStorage.setItem(storageKey, forGood ? "1" : localIsoDate());
    } catch {
      // storage blocked: the moment simply comes back on reload
    }
    setDismissed(true);
  };
  return [dismissed, dismiss];
}

/** "today" · "tomorrow" · "Thursday" (within the week). */
export function visitWhen(dateIso: string, daysUntil: number): string {
  if (daysUntil <= 0) return "today";
  if (daysUntil === 1) return "tomorrow";
  return new Date(dateIso + "T12:00:00").toLocaleDateString("en-US", { weekday: "long" });
}

/** One line, one action, one way to put it away. */
function MomentLine({
  kind,
  icon,
  text,
  action,
  onDismiss,
}: {
  kind: string;
  icon: ReactNode;
  text: string;
  action: ReactNode;
  onDismiss: () => void;
}) {
  return (
    <Panel as="section" padded={false} data-health-moment={kind} aria-label={text} className="px-4 py-3">
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
          {icon}
        </span>
        <div className="min-w-0 flex-1 pt-1.5">
          <h2 className="t-body-strong text-fg">{text}</h2>
          <div className="mt-2">{action}</div>
        </div>
        <IconButton label="Hide" className="-mr-2 -mt-1" onClick={onDismiss}>
          <XIcon size={16} weight="bold" aria-hidden />
        </IconButton>
      </div>
    </Panel>
  );
}

export function HealthMoments() {
  const { state, hydrated, setMode } = useApp();
  const toast = useToast();
  const [visitOff, dismissVisit] = useDismissal("visit");
  const [gradDone, finishGraduation] = useDismissal("graduation-done", true);
  const [modeOff, dismissMode] = useDismissal("mode");

  if (!hydrated || !state.profile) return null;
  const profile = state.profile;
  const name = profile.name?.trim() || "Your baby";
  const ageMonths = ageInMonths(profile.birthDate);

  const visit = upcomingVisit(profile.birthDate);
  if (visit && !visitOff) {
    const share = async () => {
      const prep = visitPrep(profile, state.exposures, state.logs, state.history);
      const how = await shareText(`${name}'s ${visit.months}-month checkup`, buildOnePagerText(prep, visit));
      track("visit_prep_share", { months: visit.months, how });
      if (how === "copied") toast.show({ message: "Copied. Paste it into the patient portal or a text." });
      if (how === "failed") toast.show({ message: "Couldn't share here. The journal has the same summary." });
    };
    return (
      <MomentLine
        kind="visit"
        icon={<StethoscopeIcon size={20} weight="fill" />}
        text={`${name}'s ${visit.months}-month checkup is ${visitWhen(visit.date, visit.daysUntil)}.`}
        action={
          <Button variant="tonal" onClick={() => void share()}>
            Share one-pager
          </Button>
        }
        onDismiss={() => {
          track("visit_prep_dismiss", { months: visit.months });
          dismissVisit();
        }}
      />
    );
  }

  if (ageMonths >= 24 && ageMonths <= 36 && !gradDone) {
    return (
      <MomentLine
        kind="graduation"
        icon={<GraduationCapIcon size={20} weight="fill" />}
        text={`${name}'s first year of tables is complete.`}
        action={
          <ButtonLink href="/journal?print=1" variant="tonal">
            Print the book
          </ButtonLink>
        }
        onDismiss={() => {
          track("graduation_done", { months: ageMonths });
          finishGraduation();
        }}
      />
    );
  }

  if (state.mode && !modeOff) {
    const sick = state.mode.kind === "sick";
    return (
      <MomentLine
        kind="mode"
        icon={sick ? <ThermometerIcon size={20} weight="fill" /> : <AirplaneTiltIcon size={20} weight="fill" />}
        text={sick ? "Sick week is on: gentle, quick meals and nothing new." : "Away week is on: no-cook and quick meals only."}
        action={
          <Button
            variant="secondary"
            onClick={() => {
              track("mode_set", { kind: "off" });
              setMode(null);
            }}
          >
            Turn off
          </Button>
        }
        onDismiss={dismissMode}
      />
    );
  }

  return null;
}
