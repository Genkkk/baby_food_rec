"use client";

import { useState } from "react";
import { Badge, Button } from "@/components/ds";
import type { AppMode } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import { MomentShell } from "./moment-shell";

const COPY: Record<AppMode, { title: string; body: (name: string) => string }> = {
  sick: {
    title: "Sick week is on",
    body: (name) =>
      `Gentle 15-minute purées and mashes, quick no-cook picks first, and nothing new until ${name || "the little one"} is back to themselves.`,
  },
  travel: {
    title: "Away week is on",
    body: () => "No-cook, 5-minute and freezer-friendly meals only, and nothing new while you're away.",
  },
};

/**
 * Life modes (TT-21 sick · TT-24 travel). Resting state: two quiet buttons.
 * Active: one line about what changed, when it started, and the way back.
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
        mode={mode}
        badge={since ? <Badge tone={mode === "sick" ? "warn" : "info"}>On since {formatDateShort(since)}</Badge> : null}
        title={copy.title}
        body={
          <>
            <p>{copy.body(babyName)}</p>
            {justSet ? (
              <p className="t-footnote mt-2 font-semibold text-brand" role="status">
                Done. The table changes from the next plan. Turn it off any time.
              </p>
            ) : null}
          </>
        }
        actions={
          <Button variant="secondary" onClick={onTurnOff}>
            Turn off
          </Button>
        }
      />
    );
  }
  return (
    <MomentShell
      kind="mode"
      title="A different kind of week?"
      body={<p>Sick or away, Pip can change the table for the week, and change it back the moment you are.</p>}
      actions={
        <>
          <Button
            variant="secondary"
           
            onClick={() => {
              setJustSet(true);
              onPick("sick");
            }}
          >
            Sick this week
          </Button>
          <Button
            variant="secondary"
           
            onClick={() => {
              setJustSet(true);
              onPick("travel");
            }}
          >
            Away this week
          </Button>
        </>
      }
    />
  );
}
