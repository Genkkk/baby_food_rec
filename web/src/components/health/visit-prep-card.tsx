"use client";

import { useState } from "react";
import { upcomingVisit, visitPrep, buildOnePagerText, type Visit } from "@/lib/domain/visits";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";
import { formatDateShort } from "@/lib/format";
import type { AllergenExposure, BabyProfile, MealLog, PlanHistoryEntry } from "@/lib/domain/types";
import { Button, ButtonLink, Sticker } from "@/components/ui";
import { MomentShell } from "./moment-shell";
import { shareText } from "./share";

function whenWords(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

/**
 * Well-visit prep (TT-07): from 3 days out, Pip has the one-pager ready and
 * hands it over for free — share, copy, or open the journal to read it.
 */
export function VisitPrepCard({
  visit,
  profile,
  exposures,
  logs,
  history,
  onDismiss,
}: {
  visit: Visit;
  profile: BabyProfile;
  exposures: AllergenExposure[];
  logs: MealLog[];
  history: PlanHistoryEntry[];
  onDismiss: () => void;
}) {
  const [status, setStatus] = useState<"idle" | "shared" | "copied" | "failed">("idle");
  const prep = visitPrep(profile, exposures, logs, history);
  const tried = prep.allergens.filter((a) => a.status !== "untried" && a.status !== "avoided").length;
  const cleared = prep.allergens.filter((a) => a.status === "cleared").length;
  const text = buildOnePagerText(prep, visit);

  const share = async () => {
    const how = await shareText(`${profile.name}'s ${visit.months}-month checkup`, text);
    setStatus(how);
    track("visit_prep_share", { months: visit.months, how });
  };

  return (
    <MomentShell
      kind="visit"
      tone="butter"
      mood="cook"
      sticker={<Sticker tone="lilac" rotate={-3}>{visit.label} · {formatDateShort(visit.date)}</Sticker>}
      title={`${visit.months}-month checkup ${whenWords(visit.daysUntil)}`}
      body={
        <>
          <p>
            Pip has your one-pager ready: {tried} of 9 allergens tried ({cleared} cleared), {prep.ironDays7} iron-rich
            {prep.ironDays7 === 1 ? " day" : " days"} this week, about {prep.mealsPerDay} meals a day
            {prep.reactions.length > 0 ? `, and ${prep.reactions.length} reaction${prep.reactions.length === 1 ? "" : "s"} logged` : ""}.
          </p>
          {status === "copied" ? (
            <p className="mt-2 rounded-2xl bg-paper/80 px-3 py-2 text-[13px] font-bold text-mint-deep" role="status">
              Copied — paste it into the patient portal or a text.
            </p>
          ) : null}
          {status === "failed" ? (
            <p className="mt-2 rounded-2xl bg-paper/80 px-3 py-2 text-[13px] font-bold text-cocoa-soft" role="status">
              Couldn&apos;t share on this device — the journal has the same summary.
            </p>
          ) : null}
        </>
      }
      actions={
        <>
          <Button onClick={share}>Share one-pager</Button>
          <ButtonLink href="/journal" variant="secondary">
            Open the journal
          </ButtonLink>
          <Button variant="ghost" onClick={onDismiss}>
            Not now
          </Button>
        </>
      }
    />
  );
}

