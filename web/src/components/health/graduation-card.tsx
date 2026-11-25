"use client";

import { useState } from "react";
import { track } from "@/lib/track";
import { Button, ButtonLink, Confetti } from "@/components/ui";
import { MomentShell } from "./moment-shell";
import { shareText } from "./share";

/**
 * Graduation (TT-20): at 24 months the first year of tables is a fact. The
 * numbers come from the journal; the book is the journal; nothing is lost —
 * Big-kid mode simply keeps setting the table.
 */
export function GraduationCard({
  babyName,
  mealsLogged,
  allergensCleared,
  stickers,
  onDone,
  onLater,
}: {
  babyName: string;
  mealsLogged: number;
  allergensCleared: number;
  stickers: number;
  /** Hide for good. */
  onDone: () => void;
  /** Hide until tomorrow. */
  onLater: () => void;
}) {
  const [shared, setShared] = useState(false);
  const text = `${babyName}'s first year of tables with TinyTable: ${mealsLogged.toLocaleString("en-US")} meals, ${allergensCleared} allergens cleared, ${stickers} stickers. You did that — Pip just set the table.`;

  const tell = async () => {
    await shareText(`${babyName}'s first year of tables`, text);
    setShared(true);
    track("graduation_share", {});
  };

  return (
    <div className="relative">
      <Confetti />
      <MomentShell
        kind="graduation"
        tone="mint"
        mood="excited"
        title="A whole first year of tables"
        body={
          <>
            <p>
              Eighteen months of TinyTable, {allergensCleared} allergens cleared and every sticker earned along the
              way. You did that — Pip just set the table.
            </p>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              <Stat label="Meals logged" value={mealsLogged.toLocaleString("en-US")} />
              <Stat label="Allergens cleared" value={String(allergensCleared)} />
              <Stat label="Stickers" value={String(stickers)} />
            </dl>
            {shared ? (
              <p className="mt-2 text-[13px] font-bold text-mint-deep" role="status">
                Shared — thank you for spreading the word.
              </p>
            ) : null}
            <p className="mt-2 text-[13px] text-cocoa-soft">
              Big-kid mode keeps going: the table stays set with family meals until you close the profile.
            </p>
          </>
        }
        actions={
          <>
            <ButtonLink href="/journal?print=1">Print the book</ButtonLink>
            <Button variant="secondary" onClick={tell}>
              Tell a friend
            </Button>
            <Button variant="ghost" onClick={onLater}>
              Later
            </Button>
            <Button variant="ghost" onClick={onDone}>
              Done
            </Button>
          </>
        }
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-paper/80 px-3 py-2">
      <dt className="text-[11px] font-bold leading-tight text-cocoa-soft">{label}</dt>
      <dd className="nums mt-0.5 font-display text-[20px] font-extrabold leading-none text-cocoa">{value}</dd>
    </div>
  );
}
