"use client";

/**
 * Me §4.7 — Pro status (TT-14 client side). Honest trial math: the trial ends
 * in N days, then the plan's price unless cancelled. "Restore purchases"
 * re-syncs the device with what the Stripe webhook stored server-side.
 */

import { useState } from "react";
import { ButtonLink } from "@/components/ui/button-link";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Sticker } from "@/components/ui/chip";
import { Sheet } from "@/components/ui/sheet";
import { useApp } from "@/lib/app-state";
import { PLANS, formatPrice, type Entitlement } from "@/lib/domain/billing";
import { track } from "@/lib/track";

/** "Trial ends in 3 days, then $79.99/yr unless cancelled." */
function trialLine(daysLeft: number, plan: "monthly" | "yearly" | "trial" | null): string {
  const suffix =
    plan === "monthly"
      ? formatPrice(1299) + "/mo"
      : plan === "yearly"
        ? formatPrice(7999) + "/yr"
        : "the plan price";
  const days = daysLeft + (daysLeft === 1 ? " day" : " days");
  return "Trial ends in " + days + ", then " + suffix + " unless cancelled.";
}

interface EntitlementResponse {
  entitlement?: Entitlement | null;
  renewsAt?: string;
}

export function ProCard() {
  const { state, isPro, trialDaysLeft, grantEntitlement, downgrade } = useApp();
  const [confirming, setConfirming] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreNote, setRestoreNote] = useState<string | null>(null);

  const plan = state.entitlement.plan;

  async function restorePurchases(): Promise<void> {
    setRestoring(true);
    setRestoreNote(null);
    track("purchases_restore");
    try {
      const res = await fetch("/api/entitlement?deviceId=" + encodeURIComponent(state.deviceId));
      const data = (await res.json()) as EntitlementResponse;
      if (data.entitlement) {
        grantEntitlement(data.entitlement);
        setRestoreNote("Purchases restored — Pro is back on.");
      } else {
        setRestoreNote("No purchases found for this device yet.");
      }
    } catch {
      setRestoreNote("Couldn't reach the store just now — try again in a moment.");
    } finally {
      setRestoring(false);
    }
  }

  const restoreButton = (
    <Button variant="ghost" size="sm" disabled={restoring} onClick={() => void restorePurchases()}>
      {restoring ? "Checking…" : "Restore purchases"}
    </Button>
  );

  if (isPro) {
    return (
      <Card tone="lilac" className="p-5">
        <div className="flex items-start justify-between gap-3">
          <CardTitle
            sub={trialDaysLeft !== null ? trialLine(trialDaysLeft, plan) : "Thanks for backing TinyTable"}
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
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {restoreButton}
          <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
            Downgrade to free
          </Button>
        </div>
        {restoreNote ? (
          <p role="status" className="mt-2 text-[12px] font-bold text-cocoa-soft">
            {restoreNote}
          </p>
        ) : null}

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

  const cheapest = PLANS.find((p) => p.id === "yearly");
  return (
    <Card className="p-5">
      <CardTitle
        sub={formatPrice(1299) + "/mo · " + formatPrice(7999) + "/yr · 7-day trial" + (cheapest?.savingsLabel ? " · " + cheapest.savingsLabel : "")}
      >
        TinyTable Pro
      </CardTitle>
      <p className="mt-2 text-[13px] leading-relaxed text-cocoa-soft">
        Unlimited plans and swaps, the pantry planner, the allergen scheduler and printable
        pediatrician summaries. The daily plan, the library, the tracker and safety stay free —
        always.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <ButtonLink href="/pricing">See what Pro adds</ButtonLink>
        {restoreButton}
      </div>
      {restoreNote ? (
        <p role="status" className="mt-2 text-[12px] font-bold text-cocoa-soft">
          {restoreNote}
        </p>
      ) : null}
    </Card>
  );
}
