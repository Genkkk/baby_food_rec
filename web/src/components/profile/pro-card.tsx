"use client";

/**
 * Me §4.7 — Pro status. Honest pitch when free, trial-days line + a
 * confirm-guarded downgrade when Pro.
 */

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardTitle } from "@/components/ui/card";
import { Sticker } from "@/components/ui/chip";
import { Sheet } from "@/components/ui/sheet";
import { useApp } from "@/lib/app-state";

export function ProCard() {
  const { isPro, trialDaysLeft, downgrade } = useApp();
  const [confirming, setConfirming] = useState(false);

  if (isPro) {
    return (
      <Card tone="lilac" className="p-5">
        <div className="flex items-start justify-between gap-3">
          <CardTitle
            sub={
              trialDaysLeft !== null
                ? "Free trial — " + trialDaysLeft + (trialDaysLeft === 1 ? " day left" : " days left")
                : "Thanks for backing TinyTable"
            }
          >
            TinyTable Pro
          </CardTitle>
          <Sticker tone="lilac" rotate={3}>
            Pro
          </Sticker>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-cocoa-soft">
          Unlimited plans and swaps, the pantry planner, the allergen scheduler and printable
          summaries are on.
        </p>
        <div className="mt-4">
          <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
            Downgrade to free
          </Button>
        </div>

        <Sheet
          open={confirming}
          onClose={() => setConfirming(false)}
          title="Downgrade to free?"
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Keep Pro
              </Button>
              <Button
                variant="berry"
                onClick={() => {
                  downgrade();
                  setConfirming(false);
                }}
              >
                Downgrade
              </Button>
            </div>
          }
        >
          <p className="text-[14px] leading-relaxed text-cocoa">
            You&apos;ll keep the daily plan, the whole library, the tracker and every safety
            check. Unlimited plans, the pantry planner and the scheduler switch off.
          </p>
        </Sheet>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <CardTitle sub="$12.99/mo · $79.99/yr · 7-day trial">TinyTable Pro</CardTitle>
      <p className="mt-2 text-[13px] leading-relaxed text-cocoa-soft">
        Unlimited plans and swaps, the pantry planner, the allergen scheduler and printable
        pediatrician summaries. The daily plan, the library, the tracker and safety stay free —
        always.
      </p>
      <div className="mt-4">
        <ButtonLink href="/pricing">See what Pro adds</ButtonLink>
      </div>
    </Card>
  );
}
