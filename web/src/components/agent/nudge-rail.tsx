"use client";

/**
 * NudgeRail: the one tip line on Today (spec v5 §5, v6 rules-only).
 *
 * A single quiet line, not a card: a lightbulb, the tip, and its action(s).
 * Tips are rule-based (lib/domain/nudges); there is no assistant behind
 * them. Everything is computed from state with useMemo (no effects that
 * write state), so it can never re-render loop. At most one tip is visible;
 * the X hides it for the session. Quiet is the default: when nothing needs a
 * decision it renders `fallback` (Today passes the plan's one-line summary)
 * or nothing.
 */

import { LightbulbIcon, XIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, IconButton, cn, useToast } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { buildNudges, topNudge, type Nudge, type NudgeAction } from "@/lib/domain/nudges";
import type { LogAmount, MealSlot } from "@/lib/domain/types";

function TipMark() {
  return (
    <span aria-hidden className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
      <LightbulbIcon size={15} weight="fill" />
    </span>
  );
}

export function NudgeRail({
  className = "",
  fallback = null,
  onLog,
  onSwap,
}: {
  className?: string;
  fallback?: string | null;
  /** A "log" action: with an amount it logs in one tap; without, it opens the log sheet. */
  onLog?: (slot: MealSlot, amount?: LogAmount) => void;
  /** A "swap" action: shuffle that slot. */
  onSwap?: (slot: MealSlot) => void;
}) {
  const app = useApp();
  const { state, hydrated } = app;
  const router = useRouter();
  const toast = useToast();
  const [dismissed, setDismissed] = useState<string | null>(null);

  const { profile, plan, logs, exposures, history, pantryFoodIds } = state;

  const nudge = useMemo<Nudge | null>(() => {
    if (!hydrated || !profile) return null;
    const all = buildNudges({ profile, plan, logs, exposures, history, pantryFoodIds });
    return topNudge(all.filter((n) => n.id !== dismissed));
  }, [hydrated, profile, plan, logs, exposures, history, pantryFoodIds, dismissed]);

  const run = (a: NudgeAction) => {
    if (a.kind === "link" && a.href) router.push(a.href);
    else if (a.kind === "log" && a.slot) onLog?.(a.slot, a.amount ?? undefined);
    else if (a.kind === "swap" && a.slot) onSwap?.(a.slot);
    else if (a.kind === "verdict" && a.group) {
      const group = a.group;
      app.resolveAllergen(group, "cleared");
      toast.show({
        message: "Marked cleared. Keeping it in rotation.",
        action: { label: "Undo", onClick: () => app.resolveAllergen(group, "observing") },
      });
    }
  };

  // Only actions this screen can carry out are offered.
  const actions = (nudge?.actions ?? []).filter(
    (a) => (a.kind === "link" && a.href) || a.kind === "verdict" || (a.kind === "log" && onLog) || (a.kind === "swap" && onSwap),
  );

  if (!nudge) {
    if (!fallback || !hydrated) return null;
    return (
      <section aria-label="Tip" className={cn("flex items-start gap-3", className)}>
        <TipMark />
        <p className="t-callout min-w-0 pt-0.5 text-fg-muted">{fallback}</p>
      </section>
    );
  }

  return (
    <section aria-label="Tip" className={cn("flex items-start gap-3", className)}>
      <TipMark />
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="t-callout">
          <strong className="font-semibold text-fg">{nudge.title}</strong>{" "}
          <span className="text-fg-muted">{nudge.body}</span>
        </p>
        {actions.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {actions.map((a, i) => (
              <Button key={a.label + i} variant={i === 0 ? "tonal" : "secondary"} onClick={() => run(a)}>
                {a.label}
              </Button>
            ))}
          </div>
        ) : null}
      </div>
      <IconButton label="Dismiss tip" className="-mr-1.5 -mt-1" onClick={() => setDismissed(nudge.id)}>
        <XIcon size={16} weight="bold" aria-hidden />
      </IconButton>
    </section>
  );
}
