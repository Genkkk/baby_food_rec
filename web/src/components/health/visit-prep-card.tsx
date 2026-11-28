"use client";

import { ShareNetworkIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Badge, Button, ButtonLink } from "@/components/ds";
import { buildOnePagerText, visitPrep, type Visit } from "@/lib/domain/visits";
import type { AllergenExposure, BabyProfile, MealLog, PlanHistoryEntry } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import { track } from "@/lib/track";
import { MomentShell } from "./moment-shell";
import { shareText } from "./share";

function whenWords(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

/**
 * Well-visit prep (TT-07): from 3 days out, Pip has the one-pager ready and
 * hands it over for free: share, copy, or open the journal to read it.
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
      badge={
        <Badge tone="info">
          {visit.label} · {formatDateShort(visit.date)}
        </Badge>
      }
      title={`${visit.months}-month checkup ${whenWords(visit.daysUntil)}`}
      body={
        <>
          {logs.length === 0 && tried === 0 ? (
            <p>
              Nothing is logged yet, so the one-pager is short. Log a few meals before the visit and it fills in allergens tried,
              iron-rich days and meals a day for {profile.name || "your baby"}&apos;s pediatrician.
            </p>
          ) : (
            <p>
              Pip has your one-pager ready: {tried} of 9 allergens tried ({cleared} cleared), {prep.ironDays7} iron-rich
              {prep.ironDays7 === 1 ? " day" : " days"} this week, about {prep.mealsPerDay} meals a day
              {prep.reactions.length > 0 ? `, and ${prep.reactions.length} reaction${prep.reactions.length === 1 ? "" : "s"} logged` : ""}.
            </p>
          )}
          {status === "copied" ? (
            <p className="t-footnote mt-2 font-semibold text-brand" role="status">
              Copied. Paste it into the patient portal or a text.
            </p>
          ) : null}
          {status === "failed" ? (
            <p className="t-footnote mt-2 font-semibold text-fg-muted" role="status">
              Couldn&apos;t share on this device. The journal has the same summary.
            </p>
          ) : null}
        </>
      }
      actions={
        <>
          <Button variant="tonal" onClick={share} icon={<ShareNetworkIcon size={16} weight="bold" aria-hidden />}>
            Share one-pager
          </Button>
          <ButtonLink href="/journal" variant="plain">
            Open the journal
          </ButtonLink>
          <Button variant="plain" onClick={onDismiss}>
            Not now
          </Button>
        </>
      }
    />
  );
}
