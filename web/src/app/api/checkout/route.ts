import { NextResponse } from "next/server";
import { PLANS } from "@/lib/domain/billing";

/**
 * POST /api/checkout — v1 mock payment boundary.
 *
 * In production this route creates a Stripe Checkout Session and returns its
 * URL; the entitlement is granted by the webhook after payment succeeds. In
 * v1 (demo) it grants the entitlement directly and returns it, clearly
 * labeled as a simulated payment. The client contract (planId in,
 * entitlement out) is final, so swapping in Stripe touches only this file.
 */

export const runtime = "nodejs";

export async function POST(req: Request) {
  let planId: string | undefined;
  try {
    const body = (await req.json()) as { planId?: string };
    planId = body.planId;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) {
    return NextResponse.json({ error: "unknown_plan" }, { status: 400 });
  }

  const now = new Date();
  const expires = new Date(now.getTime() + plan.periodDays * 86400000);
  // Trial-first: grant trial window when purchasing without an active sub.
  const trialEnds = new Date(now.getTime() + plan.trialDays * 86400000);

  return NextResponse.json({
    simulated: true,
    gateway: "stripe-checkout (simulated v1)",
    planId: plan.id,
    entitlement: {
      tier: "pro",
      since: now.toISOString().slice(0, 10),
      plan: plan.id,
      // Charge-day is the expiry; the 7-day trial ends earlier and is
      // surfaced client-side from trialEnds.
      expiresAt: expires.toISOString().slice(0, 10),
    },
    trialEndsAt: trialEnds.toISOString().slice(0, 10),
    amountCents: plan.priceCents,
    currency: "usd",
  });
}
