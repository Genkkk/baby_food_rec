"use client";

import { useState } from "react";
import type { AppMode } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import { Button, Chip, Sticker } from "@/components/ui";
import { MomentShell } from "./moment-shell";

const COPY: Record<AppMode, { title: string; body: (name: string) => string }> = {
  sick: {
    title: "Sick week is on",
    body: (name) => `Gentle 15-minute purées and mashes, quick no-cook picks first, and nothing new until ${name || "the little one"} is back to themselves.`,
  },
  travel: {
    title: "Away week is on",
    body: () => "No-cook, 5-minute and freezer-friendly meals only — nothing new while you're away.",
  },
};

/**
 * Life modes (TT-21 sick · TT-24 travel). Resting state: two chips. Active:
 * one Pip line about what changed, when it started, and the way back.
 */
export function ModeCard({
  mode,
  since,
  babyName,
  onPick,
  onTurnOff,
}: {
  mode: AppMode | null;
  since?: string;
  babyName: string;
  onPick: (kind: AppMode) => void;
  onTurnOff: () => void;
}) {
  const [justSet, setJustSet] = useState(false);
  if (mode) {
    const copy = COPY[mode];
    return (
      <MomentShell
        kind="mode"
        tone={mode === "sick" ? "peach" : "sky"}
        mood={mode === "sick" ? "worried" : "happy"}
        sticker={<Sticker tone={mode === "sick" ? "peach" : "sky"} rotate={-3}>{mode === "sick" ? "Sick week" : "Away week"}</Sticker>}
        title={copy.title}
        body={
          <>
            <p>{copy.body(babyName)}</p>
            {justSet ? (
              <p className="mt-2 text-[13px] font-bold text-mint-deep" role="status">
                Done — the table changes from the next plan. Turn it off any time.
              </p>
            ) : null}
          </>
        }
        actions={
          <>
            {since ? <Chip tone="paper">On since {formatDateShort(since)}</Chip> : null}
            <Button variant="secondary" onClick={onTurnOff}>
              Turn off
            </Button>
          </>
        }
      />
    );
  }
  return (
    <MomentShell
      kind="mode"
      tone="paper"
      mood="thinking"
      title="A different kind of week?"
      body={<p>Sick or away, Pip can change the table for the week — and change it back the moment you are.</p>}
      actions={
        <>
          <Button variant="secondary" onClick={() => { setJustSet(true); onPick("sick"); }}>
            Sick this week
          </Button>
          <Button variant="secondary" onClick={() => { setJustSet(true); onPick("travel"); }}>
            Away this week
          </Button>
        </>
      }
    />
  );
}

