"use client";

import { CheckIcon } from "@phosphor-icons/react";
import { useApp } from "@/lib/app-state";
import { PRAISE_TIERS } from "@/lib/domain/praise";
import { Panel, cn } from "@/components/ds";

/**
 * Streak milestones: the stickers Today hands out when every meal of a day
 * is logged, drawn as a quiet path of seven stops. Earned stops are filled,
 * the next one is ringed. One line says what is next. No confetti.
 */
export function RewardStickers({ streak = 0 }: { streak?: number }) {
  const { state } = useApp();
  const earned = state.praise?.earned ?? [];
  const tiers = PRAISE_TIERS;
  const nextIndex = tiers.findIndex((t) => !earned.includes(t.days));
  const next = nextIndex >= 0 ? tiers[nextIndex] : null;
  const lastEarned = tiers.reduce((acc, t, i) => (earned.includes(t.days) ? i : acc), -1);
  const toNext = next ? Math.max(0, next.days - streak) : 0;

  // Zeros are never shown as deficits: the stepper appears once a streak exists.
  if (streak < 1 && earned.length === 0) return null;

  return (
    <Panel as="section" aria-labelledby="stickers-heading">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="stickers-heading" className="t-body-strong text-fg">
          Streak stickers
        </h2>
        {earned.length > 0 ? (
          <span className="t-footnote tabular text-fg-muted">
            {earned.length} earned
          </span>
        ) : null}
      </div>

      <ol className="relative mt-4 grid grid-cols-7" aria-label="Sticker milestones">
        <span aria-hidden className="absolute left-[7%] right-[7%] top-[13px] h-0.5 rounded-full bg-sunken" />
        {lastEarned > 0 ? (
          <span
            aria-hidden
            className="absolute left-[7%] top-[13px] h-0.5 rounded-full bg-ok"
            style={{ width: `${(lastEarned / (tiers.length - 1)) * 86}%` }}
          />
        ) : null}
        {tiers.map((t, i) => {
          const has = earned.includes(t.days);
          const isNext = i === nextIndex;
          return (
            <li
              key={t.days}
              className="relative flex flex-col items-center gap-1.5 text-center"
              aria-label={`${t.sticker}, ${t.days} ${t.days === 1 ? "day" : "days"}: ${has ? "earned" : isNext ? "next" : "not yet"}`}
            >
              <span
                aria-hidden
                className={cn(
                  "tabular flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-semibold",
                  has ? "bg-ok text-fg-inverse" : isNext ? "bg-surface text-fg ring-2 ring-inset ring-ok" : "bg-sunken text-fg-muted",
                )}
              >
                {has ? <CheckIcon size={13} weight="bold" /> : t.days}
              </span>
              <span aria-hidden className={cn("t-caption leading-tight", has ? "font-semibold text-fg" : "text-fg-muted")}>
                {t.days}d
              </span>
            </li>
          );
        })}
      </ol>

      <p className="t-footnote mt-3 text-fg-muted">
        {next
            ? `Next: ${next.sticker}, ${toNext === 0 ? "within reach today" : `${toNext} more ${toNext === 1 ? "day" : "days"}`}.`
            : "Every sticker earned. That is a habit."}
      </p>
    </Panel>
  );
}
