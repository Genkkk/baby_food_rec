/**
 * ExitSurvey (TT-25) — one question on the way out. After a week away, ask
 * what changed, record the reason, and offer a judgement-free 2-month
 * pause. `shouldAskExitSurvey` is the pure gate the host page calls.
 */

"use client";

import { useEffect, useState } from "react";
import { PipBubble } from "@/components/pip/pip-bubble";
import { Button, Sheet } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { track } from "@/lib/track";

const REASONS = [
  { key: "fine", label: "Baby eats fine now" },
  { key: "logging", label: "Too much logging" },
  { key: "fit", label: "Plan didn't fit" },
  { key: "other-app", label: "Using something else" },
  { key: "other", label: "Other" },
] as const;

/** Whole days between two ISO dates (UTC arithmetic, DST-proof). */
function daysBetweenIso(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
}

function plusDaysIso(date: string, n: number): string {
  return new Date(Date.parse(date + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
}

/**
 * True when the last open was 7+ days ago and the survey hasn’t been
 * answered in the last 30 days. Pass `lapse.askedAt` as the optional third
 * argument — the two-arg form checks only the 7-day gap.
 */
export function shouldAskExitSurvey(
  lastSeenAt: string | null,
  today: string,
  askedAt?: string | null,
): boolean {
  if (!lastSeenAt) return false;
  if (daysBetweenIso(lastSeenAt, today) < 7) return false;
  if (askedAt && daysBetweenIso(askedAt, today) < 30) return false;
  return true;
}

export interface ExitSurveyProps {
  open: boolean;
  onClose: () => void;
}

export function ExitSurvey({ open, onClose }: ExitSurveyProps) {
  const app = useApp();
  const [reason, setReason] = useState<{ key: string; label: string } | null>(null);
  const today = localIsoDate();

  // A re-open starts the question over.
  useEffect(() => {
    if (open) setReason(null);
  }, [open]);

  const choose = (r: { key: string; label: string }) => {
    setReason(r);
    track("exit_survey", { reason: r.key });
    app.setLapse({ askedAt: today, reason: r.label });
  };

  const pause = () => {
    app.setLapse({
      askedAt: today,
      reason: reason?.label ?? app.lapse?.reason,
      pausedUntil: plusDaysIso(today, 60),
    });
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="What changed?">
      <p className="text-[14px] leading-relaxed text-cocoa-soft">
        One tap helps Pip do better — that’s all.
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {REASONS.map((r) => {
          const on = reason?.key === r.key;
          return (
            <button
              key={r.key}
              type="button"
              aria-pressed={on}
              onClick={() => choose(r)}
              className={
                "min-h-11 rounded-full px-4 text-[14px] font-bold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] " +
                (on
                  ? "bg-ink text-cream"
                  : "bg-paper text-cocoa-soft ring-1 ring-line-strong hover:text-cocoa")
              }
            >
              {r.label}
            </button>
          );
        })}
      </div>

      {reason ? (
        <div className="mt-4">
          <PipBubble mood="happy" tone="mint" size={48}>
            <span className="block">Thanks — no judgement. Want to pause for 2 months?</span>
            <span className="mt-1 block text-[12px] text-cocoa-soft">
              Nothing is deleted; your journal and stickers wait for you.
            </span>
            <span className="mt-2.5 flex flex-wrap gap-2">
              <Button variant="mint" onClick={pause}>
                Pause
              </Button>
              <Button variant="secondary" onClick={onClose}>
                Keep going
              </Button>
            </span>
          </PipBubble>
        </div>
      ) : null}
    </Sheet>
  );
}
