/**
 * TodayHeader — greeting, baby age + stage sticker, Pip by time of day and
 * the one-line day summary in Pip’s voice under a soft sunrise blob
 * (brief §4.1). Reads the app state itself.
 */

"use client";

import { Pip } from "@/components/pip/pip";
import { PipBubble } from "@/components/pip/pip-bubble";
import { Sticker } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { ageInMonths, stageForAge } from "@/lib/domain/stages";
import { localIsoDate } from "@/lib/domain/tracking";
import type { PipMood } from "@/lib/domain/types";
import { formatDateLong, formatAge, greetingFor } from "@/lib/format";

/** Sunrise blob — a soft butter radial, decorative only. */
function SunriseBlob() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -right-24 -top-28 h-72 w-72"
      style={{
        background: "radial-gradient(circle, var(--color-butter-soft) 0%, transparent 70%)",
      }}
    />
  );
}

export function TodayHeader() {
  const { state } = useApp();
  const profile = state.profile;
  if (!profile) return null;

  const now = new Date();
  const hour = now.getHours();
  const mood: PipMood = hour < 12 ? "wave" : hour < 19 ? "happy" : "sleepy";
  const stage = stageForAge(ageInMonths(profile.birthDate, now));
  const today = localIsoDate(now);

  const bubble =
    state.plan && state.plan.date === today
      ? "Table’s set — " + state.plan.summary
      : "Hi! I’m Pip. Let’s get " + profile.name + "’s table ready — four meals, planned around what works.";

  return (
    <header className="relative overflow-hidden rounded-card border-2 border-line bg-paper shadow-card">
      <SunriseBlob />
      <div className="relative flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <p className="text-[12px] font-bold uppercase tracking-wide text-cocoa-faint">
            {formatDateLong(today)}
          </p>
          <h1 className="mt-0.5 font-display text-[30px] font-extrabold leading-tight tracking-tight text-cocoa">
            {greetingFor(hour)}, {profile.name}!
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-bold text-cocoa-soft">{formatAge(profile.birthDate, now)}</span>
            {stage ? <Sticker tone="butter">Stage {stage.id}</Sticker> : null}
          </div>
        </div>
        <Pip mood={mood} size={72} animated className="shrink-0" />
      </div>
      <div className="relative px-4 pb-4 pt-3">
        <PipBubble mood={mood} tone="butter">
          {bubble}
        </PipBubble>
      </div>
    </header>
  );
}
