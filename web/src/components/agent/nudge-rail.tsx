"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, IconButton } from "@/components/ui";
import { PipBubble } from "@/components/pip/pip-bubble";
import { useApp } from "@/lib/app-state";
import { buildNudges, topNudge, type Nudge, type NudgeAction } from "@/lib/domain/nudges";
import { askPip } from "@/lib/pip-bus";
import type { AllergenGroup } from "@/lib/domain/types";

/**
 * NudgeRail — the one proactive note slot on Today (brief §5.2).
 *
 * Everything is computed from state with useMemo (no effects that write
 * state), so it can never re-render loop. At most one note is visible; the
 * X hides a note for the session. Quiet is the default: null when nothing
 * needs a decision.
 */

export function NudgeRail({ className = "" }: { className?: string }) {
  const app = useApp();
  const { state, hydrated, isPro, usageLeftToday } = app;
  const router = useRouter();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const { profile, plan, logs, exposures, history, pantryFoodIds } = state;

  const nudge = useMemo<Nudge | null>(() => {
    if (!hydrated || !profile) return null;
    const all = buildNudges({ profile, plan, logs, exposures, history, pantryFoodIds, isPro, usageLeftToday });
    return topNudge(all.filter((n) => n.id !== dismissed));
  }, [hydrated, profile, plan, logs, exposures, history, pantryFoodIds, isPro, usageLeftToday, dismissed]);

  // The verdict toast outlives the note it came from.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  if ((!nudge || !nudge.actions) && !toast) return null;

  const run = (a: NudgeAction, group?: AllergenGroup) => {
    if (a.kind === "link" && a.href) router.push(a.href);
    else if (a.kind === "intent" && a.text) askPip(a.text);
    else if (a.kind === "verdict" && a.group) {
      app.resolveAllergen(a.group, "cleared");
      setToast("Marked cleared — keeping it in rotation.");
    }
    void group;
  };

  return (
    <section className={"relative animate-pop rounded-card border-2 border-line bg-paper p-4 pr-14 shadow-card " + className} aria-label="Pip's note">
      {nudge ? (
        <div className="flex flex-col gap-3">
          <PipBubble mood={nudge.mood} tone={nudge.tone} size={44}>
            <strong className="block font-display text-[17px] font-bold leading-tight text-cocoa">{nudge.title}</strong>
            <span className="mt-0.5 block text-[13px] leading-relaxed text-cocoa-soft">{nudge.body}</span>
          </PipBubble>
          <div className="flex flex-wrap gap-2">
            {nudge.actions.map((a, i) => (
              <Button
                key={a.label + i}
                size="sm"
                variant={i === 0 ? (a.kind === "verdict" ? "mint" : "primary") : "secondary"}
                onClick={() => run(a)}
              >
                {a.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
      {toast ? (
        <p role="status" className="mt-1 text-[13px] font-bold text-mint-deep">
          {toast}
        </p>
      ) : null}
      {nudge ? (
        <IconButton
          label="Dismiss"
          tone="ghost"
          size={44}
          className="absolute right-2 top-2"
          onClick={() => setDismissed(nudge.id)}
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </IconButton>
      ) : null}
    </section>
  );
}
