/**
 * TodayHeader — the iOS large-title header (spec v4 §6): the date as a
 * kicker, the greeting at display size, the baby's age and stage beneath.
 * No card, no bubble: Pip speaks once on this screen, in the "Pip says"
 * strip, and sits at the centre of the day arc.
 */

"use client";

import { Sticker } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { ageInMonths, stageForAge } from "@/lib/domain/stages";
import { localIsoDate } from "@/lib/domain/tracking";
import { formatAge, formatDateLong, greetingFor } from "@/lib/format";

export function TodayHeader() {
  const { state } = useApp();
  const profile = state.profile;
  if (!profile) return null;

  const now = new Date();
  const stage = stageForAge(ageInMonths(profile.birthDate, now));
  const today = localIsoDate(now);

  return (
    <header className="mb-2 mt-1">
      <p className="kicker text-cocoa-faint">{formatDateLong(today)}</p>
      <h1 className="mt-1 text-balance font-display text-[40px] font-extrabold leading-[0.98] text-cocoa">
        {greetingFor(now.getHours())}, <span className="text-peach">{profile.name}</span>
      </h1>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span className="nums text-[15px] font-semibold text-cocoa-soft">{formatAge(profile.birthDate, now)}</span>
        {stage ? <Sticker tone="butter">Stage {stage.id}</Sticker> : null}
      </div>
    </header>
  );
}
