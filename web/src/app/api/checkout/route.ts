import { NextResponse } from "next/server";
import { PLANS } from "@/lib/domain/billing";

/**
 * POST /api/checkout — the payment boundary (TT-14).
 *
 * With STRIPE_SECRET_KEY set: creates a real Stripe Checkout Session
 * (subscription mode, 7-day trial, inline price data — no product records
 * needed) and returns { url } for a redirect. The entitlement itself is
 * granted by /api/stripe/webhook after Stripe confirms payment.
 *
 * Without the key (demo/dev): the simulated path — but with honest trial
 * semantics. The entitlement returned *is the trial*: expiresAt is the trial
 * end (7 days out), and renewsAt names when the paid period would land.
 * Nothing is charged; the demo never fakes a full year of Pro.
 *
 * Body: { planId: "monthly" | "yearly", deviceId?: string }.
 */

export const runtime = "nodejs";

const STRIPE_API = "https://api.stripe.com/v1/checkout/sessions";

function isoDaysFrom(base: Date, days: number): string {
  return new Date(base.getTime() + days * 86400000).toISOString().slice(0, 10);
}

function baseUrl(req: Request): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL;
  try {
    return new URL(req.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}

/** Create a Stripe Checkout Session via the REST API (no SDK). */
async function createStripeSession(req: Request, planId: "monthly" | "yearly", deviceId: string | undefined) {
  const plan = PLANS.find((p) => p.id === planId)!;
  const origin = baseUrl(req);
  const params = new URLSearchParams();
  params.set("mode", "subscription");
  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", "usd");
  params.set("line_items[0][price_data][unit_amount]", String(plan.priceCents));
  params.set("line_items[0][price_data][recurring][interval]", plan.id === "monthly" ? "month" : "year");
  params.set("line_items[0][price_data][product_data][name]", "TinyTable Pro (" + plan.label + ")");
  params.set("subscription_data[trial_period_days]", String(plan.trialDays));
  params.set("metadata[planId]", plan.id);
  if (deviceId) {
    params.set("metadata[deviceId]", deviceId);
    params.set("client_reference_id", deviceId);
  }
  params.set("success_url", origin + "/pricing?session_id={CHECKOUT_SESSION_ID}");
  params.set("cancel_url", origin + "/pricing");

  const res = await fetch(STRIPE_API, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });
  if (!res.ok) throw new Error("stripe_error");
  const session = (await res.json()) as { url?: string };
  if (!session.url) throw new Error("stripe_error");
  return session.url;
}

export async function POST(req: Request) {
  let planId: string | undefined;
  let deviceId: string | undefined;
  try {
    const body = (await req.json()) as { planId?: string; deviceId?: string };
    planId = body.planId;
    deviceId = body.deviceId;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) {
    return NextResponse.json({ error: "unknown_plan" }, { status: 400 });
  }

  if (process.env.STRIPE_SECRET_KEY) {
    try {
      const url = await createStripeSession(req, plan.id, deviceId?.slice(0, 64));
      return NextResponse.json({ url, planId: plan.id, mode: "stripe" });
    } catch {
      return NextResponse.json({ error: "stripe_unavailable" }, { status: 502 });
    }
  }

  // Simulated (demo) path — honest trial semantics.
  const now = new Date();
  const trialEndsAt = isoDaysFrom(now, plan.trialDays);
  const renewsAt = isoDaysFrom(now, plan.periodDays);
  return NextResponse.json({
    simulated: true,
    gateway: "stripe-checkout (simulated)",
    planId: plan.id,
    entitlement: {
      tier: "pro",
      since: now.toISOString().slice(0, 10),
      plan: plan.id,
      // The trial IS the entitlement in demo mode: it ends when the trial
      // ends, unless a real payment (webhook) extends it.
      expiresAt: trialEndsAt,
    },
    trialEndsAt,
    renewsAt,
    amountCents: plan.priceCents,
    currency: "usd",
  });
}
