"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/ds";
import { track } from "@/lib/track";
import { MomentShell } from "./moment-shell";
import { shareText } from "./share";

/**
 * Graduation (TT-20): at 24 months the first year of tables is a fact. The
 * numbers come from the journal; the book is the journal; nothing is lost.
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
  const text = `${babyName}'s first year of tables with TinyTable: ${mealsLogged.toLocaleString("en-US")} meals, ${allergensCleared} allergens cleared, ${stickers} stickers. You did that. Pip just set the table.`;

  const tell = async () => {
    await shareText(`${babyName}'s first year of tables`, text);
    setShared(true);
    track("graduation_share", {});
  };

  return (
    <MomentShell
      kind="graduation"
      title="A whole first year of tables"
      body={
        <>
          <p>
            Eighteen months of TinyTable, {allergensCleared} allergens cleared and every sticker earned along the way. You did
            that. Pip just set the table.
          </p>
          <dl className="mt-3 grid grid-cols-3 gap-2">
            <Fact label="Meals logged" value={mealsLogged.toLocaleString("en-US")} />
            <Fact label="Allergens cleared" value={String(allergensCleared)} />
            <Fact label="Stickers" value={String(stickers)} />
          </dl>
          {shared ? (
            <p className="t-footnote mt-2 font-semibold text-brand" role="status">
              Shared. Thank you for spreading the word.
            </p>
          ) : null}
          <p className="t-footnote mt-2 text-fg-subtle">
            Big-kid mode keeps going: the table stays set with family meals until you close the profile.
          </p>
        </>
      }
      actions={
        <>
          <ButtonLink href="/journal?print=1" variant="tonal">
            Print the book
          </ButtonLink>
          <Button variant="secondary" onClick={tell}>
            Tell a friend
          </Button>
          <Button variant="plain" onClick={onLater}>
            Later
          </Button>
          <Button variant="plain" onClick={onDone}>
            Done
          </Button>
        </>
      }
    />
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse rounded-control bg-sunken px-3 py-2.5">
      <dt className="t-caption mt-1 font-medium text-fg-subtle">{label}</dt>
      <dd className="tabular font-heading text-[1.25rem] font-semibold leading-none text-fg">{value}</dd>
    </div>
  );
}
