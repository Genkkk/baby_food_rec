"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { MedicalDisclaimer } from "@/components/disclaimer";
import { useApp } from "@/lib/app-state";
import { formatPrice, PLANS, type Entitlement } from "@/lib/domain/billing";
import { Check, Heart, ShieldCheck, Sparkles } from "lucide-react";

const PRO_FEATURES = [
  "Unlimited daily plans, regenerations & swaps",
  "Allergen scheduler woven into every plan",
  "Pantry matcher with shopping-gap list",
  "Printable weekly menus & pediatrician summary",
  "Priority new-recipe drops",
];

const FREE_FEATURES = [
  "1 safety-screened plan per day",
  "Full recipe library + per-baby safety verdicts",
  "Allergen tracker + reaction logging — always free",
  "Both unit systems, forever",
];

export default function PricingPage() {
  const app = useApp();
  const { isPro, state } = app;
  const [selected, setSelected] = useState<"monthly" | "yearly">("yearly");
  const [checkingOut, setCheckingOut] = useState(false);
  const [done, setDone] = useState(false);
  const plan = PLANS.find((p) => p.id === selected)!;

  async function checkout() {
    setCheckingOut(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: selected }),
      });
      if (!res.ok) throw new Error("checkout_failed");
      const data = (await res.json()) as { entitlement: Entitlement; trialEndsAt: string };
      app.grantEntitlement(data.entitlement, true);
      setDone(true);
    } catch {
      setDone(false);
    } finally {
      setCheckingOut(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="text-center">
        <p className="label text-peach-deep">Pricing</p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">
          Less than one delivered <span className="marker">baby meal a month</span>
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
          One delivered baby blend costs {formatPrice(392)}–{formatPrice(649)}.
          TinyTable Pro costs less per <em>month</em> — and it plans every meal
          from 6 months to age 2.
        </p>
      </header>

      {done ? (
        <div className="card animate-pop border-sage/50 bg-sage-soft/50 p-8 text-center">
          <span className="text-5xl">🎉</span>
          <h2 className="mt-4 font-display text-2xl font-bold text-sage-deep">Welcome to Pro — trial active</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
            Simulated payment succeeded (v1 demo — the Stripe boundary is one
            file swap away). Unlimited plans are live on this device.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Button onClick={() => (window.location.href = "/today")}>Plan today&apos;s meals</Button>
            <Button variant="ghost" onClick={() => setDone(false)}>Back to pricing</Button>
          </div>
        </div>
      ) : isPro ? (
        <div className="card border-sage/50 bg-sage-soft/50 p-8 text-center">
          <Heart className="mx-auto h-8 w-8 fill-current text-rose" aria-hidden />
          <h2 className="mt-3 font-display text-2xl font-bold text-sage-deep">You&apos;re on TinyTable Pro</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {state.entitlement.plan === "yearly" ? "Annual" : "Monthly"} plan ·
            renews {state.entitlement.expiresAt} (simulated — no card on file in this demo)
          </p>
          <div className="mt-5 flex justify-center">
            <Button variant="danger" size="sm" onClick={app.downgrade}>Cancel (demo)</Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="card flex flex-col p-6">
            <h2 className="font-display text-xl font-bold text-ink">Free</h2>
            <p className="mt-1 font-display text-5xl font-bold text-ink">$0</p>
            <p className="label mt-2 text-ink-faint">forever · no card</p>
            <ul className="mt-5 flex-1 space-y-2.5 text-sm text-ink-soft">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep" aria-hidden /> {f}
                </li>
              ))}
            </ul>
            <p className="mt-5 rounded-xl bg-bg-warm px-3 py-2.5 text-xs font-semibold text-ink-soft">
              <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-sage-deep" aria-hidden />
              Safety never paywalls: trackers, redline screens and reaction
              logging are free for every family.
            </p>
          </div>

          <div className="relative">
            <div className="absolute -top-3 right-5 z-10">
              <span className="label rotate-2 rounded-xl bg-peach-deep px-3 py-2 text-white shadow-[0_3px_0_0_rgba(59,49,41,0.15)]">
                7-day free trial
              </span>
            </div>
            <div className="card-lift card flex h-full flex-col border-sage/50 bg-gradient-to-b from-sage-soft to-card p-6">
              <h2 className="font-display text-xl font-bold text-sage-deep">TinyTable Pro</h2>
              <div className="mt-1 flex items-baseline gap-2">
                <p className="font-display text-5xl font-bold text-ink">{formatPrice(plan.perMonthCents)}</p>
                <p className="text-sm font-semibold text-ink-soft">/mo</p>
              </div>
              <p className="label mt-2 text-ink-faint">
                {selected === "yearly"
                  ? "billed " + formatPrice(PLANS[1].priceCents) + "/yr · save 49%"
                  : "monthly · switch to annual anytime"}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Billing period">
                {(["monthly", "yearly"] as const).map((id) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected === id}
                    onClick={() => setSelected(id)}
                    className={
                      "rounded-full border-2 px-3 py-2 text-xs font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] " +
                      (selected === id
                        ? "border-sage-deep bg-sage-deep text-white"
                        : "border-line bg-card text-ink-soft hover:border-line-strong")
                    }
                  >
                    {id === "yearly" ? "Annual" : "Monthly"}
                  </button>
                ))}
              </div>
              <ul className="mt-4 flex-1 space-y-2.5 text-sm text-ink-soft">
                {PRO_FEATURES.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep" aria-hidden /> {f}
                  </li>
                ))}
              </ul>
              <Button size="lg" className="mt-5 w-full" onClick={checkout} disabled={checkingOut}>
                <Sparkles className="h-4 w-4" aria-hidden />
                {checkingOut ? "Talking to checkout…" : "Start 7-day free trial"}
              </Button>
              <p className="mt-2 text-center text-[11px] font-semibold text-ink-faint">
                Demo checkout — simulated payment, no card required. Production swaps in Stripe.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["💛", "Priced under the apps you already pay for", "Solid Starts $19.99/mo · Huckleberry $14.99/mo · TinyTable $12.99/mo, $6.67/mo on annual."],
          ["🕊️", "Cancel in one tap", "Plans are simulated in v1 — and when Stripe lands, cancellation stays one tap. No dark patterns."],
          ["🔒", "Your baby's data stays yours", "Everything lives on your device in v1. No accounts, no ads, no selling. Ever."],
        ].map(([emoji, t, b]) => (
          <div key={t} className="card bg-card-soft p-5">
            <span className="text-2xl">{emoji}</span>
            <p className="mt-2 font-display text-base font-bold text-ink">{t}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">{b}</p>
          </div>
        ))}
      </div>

      <MedicalDisclaimer />
    </div>
  );
}
