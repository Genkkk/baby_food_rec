"use client";

/**
 * NudgeRail: the one Pip note on Today (spec v5 §5, brief §5.2).
 *
 * A single quiet line, not a card: Pip's mark, the note, and its action(s).
 * Everything is computed from state with useMemo (no effects that write
 * state), so it can never re-render loop. At most one note is visible; the X
 * hides it for the session. Quiet is the default: when nothing needs a
 * decision it renders `fallback` (Today passes Pip's one-line day summary)
 * or nothing.
 */

import { SparkleIcon, XIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, IconButton, cn, useToast } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { buildNudges, topNudge, type Nudge, type NudgeAction } from "@/lib/domain/nudges";
import { askPip } from "@/lib/pip-bus";

function PipMark() {
  return (
    <span aria-hidden className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
      <SparkleIcon size={15} weight="fill" />
    </span>
  );
}

export function NudgeRail({ className = "", fallback = null }: { className?: string; fallback?: string | null }) {
  const app = useApp();
  const { state, hydrated, isPro, usageLeftToday } = app;
  const router = useRouter();
  const toast = useToast();
  const [dismissed, setDismissed] = useState<string | null>(null);

  const { profile, plan, logs, exposures, history, pantryFoodIds } = state;

  const nudge = useMemo<Nudge | null>(() => {
    if (!hydrated || !profile) return null;
    const all = buildNudges({ profile, plan, logs, exposures, history, pantryFoodIds, isPro, usageLeftToday });
    return topNudge(all.filter((n) => n.id !== dismissed));
  }, [hydrated, profile, plan, logs, exposures, history, pantryFoodIds, isPro, usageLeftToday, dismissed]);

  if (!nudge || !nudge.actions) {
    if (!fallback || !hydrated) return null;
    return (
      <section aria-label="Pip says" className={cn("flex items-start gap-3", className)}>
        <PipMark />
        <p className="t-callout min-w-0 pt-0.5 text-fg-muted">{fallback}</p>
      </section>
    );
  }

  const run = (a: NudgeAction) => {
    if (a.kind === "link" && a.href) router.push(a.href);
    else if (a.kind === "intent" && a.text) askPip(a.text);
    else if (a.kind === "verdict" && a.group) {
      const group = a.group;
      app.resolveAllergen(group, "cleared");
      toast.show({
        message: "Marked cleared. Keeping it in rotation.",
        action: { label: "Undo", onClick: () => app.resolveAllergen(group, "observing") },
      });
    }
  };

  return (
    <section aria-label="Pip's note" className={cn("flex items-start gap-3", className)}>
      <PipMark />
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="t-callout">
          <strong className="font-semibold text-fg">{nudge.title}</strong>{" "}
          <span className="text-fg-muted">{nudge.body}</span>
        </p>
        {nudge.actions.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {nudge.actions.map((a, i) => (
              <Button key={a.label + i} variant={i === 0 ? "tonal" : "secondary"} onClick={() => run(a)}>
                {a.label}
              </Button>
            ))}
          </div>
        ) : null}
      </div>
      <IconButton label="Dismiss note" className="-mr-1.5 -mt-1" onClick={() => setDismissed(nudge.id)}>
        <XIcon size={16} weight="bold" aria-hidden />
      </IconButton>
    </section>
  );
}
