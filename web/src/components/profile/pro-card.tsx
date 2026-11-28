"use client";

/**
 * Me §4.7: Pro status (TT-14 client side). Honest trial math: the trial ends
 * in N days, then the plan's price unless cancelled. "Restore purchases"
 * re-syncs the device with what the Stripe webhook stored server-side.
 */

import { useState } from "react";
import { ButtonLink } from "@/components/ui/button-link";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Plate } from "@/components/ui/plate";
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
        setRestoreNote("Purchases restored. Pro is back on.");
      } else {
        setRestoreNote("No purchases found for this device yet.");
      }
    } catch {
      setRestoreNote("Couldn't reach the store just now. Try again in a moment.");
    } finally {
      setRestoring(false);
    }
  }

  const restoreButton = (
    <button
      type="button"
      disabled={restoring}
      onClick={() => void restorePurchases()}
      className="inline-flex min-h-11 items-center rounded-full px-3 font-display text-[14px] font-bold text-cream/85 transition-colors hover:bg-white/10 hover:text-cream disabled:opacity-50"
    >
      {restoring ? "Checking…" : "Restore purchases"}
    </button>
  );

  const note = restoreNote ? (
    <p role="status" className="relative mt-3 text-[13px] font-semibold text-cream/85">
      {restoreNote}
    </p>
  ) : null;

  if (isPro) {
    return (
      <section aria-labelledby="pro-title" className="relative mt-8 overflow-hidden rounded-[28px] bg-plum p-5 text-cream">
        <Crest />
        <div className="relative">
          <Chip tone="butter">Pro</Chip>
          <h2 id="pro-title" className="mt-3 font-display text-[28px] font-extrabold leading-none tracking-[-0.02em]">
            TinyTable Pro
          </h2>
          <p className="nums mt-2 text-[14px] font-semibold text-cream/85">
            {trialDaysLeft !== null ? trialLine(trialDaysLeft, plan) : "Thanks for backing TinyTable"}
          </p>
          <p className="mt-3 max-w-[40ch] text-[14px] leading-relaxed text-cream/80">
            Unlimited plans and swaps, the pantry planner, the allergen scheduler and printable
            summaries are on.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-1">
            {restoreButton}
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="inline-flex min-h-11 items-center rounded-full px-3 font-display text-[14px] font-bold text-cream/85 transition-colors hover:bg-white/10 hover:text-cream"
            >
              Downgrade to free
            </button>
          </div>
          {note}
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
          <p className="text-[15px] leading-relaxed text-cocoa">
            You&apos;ll keep the daily plan, the whole library, the tracker and every safety
            check. Unlimited plans, the pantry planner and the scheduler switch off.
          </p>
        </Sheet>
      </section>
    );
  }

  const cheapest = PLANS.find((p) => p.id === "yearly");
  return (
    <section aria-labelledby="pro-title" className="relative mt-8 overflow-hidden rounded-[28px] bg-plum p-5 text-cream">
      <Crest />
      <div className="relative">
        <p className="kicker text-butter">Go further</p>
        <h2 id="pro-title" className="mt-2 font-display text-[28px] font-extrabold leading-none tracking-[-0.02em]">
          TinyTable Pro
        </h2>
        <p className="nums mt-2 text-[14px] font-semibold text-cream/85">
          {formatPrice(1299) + "/mo · " + formatPrice(7999) + "/yr · 7-day trial" + (cheapest?.savingsLabel ? " · " + cheapest.savingsLabel : "")}
        </p>
        <p className="mt-3 max-w-[40ch] text-[14px] leading-relaxed text-cream/80">
          Unlimited plans and swaps, the pantry planner, the allergen scheduler and printable
          pediatrician summaries. The daily plan, the library, the tracker and safety stay free,
          always.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <ButtonLink href="/pricing" variant="primary">
            See what Pro adds
          </ButtonLink>
          {restoreButton}
        </div>
        {note}
      </div>
    </section>
  );
}

/** Decorative plate stack in the corner of the Pro placemat. */
function Crest() {
  return (
    <div aria-hidden className="pointer-events-none absolute -right-12 -top-14 opacity-90">
      <Plate size={170} tone="plum">
        <svg viewBox="0 0 48 48" className="h-16 w-16 text-plum">
          <path d="M8 34l4-18 9 9 3-13 3 13 9-9 4 18z" fill="currentColor" opacity="0.85" />
          <rect x="8" y="36" width="32" height="4" rx="2" fill="currentColor" opacity="0.85" />
        </svg>
      </Plate>
    </div>
  );
}
