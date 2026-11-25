"use client";

import { useEffect, useRef } from "react";
import { Pip } from "@/components/pip/pip";
import { Button, Card, Confetti, IconButton, Sticker, ButtonLink } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { earnedTiers, praiseFor, streakIncludingToday } from "@/lib/domain/praise";
import { localIsoDate } from "@/lib/domain/tracking";

/**
 * PraiseCard — the reward for logging every meal today. Pip celebrates with
 * the streak sticker, a confetti burst and a line about the next sticker.
 * Shows once per completed day (dismissal is remembered for the day).
 */
export function PraiseCard() {
  const app = useApp();
  const { state, hydrated } = app;
  const { profile, plan, logs, praise } = state;
  const today = localIsoDate();
  const { complete, streak } = streakIncludingToday(plan?.date === today ? plan : null, logs);
  const celebrated = useRef(false);

  useEffect(() => {
    if (!complete || celebrated.current || !profile) return;
    const tiers = earnedTiers(streak).map((t) => t.days);
    if (tiers.some((d) => !praise.earned.includes(d))) app.earnPraise(tiers);
    app.setLastStreak(streak);
    celebrated.current = true;
  }, [complete, streak, profile, praise.earned, app]);

  if (!hydrated || !profile || !complete || praise.dismissedOn === today) return null;
  const p = praiseFor(streak, profile.name || "your little one");

  return (
    <Card tone="butter" className="relative animate-pop overflow-hidden p-4" aria-label="Pip's praise" data-testid="praise-card">
      <Confetti count={22} radius={96} originX={22} originY={42} />
      <IconButton label="Dismiss" tone="secondary" className="absolute right-3 top-3 z-20" onClick={() => app.dismissPraise()}>
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden>
          <path d="M5 5l10 10M15 5L5 15" />
        </svg>
      </IconButton>

      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          <Pip mood="excited" size={72} animated />
        </div>
        <div className="min-w-0 flex-1 pr-7">
          <div className="flex flex-wrap items-center gap-2">
            <Sticker tone="peach" rotate={-4} className="text-[13px]">
              {p.tier?.sticker ?? "Full day"}
            </Sticker>
            <span className="nums font-display text-[13px] font-bold text-butter-deep">
              Day {streak} streak
            </span>
          </div>
          <h2 className="mt-2 font-display text-[20px] font-extrabold leading-tight tracking-tight text-cocoa">
            {p.title}
          </h2>
          <p className="mt-1 text-[14px] leading-relaxed text-cocoa-soft">{p.body}</p>
          {p.next && p.toNext !== null ? (
            <p className="nums mt-1.5 text-[13px] font-bold text-peach-deep">
              {p.toNext} more {p.toNext === 1 ? "day" : "days"} to unlock the &ldquo;{p.next.sticker}&rdquo; sticker.
            </p>
          ) : (
            <p className="mt-1.5 text-[13px] font-bold text-peach-deep">Every sticker collected. Legendary.</p>
          )}
          <div className="mt-3 flex flex-nowrap gap-2">
            <Button size="sm" className="px-3" onClick={() => app.dismissPraise()}>
              Thanks, Pip
            </Button>
            <ButtonLink href="/journal" size="sm" variant="secondary" className="px-3">
              Journal
            </ButtonLink>
          </div>
        </div>
      </div>
    </Card>
  );
}
