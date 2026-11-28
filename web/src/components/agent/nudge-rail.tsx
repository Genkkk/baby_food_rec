"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, IconButton } from "@/components/ui";
import { Pip } from "@/components/pip/pip";
import { useApp } from "@/lib/app-state";
import { buildNudges, topNudge, type Nudge, type NudgeAction } from "@/lib/domain/nudges";
import { askPip } from "@/lib/pip-bus";
import type { AllergenGroup } from "@/lib/domain/types";

/**
 * NudgeRail — the one proactive note slot on Today (brief §5.2).
 *
 * Everything is computed from state with useMemo (no effects that write
 * state), so it can never re-render loop. At most one note is visible; the
 * X hides a note for the session. Quiet is the default: when nothing needs
 * a decision it renders `fallback` (Today passes Pip's one-line day summary)
 * or nothing.
 *
 * v4: this is the "Pip says" strip, the one place Pip speaks on Today. Pip
 * sits beside a display-size line on a paper strip, not in a speech bubble.
 */

export function NudgeRail({ className = "", fallback = null }: { className?: string; fallback?: string | null }) {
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

  if ((!nudge || !nudge.actions) && !toast) {
    if (!fallback || !hydrated) return null;
    return (
      <section className={"flex items-center gap-3 rounded-card bg-paper px-4 py-3.5 shadow-card " + className} aria-label="Pip says">
        <Pip mood="happy" size={44} className="shrink-0" />
        <div className="min-w-0">
          <p className="kicker text-peach-deep">Pip says</p>
          <p className="mt-0.5 text-[15px] font-semibold leading-snug text-cocoa">{fallback}</p>
        </div>
      </section>
    );
  }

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
    <section
      className={"relative animate-pop overflow-hidden rounded-card bg-paper py-4 pl-4 pr-12 shadow-card " + className}
      aria-label="Pip's note"
    >
      {nudge ? (
        <div className="flex items-start gap-3">
          <Pip mood={nudge.mood} size={48} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="kicker text-peach-deep">Pip says</p>
            <strong className="mt-1 block text-balance font-display text-[20px] font-bold leading-[1.15] text-cocoa">{nudge.title}</strong>
            <span className="mt-1 block text-[14px] leading-relaxed text-cocoa-soft">{nudge.body}</span>
            <div className="mt-3 flex flex-wrap gap-2">
              {nudge.actions.map((a, i) => (
                <Button
                  key={a.label + i}
                  size="md"
                  variant={i === 0 ? (a.kind === "verdict" ? "mint" : "ink") : "secondary"}
                  onClick={() => run(a)}
                >
                  {a.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
      {toast ? (
        <p role="status" className="mt-1 text-[14px] font-bold text-mint-deep">
          {toast}
        </p>
      ) : null}
      {nudge ? (
        <IconButton
          label="Dismiss"
          tone="ghost"
          size={44}
          className="absolute right-1.5 top-1.5"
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
