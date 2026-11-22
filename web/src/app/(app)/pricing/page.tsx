"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { MedicalDisclaimer } from "@/components/disclaimer";
import { useApp } from "@/lib/app-state";
import { formatPrice, PLANS, type Entitlement } from "@/lib/domain/billing";
import { Check, Crown, ShieldCheck, Sparkles } from "lucide-react";

const PRO_FEATURES = [
  "Unlimited daily plans, regenerations & swaps",
  "Allergen scheduler woven into every plan",
  "Pantry matcher with shopping-gap list",
  "Printable weekly menus & pediatrician summary",
  "Priority new-recipe drops",
];

const FREE_FEATURES = [
  "1 safety-screened plan per day",
  "Full recipe library + per-baby verdicts",
  "Big-9 tracker + reaction logging — always free",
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
      app.grantEntitlement(data.entitlement);
      setDone(true);
    } catch {
      setDone(false);
    } finally {
      setCheckingOut(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-9">
      <header className="text-center">
        <p className="hud text-lime">Access tiers</p>
        <h1 className="mt-3 font-display text-5xl leading-[1.02] tracking-tight text-text-hi sm:text-6xl">
          Less than one <em className="text-apricot">pouch run.</em>
        </h1>
        <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-text-mid">
          One delivered baby blend costs {formatPrice(392)}–{formatPrice(649)}.
          Pro costs less per month — and plans every meal from 6 months to age 2.
        </p>
      </header>

      {done ? (
        <div className="panel-raised halo rounded-2xl p-8 text-center animate-pop">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-lime/40 bg-lime/10">
            <Sparkles className="h-7 w-7 text-lime" aria-hidden />
          </span>
          <h2 className="mt-5 font-display text-3xl text-text-hi">Welcome to Pro — trial active</h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-text-mid">
            Simulated payment succeeded (v1 demo — the Stripe boundary is one
            file swap away). Unlimited plans are live on this device.
          </p>
          <div className="mt-6 flex justify-center gap-2.5">
            <Button onClick={() => (window.location.href = "/today")}>Plan today&apos;s meals</Button>
            <Button variant="ghost" onClick={() => setDone(false)}>Back to pricing</Button>
          </div>
        </div>
      ) : isPro ? (
        <div className="panel-raised rounded-2xl border-mint/30 p-8 text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-mint/40 bg-mint/10">
            <Crown className="h-7 w-7 text-mint" aria-hidden />
          </span>
          <h2 className="mt-5 font-display text-3xl text-mint">You&apos;re on TinyTable Pro</h2>
          <p className="mt-2 text-sm text-text-mid">
            {state.entitlement.plan === "yearly" ? "Annual" : "Monthly"} plan ·
            renews {state.entitlement.expiresAt} (simulated — no card on file in this demo)
          </p>
          <div className="mt-6 flex justify-center">
            <Button variant="danger" size="sm" onClick={app.downgrade}>
              Cancel (demo)
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {/* Free */}
          <div className="panel-raised rounded-2xl p-7">
            <p className="hud text-text-low">Tier 0 · free forever</p>
            <p className="mt-4 font-display text-6xl text-text-hi">$0</p>
            <ul className="mt-7 space-y-3 text-sm text-text-mid">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex gap-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-lime" aria-hidden /> {f}
                </li>
              ))}
            </ul>
            <p className="mt-7 rounded-xl border border-line bg-white/[0.02] px-4 py-3 text-[11px] font-semibold leading-relaxed text-text-mid">
              <ShieldCheck className="mr-1.5 inline h-3.5 w-3.5 text-mint" aria-hidden />
              Safety never paywalls: trackers, redline screens and reaction
              logging are free for every family.
            </p>
          </div>

          {/* Pro */}
          <div className="panel-raised halo relative rounded-2xl p-7">
            <p className="hud absolute right-6 top-6 rounded-full border border-lime/40 bg-lime/10 px-3 py-1 text-lime">
              7-DAY TRIAL
            </p>
            <p className="hud text-lime">Pro</p>
            <div className="mt-4 flex items-baseline gap-2">
              <p className="font-display text-6xl text-lime">{formatPrice(plan.perMonthCents)}</p>
              <p className="text-sm text-text-low">/mo</p>
            </div>
            <p className="hud mt-2 text-text-low">
              {selected === "yearly"
                ? "BILLED " + formatPrice(PLANS[1].priceCents) + "/YR · SAVE 49%"
                : "MONTHLY · SWITCH TO ANNUAL ANYTIME"}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Billing period">
              {(["monthly", "yearly"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected === id}
                  onClick={() => setSelected(id)}
                  className={
                    "hud rounded-lg border px-3 py-2.5 transition-all " +
                    (selected === id
                      ? "border-lime/60 bg-lime/10 text-lime"
                      : "border-line text-text-mid hover:border-line-strong")
                  }
                >
                  {id === "yearly" ? "ANNUAL" : "MONTHLY"}
                </button>
              ))}
            </div>
            <ul className="mt-5 space-y-3 text-sm text-text-mid">
              {PRO_FEATURES.map((f) => (
                <li key={f} className="flex gap-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-lime" aria-hidden /> {f}
                </li>
              ))}
            </ul>
            <Button
              size="lg"
              className="mt-7 w-full shadow-[0_0_32px_-8px_var(--color-lime-glow)]"
              onClick={checkout}
              disabled={checkingOut}
            >
              {checkingOut ? "Talking to checkout…" : "Start 7-day free trial"}
            </Button>
            <p className="mt-3 text-center font-mono text-[10px] tracking-wide text-text-low">
              DEMO CHECKOUT — SIMULATED PAYMENT · PRODUCTION SWAPS IN STRIPE
            </p>
          </div>
        </div>
      )}

      {/* Trust rows */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Priced under the apps you already pay for", "Solid Starts $19.99/mo · Huckleberry $14.99/mo · TinyTable $12.99/mo, $6.67/mo annual."],
          ["Cancel in one tap", "Simulated in v1 — when Stripe lands, cancellation stays one tap. No dark patterns."],
          ["Your baby's data stays yours", "Everything lives on your device in v1. No accounts, no ads, no selling. Ever."],
        ].map(([t, b]) => (
          <div key={t} className="panel rounded-2xl p-5">
            <p className="font-display text-base text-text-hi">{t}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-text-mid">{b}</p>
          </div>
        ))}
      </div>

      <MedicalDisclaimer />
    </div>
  );
}
