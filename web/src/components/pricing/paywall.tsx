"use client";

/**
 * The honest paywall (brief §9): free keeps the daily plan, the whole library,
 * the tracker and reactions — safety is never paywalled. Pro adds convenience
 * surfaces. One panel, two homes: the PaywallSheet (from anywhere) and /pricing.
 */

import { useState } from "react";
import { PipBubble } from "@/components/pip/pip-bubble";
import { Button } from "@/components/ui/button";
import { Confetti } from "@/components/ui/confetti";
import { Card } from "@/components/ui/card";
import { Sticker } from "@/components/ui/chip";
import { useApp } from "@/lib/app-state";
import { PLANS, formatPrice, type Entitlement } from "@/lib/domain/billing";
import { track } from "@/lib/track";

/** "Trial ends in 7 days, then $79.99/yr unless cancelled." */
function trialSuffix(planId: "monthly" | "yearly"): string {
  return planId === "monthly"
    ? "then " + formatPrice(1299) + "/mo unless cancelled"
    : "then " + formatPrice(7999) + "/yr unless cancelled";
}

const PRO_UNLOCKS = [
  "Unlimited plans, swaps and regenerations",
  "Pantry planner — cook from what's in the house",
  "14-day allergen introduction scheduler",
  "Printable pediatrician summaries",
  "Saved favourite recipes",
] as const;

const FREE_KEEPS =
  "Free keeps what matters: the daily plan, the whole recipe library, the meal tracker and reaction logging. Safety is never paywalled.";


interface CheckoutResponse {
  entitlement?: Entitlement;
  /** Stripe Checkout Session URL — redirect there instead of granting locally. */
  url?: string;
  renewsAt?: string;
  error?: string;
}

export function PaywallPanel({
  reason,
  onDone,
}: {
  /** Why this surface appeared, in one honest sentence. */
  reason?: string;
  /** Called when the user is done with the panel (success confirmation / already-Pro). */
  onDone: () => void;
}) {
  const { isPro, trialDaysLeft, grantEntitlement } = useApp();
  const [planId, setPlanId] = useState<"monthly" | "yearly">("yearly");
  const [busy, setBusy] = useState(false);
  const [justBought, setJustBought] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkout() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = (await res.json()) as CheckoutResponse;
      if (!res.ok) throw new Error("checkout_failed");
      if (data.url) {
        // Real Stripe Checkout — the entitlement arrives via the webhook.
        track("trial_start", { plan: planId, mode: "stripe" });
        window.location.href = data.url;
        return;
      }
      if (!data.entitlement) throw new Error("checkout_failed");
      // Demo path: the entitlement IS the 7-day trial (expires at trial end).
      track("trial_start", { plan: planId, mode: "demo" });
      grantEntitlement(data.entitlement, true);
      setJustBought(true);
    } catch {
      setError("Checkout didn't go through — nothing was charged. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  if (isPro && justBought) {
    return (
      <div className="relative flex flex-col items-center gap-4 py-2 text-center">
        <Confetti />
        <PipBubble mood="excited" className="animate-pop">
          Welcome to Pro! First 7 days are free.
        </PipBubble>
        <p className="text-[13px] leading-relaxed text-cocoa-soft">
          Unlimited plans, the pantry planner, the scheduler and printable summaries are on.
        </p>
        <p className="nums text-[13px] font-bold text-cocoa">
          {trialSuffix(planId)}.
        </p>
        <Button full onClick={onDone}>
          Back to the table
        </Button>
      </div>
    );
  }

  if (isPro) {
    return (
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <PipBubble mood="happy">You&apos;re Pro — the extras are on.</PipBubble>
        <Sticker tone="lilac" rotate={2}>
          Pro
        </Sticker>
        {trialDaysLeft !== null ? (
          <p className="nums text-[13px] font-bold text-cocoa-soft">
            Free trial — {trialDaysLeft} {trialDaysLeft === 1 ? "day" : "days"} left
          </p>
        ) : (
          <p className="text-[13px] font-bold text-cocoa-soft">Thanks for backing TinyTable.</p>
        )}
        <Button full variant="secondary" onClick={onDone}>
          Done
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PipBubble mood="excited">
        {reason ?? "Here's exactly what Pro adds — and everything that stays free."}
      </PipBubble>

      <p className="text-[13px] leading-relaxed text-cocoa-soft">{FREE_KEEPS}</p>

      <Card tone="lilac" className="p-4">
        <h3 className="font-display text-[15px] font-bold text-cocoa">Pro adds</h3>
        <ul className="mt-2 flex flex-col gap-1.5">
          {PRO_UNLOCKS.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[13px] leading-relaxed text-cocoa">
              <span aria-hidden className="font-display font-extrabold text-mint-deep">
                ✓
              </span>
              {item}
            </li>
          ))}
        </ul>
      </Card>

      <div role="radiogroup" aria-label="Plan" className="flex flex-col gap-2">
        {PLANS.map((plan) => {
          const selected = plan.id === planId;
          return (
            <button
              key={plan.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPlanId(plan.id)}
              className={
                "flex w-full items-center justify-between gap-3 rounded-card border-2 p-4 text-left transition-all " +
                (selected ? "border-peach bg-peach-soft shadow-card" : "border-line bg-paper hover:border-line-strong")
              }
            >
              <span>
                <span className="block font-display text-[17px] font-bold text-cocoa">{plan.label}</span>
                <span className="block text-[12px] text-cocoa-soft">
                  {plan.id === "yearly" ? "about " + formatPrice(plan.perMonthCents) + "/month" : "cancel anytime"}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {plan.savingsLabel ? (
                  <Sticker tone="mint" rotate={-3}>
                    {plan.savingsLabel}
                  </Sticker>
                ) : null}
                <span className="nums font-display text-[20px] font-extrabold text-cocoa">
                  {formatPrice(plan.priceCents)}
                  <span className="text-[12px] font-bold text-cocoa-soft">{plan.id === "monthly" ? "/mo" : "/yr"}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-center text-[13px] font-bold text-cocoa">7-day free trial on every plan.</p>

      {error ? (
        <p role="alert" className="text-center text-[12px] font-bold text-berry-deep">
          {error}
        </p>
      ) : null}

      <Button size="lg" full disabled={busy} onClick={checkout}>
        {busy ? "Starting trial…" : "Start free trial (demo — no card charged)"}
      </Button>
      <p className="text-center text-[12px] leading-relaxed text-cocoa-faint">
        Demo checkout — no card is charged, ever. Manage or cancel anytime in Me.
      </p>
    </div>
  );
}
