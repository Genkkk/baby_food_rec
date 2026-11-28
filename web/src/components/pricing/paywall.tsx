"use client";

/**
 * The honest paywall (brief §9). Free keeps the daily plan, the whole
 * library, the tracker, reactions and every safety check: safety is never
 * paywalled. Pro adds convenience. One panel, two homes: the PaywallSheet
 * (opened from a moment of value anywhere) and /pricing.
 *
 * Checkout goes through POST /api/checkout: with Stripe configured it
 * redirects to Stripe Checkout; in demo mode the returned entitlement IS the
 * 7-day trial and is granted locally.
 */

import { CheckCircleIcon, CheckIcon, SealCheckIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button, Callout, cn } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { PLANS, formatPrice, type Entitlement } from "@/lib/domain/billing";
import { track } from "@/lib/track";
import { FREE_KEEPS, PRO_UNLOCKS } from "./pro-features";

type PlanId = "monthly" | "yearly";

/** "then $79.99/yr unless you cancel" */
export function trialSuffix(planId: PlanId): string {
  const plan = PLANS.find((p) => p.id === planId);
  const price = plan ? formatPrice(plan.priceCents) : "";
  return "then " + price + (planId === "monthly" ? "/mo" : "/yr") + " unless you cancel";
}

interface CheckoutResponse {
  entitlement?: Entitlement;
  /** Stripe Checkout Session URL: redirect there instead of granting locally. */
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
  const [planId, setPlanId] = useState<PlanId>("yearly");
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
        // Real Stripe Checkout: the entitlement arrives via the webhook.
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
      setError("Checkout didn't go through and nothing was charged. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  if (isPro && justBought) {
    return (
      <div className="flex flex-col items-center gap-3 py-2 text-center motion-safe:animate-enter" aria-live="polite">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-brand">
          <SealCheckIcon size={34} weight="fill" aria-hidden />
        </span>
        <p className="t-headline text-fg">You&apos;re on Pro. The first 7 days are free.</p>
        <p className="t-callout max-w-[36ch] text-fg-muted">
          Unlimited plans, the pantry planner, the allergen scheduler and printable summaries are on.
        </p>
        <p className="t-footnote tabular rounded-full bg-sunken px-3 py-1.5 font-semibold text-fg-muted">
          {"Trial ends in 7 days, " + trialSuffix(planId) + "."}
        </p>
        <Button size="lg" block className="mt-3" onClick={onDone}>
          Back to the table
        </Button>
      </div>
    );
  }

  if (isPro) {
    return (
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-brand">
          <SealCheckIcon size={34} weight="fill" aria-hidden />
        </span>
        <p className="t-headline text-fg">You&apos;re on Pro. The extras are on.</p>
        <p className="t-callout tabular text-fg-muted">
          {trialDaysLeft !== null
            ? "Free trial: " + trialDaysLeft + (trialDaysLeft === 1 ? " day" : " days") + " left"
            : "Thanks for backing TinyTable."}
        </p>
        <Button variant="secondary" block className="mt-3" onClick={onDone}>
          Done
        </Button>
      </div>
    );
  }

  const selected = PLANS.find((p) => p.id === planId);

  return (
    <div className="flex flex-col gap-5">
      <p className="t-body-strong text-fg">{reason ?? "Here's exactly what Pro adds, and everything that stays free."}</p>

      <ul className="flex flex-col gap-2.5" aria-label="What Pro adds">
        {PRO_UNLOCKS.map((item) => (
          <li key={item} className="t-callout flex items-start gap-3 text-fg">
            <CheckIcon aria-hidden size={18} weight="bold" className="mt-0.5 shrink-0 text-brand" />
            {item}
          </li>
        ))}
      </ul>

      <div role="radiogroup" aria-label="Plan" className="grid grid-cols-2 gap-2.5">
        {[...PLANS].reverse().map((plan) => {
          const on = plan.id === planId;
          return (
            <button
              key={plan.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPlanId(plan.id)}
              className={cn(
                "relative flex min-h-[132px] flex-col justify-between rounded-panel p-4 text-left transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.98]",
                on ? "bg-brand-soft ring-2 ring-inset ring-brand" : "bg-surface ring-1 ring-inset ring-hairline-strong hover:bg-sunken/50",
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="t-body-strong text-fg">{plan.label}</span>
                <span
                  aria-hidden
                  className={cn("flex h-6 w-6 items-center justify-center rounded-full", on ? "text-brand" : "ring-[1.5px] ring-inset ring-hairline-strong")}
                >
                  {on ? <CheckCircleIcon size={24} weight="fill" /> : null}
                </span>
              </span>
              <span className="mt-3 block">
                <span className="tabular block font-heading text-[28px] font-semibold leading-none tracking-[-0.02em] text-fg">
                  {formatPrice(plan.priceCents)}
                  <span className="t-footnote ml-0.5 font-semibold tracking-normal text-fg-muted">{plan.id === "monthly" ? "/mo" : "/yr"}</span>
                </span>
                <span className="t-footnote mt-1.5 block text-fg-muted">
                  {plan.id === "yearly" ? "About " + formatPrice(plan.perMonthCents) + "/month" : "Cancel anytime"}
                </span>
              </span>
              {plan.savingsLabel ? (
                <span className="absolute -top-3 left-3 inline-flex h-6 items-center rounded-full bg-brand px-2.5 text-[12px] font-semibold text-fg-inverse">
                  {plan.savingsLabel}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {error ? <Callout tone="danger">{error}</Callout> : null}

      <div className="flex flex-col gap-2">
        <Button size="lg" block loading={busy} onClick={checkout}>
          {busy ? "Starting your trial" : "Start 7-day free trial"}
        </Button>
        <p className="t-footnote text-center text-fg-subtle tabular">
          7-day free trial on every plan, {selected ? trialSuffix(selected.id) : ""}. Cancel anytime.
        </p>
      </div>

      <Callout tone="safe" icon={<ShieldCheckIcon size={20} weight="fill" aria-hidden />}>
        {FREE_KEEPS}
      </Callout>
    </div>
  );
}
