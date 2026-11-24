"use client";

import { Pip } from "@/components/pip/pip";
import { Sticker } from "@/components/ui/chip";
import { useApp } from "@/lib/app-state";
import { PRAISE_TIERS } from "@/lib/domain/praise";

/**
 * Stickers for logging every meal, day after day (PraiseCard hands them
 * out). Earned stickers sit proud; locked ones show how many days unlock
 * them, so the row is a goal, not just a trophy cabinet.
 */
export function RewardStickers() {
  const { state } = useApp();
  const earned = state.praise?.earned ?? [];
  const tiers = PRAISE_TIERS;

  return (
    <section aria-label="Streak stickers" className="rounded-card border-2 border-line bg-paper p-3 shadow-card">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-[15px] font-bold text-cocoa">Streak stickers</h3>
        <span className="nums text-[12px] font-bold text-cocoa-soft">
          {earned.length} of {tiers.length}
        </span>
      </div>
      <ul className="flex flex-wrap gap-2">
        {tiers.map((t) => {
          const has = earned.includes(t.days);
          return (
            <li key={t.days} className="flex items-center gap-1.5">
              <Sticker tone={has ? "butter" : "paper"} rotate={has ? -3 : 0} className={has ? "" : "border-dashed text-cocoa-faint"}>
                {has ? t.sticker : t.days + " days"}
              </Sticker>
              {has ? <span className="text-[11px] font-bold text-cocoa-faint">{t.sticker}</span> : null}
            </li>
          );
        })}
      </ul>
      {earned.length === 0 ? (
        <p className="mt-2 flex items-center gap-1.5 text-[12px] text-cocoa-soft">
          <Pip mood="wave" size={20} /> Log every meal today to start the streak.
        </p>
      ) : null}
    </section>
  );
}
