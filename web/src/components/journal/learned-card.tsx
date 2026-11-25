"use client";

import { Pip } from "@/components/pip/pip";
import { FoodArt } from "@/components/food-art/food-art";
import { Card } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { foodIndex } from "@/data/foods";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";

/**
 * "Pip learned" — the visible, undoable learning loop (TT-03). Every
 * preference Pip picked up from the meal logs is listed here with the food
 * and an Undo; the same entries also show up on the day they were learned.
 */
export function LearnedCard({ limit = 5 }: { limit?: number }) {
  const { state, undoLearned } = useApp();
  const entries = (state.learned ?? []).slice(0, limit);
  const today = localIsoDate();
  const nameOf = (id: string) => foodIndex().get(id)?.name.split(/[,(]/)[0].trim() ?? id;

  if (entries.length === 0) return null;

  return (
    <Card tone="paper" className="p-3" aria-label="What Pip learned" data-testid="learned-card">
      <div className="flex items-start gap-3">
        <Pip mood="excited" size={40} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[15px] font-bold text-cocoa">Pip learned</h3>
          <ul className="mt-1.5 space-y-1.5">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-2">
                <FoodArt id={e.foodId} size={28} />
                <span className="min-w-0 flex-1 text-[13px] leading-snug text-cocoa">
                  {e.kind === "like" ? (
                    <>
                      <span className="font-bold">{nameOf(e.foodId)}</span> is a keeper — more of it in future plans.
                    </>
                  ) : (
                    <>
                      <span className="font-bold">{nameOf(e.foodId)}</span> was refused twice — resting it for a bit.
                    </>
                  )}
                  {e.date !== today ? <span className="text-cocoa-faint"> · {e.date.slice(5)}</span> : null}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    track("learned_undo", { kind: e.kind });
                    undoLearned(e.id);
                  }}
                  className="min-h-11 shrink-0 rounded-full px-2 font-display text-[12px] font-bold text-peach-deep hover:bg-peach-soft"
                >
                  Undo
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-cocoa-faint">Loved twice → liked. Refused twice → rested. You can undo any of it.</p>
        </div>
      </div>
    </Card>
  );
}
