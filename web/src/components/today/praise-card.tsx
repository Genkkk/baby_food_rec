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
    <Card tone="ink" className="relative animate-pop overflow-hidden rounded-[28px] p-5" aria-label="Pip's praise" data-testid="praise-card">
      <Confetti count={22} radius={96} originX={22} originY={42} />
      <IconButton label="Dismiss" tone="ink" className="absolute right-2 top-2 z-20 text-cream/80 hover:text-cream" onClick={() => app.dismissPraise()}>
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden>
          <path d="M5 5l10 10M15 5L5 15" />
        </svg>
      </IconButton>

      <div className="flex flex-col items-start gap-3">
        <div className="relative shrink-0">
          <Pip mood="excited" size={72} animated />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Sticker tone="butter" className="text-[13px]">
              {p.tier?.sticker ?? "Full day"}
            </Sticker>
            <span className="nums font-display text-[14px] font-bold text-butter">
              Day {streak} streak
            </span>
          </div>
          <h2 className="mt-3 text-balance font-display text-[28px] font-extrabold leading-[1.05] text-cream">
            {p.title}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-cream/85">{p.body}</p>
          {p.next && p.toNext !== null ? (
            <p className="nums mt-2 text-[14px] font-bold text-butter">
              {p.toNext} more {p.toNext === 1 ? "day" : "days"} to unlock the &ldquo;{p.next.sticker}&rdquo; sticker.
            </p>
          ) : (
            <p className="mt-2 text-[14px] font-bold text-butter">Every sticker collected. Legendary.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => app.dismissPraise()}>
              Thanks, Pip
            </Button>
            <ButtonLink href="/journal" variant="secondary">
              Journal
            </ButtonLink>
          </div>
        </div>
      </div>
    </Card>
  );
}
