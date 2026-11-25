"use client";

import { useState } from "react";
import { useApp } from "@/lib/app-state";
import { upcomingVisit } from "@/lib/domain/visits";
import { ladderDue } from "@/lib/domain/ladder";
import { localIsoDate } from "@/lib/domain/tracking";
import { ageInMonths } from "@/lib/domain/stages";
import type { AppMode } from "@/lib/domain/types";
import { track } from "@/lib/track";
import { VisitPrepCard } from "./visit-prep-card";
import { GraduationCard } from "./graduation-card";
import { TextureLadderCard } from "./texture-ladder-card";
import { ModeCard } from "./mode-card";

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
      // storage blocked — the moment simply comes back on reload
    }
    setDismissed(true);
  };
  return [dismissed, dismiss];
}

/**
 * The single health-moment slot (TT-07 · TT-20 · TT-21 · TT-22). Exactly one
 * card is ever on screen, in priority order: a visit that is 0–3 days out, the
 * 24-month graduation, a mode that is on, the 9-month texture ladder, and
 * otherwise the two mode chips. Lead mounts this once, under NudgeRail.
 */
export function HealthMoments() {
  const { state, hydrated, setMode, updateProfile } = useApp();
  const [visitOff, dismissVisit] = useDismissal("visit");
  const [gradLater, dismissGradLater] = useDismissal("graduation");
  const [gradDone, finishGraduation] = useDismissal("graduation-done", true);

  if (!hydrated || !state.profile) return null;
  const profile = state.profile;
  const ageMonths = ageInMonths(profile.birthDate);

  const visit = upcomingVisit(profile.birthDate);
  if (visit && !visitOff) {
    return (
      <VisitPrepCard
        visit={visit}
        profile={profile}
        exposures={state.exposures}
        logs={state.logs}
        history={state.history}
        onDismiss={() => {
          track("visit_prep_dismiss", { months: visit.months });
          dismissVisit();
        }}
      />
    );
  }

  if (ageMonths >= 24 && ageMonths <= 36 && !gradDone && !gradLater) {
    return (
      <GraduationCard
        babyName={profile.name}
        mealsLogged={state.logs.length}
        allergensCleared={state.exposures.filter((e) => e.status === "cleared").length}
        stickers={state.praise.earned.length}
        onDone={() => {
          track("graduation_done", { months: ageMonths });
          finishGraduation();
        }}
        onLater={dismissGradLater}
      />
    );
  }

  if (state.mode) {
    return (
      <ModeCard
        mode={state.mode.kind}
        since={state.mode.since}
        babyName={profile.name}
        onPick={(kind: AppMode) => setMode(kind)}
        onTurnOff={() => {
          track("mode_set", { kind: "off" });
          setMode(null);
        }}
      />
    );
  }

  if (ladderDue(profile)) {
    return (
      <TextureLadderCard
        onPick={(step, keptPurées) => {
          track("texture_step_set", { step, kept: keptPurées });
          updateProfile({ textureStep: step });
        }}
      />
    );
  }

  return (
    <ModeCard
      mode={null}
      babyName={profile.name}
      onPick={(kind) => {
        track("mode_set", { kind });
        setMode(kind);
      }}
      onTurnOff={() => setMode(null)}
    />
  );
}
