"use client";

import { useState } from "react";
import { Button, Card, StickerBadge } from "@/components/ui";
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
  "Full recipe library + per-baby safety verdicts",
  "Allergen tracker + reaction logging (always free)",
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

  const plansGrid = (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        {/* Free */}
        <Card className="flex flex-col">
          <h2 className="font-display text-xl font-semibold text-ink">Free</h2>
          <p className="mt-1 font-display text-5xl font-semibold text-ink">$0</p>
          <p className="text-xs font-bold text-ink-soft">forever · no card</p>
          <ul className="mt-5 flex-1 space-y-2.5 text-sm text-ink-soft">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden /> {f}
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-xl bg-cream-deep px-3 py-2.5 text-[11px] font-semibold text-ink-soft">
            <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-forest" aria-hidden />
            Safety never paywalls: trackers, redline screens and reaction
            logging are free for every family.
          </p>
        </Card>

        {/* Pro */}
        <div className="relative">
          <div className="absolute -top-3 right-5 z-10"><StickerBadge tone="clay">Most families pick this</StickerBadge></div>
          <Card className="flex h-full flex-col border-2 border-ink bg-forest text-cream shadow-[var(--shadow-lift)]">
            <h2 className="font-display text-xl font-semibold">TinyTable Pro</h2>
            <div className="mt-1 flex items-baseline gap-2">
              <p className="font-display text-5xl font-semibold">{formatPrice(plan.perMonthCents)}</p>
              <p className="text-sm text-cream/70">/mo</p>
            </div>
            <p className="text-xs font-bold text-apricot">
              {selected === "yearly"
                ? formatPrice(PLANS[1].priceCents) + "/yr · save 49% vs monthly"
                : formatPrice(PLANS[0].priceCents) + "/mo · switch to annual anytime"}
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
                    "rounded-xl border-2 px-3 py-2 text-xs font-extrabold uppercase tracking-wider transition-all " +
                    (selected === id
                      ? "border-apricot bg-apricot text-ink"
                      : "border-cream/25 text-cream/80 hover:border-cream/60")
                  }
                >
                  {id === "yearly" ? "Annual" : "Monthly"}
                </button>
              ))}
            </div>
            <ul className="mt-4 flex-1 space-y-2.5 text-sm text-cream/90">
              {PRO_FEATURES.map((f) => (
                <li key={f} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-apricot" aria-hidden /> {f}
                </li>
              ))}
            </ul>
            <Button
              className="mt-5 w-full !bg-apricot !text-ink !border-ink/30 hover:!brightness-105"
              size="lg"
              onClick={checkout}
              disabled={checkingOut}
            >
              {checkingOut ? "Talking to checkout…" : "Start 7-day free trial"}
            </Button>
            <p className="mt-2 text-center text-[10px] text-cream/60">
              Demo checkout — simulated payment, no card required. Production swaps in Stripe Checkout.
            </p>
          </Card>
        </div>
      </div>
    </>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="text-center">
        <div className="mb-3 flex justify-center"><StickerBadge>7-day free trial · cancel anytime</StickerBadge></div>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          Feed well. Pay once a year, barely.
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
          One delivered baby blend costs {formatPrice(392)}–{formatPrice(649)}.
          TinyTable Pro costs less per <em>month</em> — and it plans every meal
          from 6 months to age 2.
        </p>
      </header>

      {done ? (
        <Card className="border-forest/40 bg-sage-soft/50 text-center animate-pop">
          <Sparkles className="mx-auto h-8 w-8 text-forest" aria-hidden />
          <h2 className="mt-2 font-display text-2xl font-semibold text-forest">
            Welcome to Pro — trial active
          </h2>
          <p className="mt-1 text-sm text-forest/85">
            Simulated payment succeeded (v1 demo — the Stripe boundary is one
            file swap away). Unlimited plans are live on this device.
          </p>
        </Card>
      ) : isPro ? (
        <Card className="border-forest/40 bg-sage-soft/50 text-center">
          <Crown className="mx-auto h-8 w-8 text-forest" aria-hidden />
          <h2 className="mt-2 font-display text-2xl font-semibold text-forest">
            You&apos;re on TinyTable Pro
          </h2>
          <p className="mt-1 text-sm text-forest/85">
            {state.entitlement.plan === "yearly" ? "Annual" : "Monthly"} plan ·
            renews {state.entitlement.expiresAt} (simulated — no card on file in this demo)
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="secondary" size="sm" onClick={app.downgrade}>
              Cancel (demo)
            </Button>
          </div>
        </Card>
      ) : (
        plansGrid
      )}

      {/* Trust rows */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Priced under the apps you already pay for", "Solid Starts $19.99/mo · Huckleberry $14.99/mo · TinyTable $12.99/mo, $6.67/mo on annual."],
          ["Cancel in one tap", "Plans are simulated in v1 — and when Stripe lands, cancellation stays one tap, no dark patterns."],
          ["Your baby's data stays yours", "Everything lives on your device in v1. No accounts, no ads, no selling. Ever."],
        ].map(([t, b]) => (
          <Card key={t} className="bg-cream-deep/40">
            <p className="font-display text-base font-semibold text-ink">{t}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">{b}</p>
          </Card>
        ))}
      </div>

      <MedicalDisclaimer />
    </div>
  );
}
