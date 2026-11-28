"use client";

/**
 * The honest paywall (brief §9): free keeps the daily plan, the whole library,
 * the tracker and reactions — safety is never paywalled. Pro adds convenience
 * surfaces. One panel, two homes: the PaywallSheet (from anywhere) and /pricing.
 */

import { useState } from "react";
import { Pip } from "@/components/pip/pip";
import { Button } from "@/components/ui/button";
import { Confetti } from "@/components/ui/confetti";
import { Chip } from "@/components/ui/chip";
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
  "Pantry planner: cook from what's in the house",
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
        <span className="flex h-24 w-24 items-center justify-center rounded-full bg-butter animate-pop-in">
          <Pip mood="excited" size={76} />
        </span>
        <p className="font-display text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-cocoa">
          Welcome to Pro! First 7 days are free.
        </p>
        <p className="max-w-[36ch] text-[15px] leading-relaxed text-cocoa-soft">
          Unlimited plans, the pantry planner, the scheduler and printable summaries are on.
        </p>
        <p className="nums rounded-full bg-cream-deep px-3 py-1.5 text-[13px] font-bold text-cocoa">{trialSuffix(planId)}.</p>
        <Button size="lg" full onClick={onDone}>
          Back to the table
        </Button>
      </div>
    );
  }

  if (isPro) {
    return (
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-butter">
          <Pip mood="happy" size={62} />
        </span>
        <p className="font-display text-[24px] font-extrabold leading-tight text-cocoa">You&apos;re Pro. The extras are on.</p>
        <Chip tone="plum">Pro</Chip>
        {trialDaysLeft !== null ? (
          <p className="nums text-[14px] font-bold text-cocoa-soft">
            Free trial: {trialDaysLeft} {trialDaysLeft === 1 ? "day" : "days"} left
          </p>
        ) : (
          <p className="text-[14px] font-bold text-cocoa-soft">Thanks for backing TinyTable.</p>
        )}
        <Button full variant="secondary" onClick={onDone}>
          Done
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-butter">
          <Pip mood="excited" size={36} />
        </span>
        <p className="pt-1 font-display text-[19px] font-bold leading-snug text-cocoa">
          {reason ?? "Here's exactly what Pro adds, and everything that stays free."}
        </p>
      </div>

      <ul className="flex flex-col">
        {PRO_UNLOCKS.map((item) => (
          <li key={item} className="flex items-center gap-3 border-b border-line py-2.5 text-[15px] font-semibold leading-snug text-cocoa last:border-b-0">
            <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-plum text-cream">
              <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3.5 8.5l3 3 6-7" />
              </svg>
            </span>
            {item}
          </li>
        ))}
      </ul>

      <div className="rounded-card bg-peach-soft p-2 pt-4">
        <div role="radiogroup" aria-label="Plan" className="grid grid-cols-2 gap-2">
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
                  "relative flex min-h-[148px] flex-col justify-between rounded-[18px] p-4 text-left transition-[background-color,box-shadow,transform] duration-200 ease-out active:scale-[0.98] " +
                  (selected ? "bg-ink text-cream shadow-float" : "bg-paper text-cocoa shadow-card hover:bg-white")
                }
              >
                <span className="flex items-center justify-between gap-1">
                  <span className="font-display text-[16px] font-bold">{plan.label}</span>
                  <span
                    aria-hidden
                    className={
                      "flex h-5 w-5 items-center justify-center rounded-full " +
                      (selected ? "bg-peach text-white" : "ring-[1.5px] ring-inset ring-line-strong")
                    }
                  >
                    {selected ? (
                      <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3.5 8.5l3 3 6-7" />
                      </svg>
                    ) : null}
                  </span>
                </span>
                <span className="mt-3 block">
                  <span className="nums block font-display text-[30px] font-extrabold leading-none tracking-[-0.03em]">
                    {formatPrice(plan.priceCents)}
                    <span className={"text-[13px] font-bold tracking-normal " + (selected ? "text-cream/70" : "text-cocoa-soft")}>
                      {plan.id === "monthly" ? "/mo" : "/yr"}
                    </span>
                  </span>
                  <span className={"mt-1.5 block text-[12px] " + (selected ? "text-cream/75" : "text-cocoa-soft")}>
                    {plan.id === "yearly" ? "about " + formatPrice(plan.perMonthCents) + "/month" : "cancel anytime"}
                  </span>
                </span>
                {plan.savingsLabel ? (
                  <span className="absolute -top-2.5 left-4 rounded-full bg-butter px-2.5 py-1 text-[11px] font-extrabold leading-none text-ink">
                    {plan.savingsLabel}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-center text-[14px] font-bold text-cocoa">7-day free trial on every plan.</p>

      {error ? (
        <p role="alert" className="text-center text-[13px] font-bold text-berry-deep">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <Button size="lg" full disabled={busy} onClick={checkout}>
          {busy ? "Starting trial…" : "Start free trial (demo — no card charged)"}
        </Button>
        <p className="text-center text-[12px] leading-relaxed text-cocoa-faint">
          Demo checkout: no card is charged, ever. Manage or cancel anytime in Me.
        </p>
      </div>

      <div className="flex gap-3 rounded-card bg-mint-soft p-4">
        <svg aria-hidden viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-mint-deep" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" />
          <path d="M9 12l2 2 4-4.5" />
        </svg>
        <p className="text-[13px] leading-relaxed text-mint-deep">{FREE_KEEPS}</p>
      </div>
    </div>
  );
}
