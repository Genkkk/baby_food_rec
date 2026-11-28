"use client";

/**
 * PraiseCard: the reward for logging every meal today. A quiet brand panel
 * with the streak, the earned sticker and the distance to the next one. The
 * trophy springs in once; no confetti. Shows once per completed day
 * (dismissal is remembered for the day).
 */

import { TrophyIcon, XIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import { Button, ButtonLink, IconButton, Panel } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { earnedTiers, praiseFor, streakIncludingToday } from "@/lib/domain/praise";
import { localIsoDate } from "@/lib/domain/tracking";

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
    <Panel as="section" tone="brand" className="relative" aria-label="Today's praise" data-testid="praise-card">
      <IconButton label="Dismiss" className="absolute right-2 top-2" onClick={() => app.dismissPraise()}>
        <XIcon size={18} weight="bold" aria-hidden />
      </IconButton>
      <div className="flex items-start gap-3 pr-10">
        <motion.span
          initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 420, damping: 18 }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-brand"
          aria-hidden
        >
          <TrophyIcon size={24} weight="fill" />
        </motion.span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-6 items-center rounded-full bg-surface px-2.5 text-[12px] font-semibold text-brand-fg">
              {p.tier?.sticker ?? "Full day"}
            </span>
            <span className="t-footnote tabular font-semibold">Day {streak} streak</span>
          </div>
          <h2 className="t-headline mt-2 text-balance text-fg">{p.title}</h2>
          <p className="t-callout mt-1 text-fg-muted">{p.body}</p>
          <p className="t-footnote tabular mt-2 font-semibold">
            {p.next && p.toNext !== null
              ? `${p.toNext} more ${p.toNext === 1 ? "day" : "days"} to the "${p.next.sticker}" sticker.`
              : "Every sticker collected. Legendary."}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => app.dismissPraise()}>
          Thanks, Pip
        </Button>
        <ButtonLink href="/journal" variant="plain">
          See the journal
        </ButtonLink>
      </div>
    </Panel>
  );
}
