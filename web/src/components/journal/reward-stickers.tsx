"use client";

import { useApp } from "@/lib/app-state";
import { PRAISE_TIERS } from "@/lib/domain/praise";

/**
 * Streak milestones (v4): the stickers PraiseCard hands out, drawn as a
 * track of medals. Earned medals are filled saffron; the next one is ringed
 * so the row reads as a path to walk, not a trophy cabinet.
 */
export function RewardStickers() {
  const { state } = useApp();
  const earned = state.praise?.earned ?? [];
  const tiers = PRAISE_TIERS;
  const nextIndex = tiers.findIndex((t) => !earned.includes(t.days));
  const lastEarned = tiers.reduce((acc, t, i) => (earned.includes(t.days) ? i : acc), -1);

  return (
    <section aria-label="Streak stickers" className="rounded-card bg-paper px-4 pb-4 pt-3.5 shadow-card">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="font-display text-[17px] font-bold text-cocoa">Streak stickers</h3>
        <span className="nums text-[12px] font-bold text-cocoa-soft">
          {earned.length} of {tiers.length}
        </span>
      </div>
      <ol className="relative grid grid-cols-7">
        {/* the track behind the medals */}
        <span aria-hidden className="absolute left-[7%] right-[7%] top-[17px] h-[3px] rounded-full bg-cream-deep" />
        {lastEarned > 0 ? (
          <span
            aria-hidden
            className="absolute left-[7%] top-[17px] h-[3px] rounded-full bg-butter"
            style={{ width: `${(lastEarned / (tiers.length - 1)) * 86}%` }}
          />
        ) : null}
        {tiers.map((t, i) => {
          const has = earned.includes(t.days);
          const isNext = i === nextIndex;
          return (
            <li key={t.days} className="relative flex flex-col items-center gap-1.5 text-center">
              <span
                className={
                  "nums flex h-9 w-9 items-center justify-center rounded-full font-display text-[13px] font-extrabold " +
                  (has
                    ? "bg-butter text-ink shadow-[0_4px_10px_-4px_rgba(138,90,0,0.6)]"
                    : isNext
                      ? "bg-paper text-cocoa ring-2 ring-inset ring-butter"
                      : "bg-cream-deep text-cocoa-faint")
                }
              >
                {t.days}
              </span>
              <span
                className={
                  "text-[10px] font-bold leading-[1.15] " + (has ? "text-cocoa" : isNext ? "text-cocoa-soft" : "text-cocoa-faint")
                }
              >
                {has ? t.sticker : t.days === 1 ? "1 day" : t.days + " days"}
              </span>
            </li>
          );
        })}
      </ol>
      {earned.length === 0 ? (
        <p className="mt-3 text-[13px] text-cocoa-soft">Log every meal today to start the streak.</p>
      ) : null}
    </section>
  );
}
