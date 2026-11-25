import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { PLANS, type Entitlement } from "@/lib/domain/billing";

/**
 * POST /api/stripe/webhook — the only place money turns into an entitlement
 * when real Stripe is wired (TT-14).
 *
 * Verifies the Stripe-Signature header (t=…,v1=… HMAC-SHA256 over
 * "<timestamp>.<raw body>") with WebCrypto — no SDK. On
 * checkout.session.completed and invoice.paid, grants/extends the entitlement
 * for the device (client_reference_id or metadata.deviceId) and stores it in
 * .data/entitlements.json so GET /api/entitlement can re-sync the client.
 *
 * Demo/dev note: the simulated checkout path never hits this route; the
 * entitlement it returns is the trial itself.
 */

export const runtime = "nodejs";

const DEFAULT_FILE = path.join(process.cwd(), ".data", "entitlements.json");
const TOLERANCE_SECONDS = 300;

/** Resolved per call so tests (and env reloads) can redirect it. */
function storeFile(): string {
  return process.env.TINYTABLE_ENTITLEMENTS_FILE ?? DEFAULT_FILE;
}

interface StoredEntry {
  entitlement: Entitlement;
  /** When the paid period lands (the trial, if that's all that happened). */
  renewsAt: string;
  updatedAt: string;
}

function loadStore(): Record<string, StoredEntry> {
  try {
    return JSON.parse(fs.readFileSync(storeFile(), "utf8")) as Record<string, StoredEntry>;
  } catch {
    return {};
  }
}

function saveStore(store: Record<string, StoredEntry>): boolean {
  try {
    const file = storeFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(store, null, 2));
    return true;
  } catch {
    return false;
  }
}

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Verify a Stripe-Signature header against the raw body.
 * Exported for tests; pure + async, WebCrypto only.
 */
export async function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
  toleranceSeconds = TOLERANCE_SECONDS,
  nowMs = Date.now(),
): Promise<boolean> {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.trim());
  let timestamp = "";
  const signatures: string[] = [];
  for (const part of parts) {
    const [k, v] = part.split("=", 2);
    if (k === "t") timestamp = v ?? "";
    else if (k === "v1" && v) signatures.push(v);
  }
  if (!timestamp || signatures.length === 0) return false;
  const age = Math.abs(Math.floor(nowMs / 1000) - Number(timestamp));
  if (!Number.isFinite(age) || age > toleranceSeconds) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = hex(await crypto.subtle.sign("HMAC", key, enc.encode(timestamp + "." + payload)));
  return signatures.some((s) => constantTimeEqual(mac, s.toLowerCase()));
}

/** Pull the device id out of wherever Stripe carried it. */
function deviceIdFrom(obj: Record<string, unknown>): string | undefined {
  const direct = obj.client_reference_id;
  if (typeof direct === "string" && direct) return direct;
  const metadata = obj.metadata as Record<string, unknown> | undefined;
  if (metadata && typeof metadata.deviceId === "string" && metadata.deviceId) return metadata.deviceId;
  const subscriptionDetails = obj.subscription_details as Record<string, unknown> | undefined;
  const subMeta = subscriptionDetails?.metadata as Record<string, unknown> | undefined;
  if (subMeta && typeof subMeta.deviceId === "string" && subMeta.deviceId) return subMeta.deviceId;
  return undefined;
}

function planIdFrom(obj: Record<string, unknown>): "monthly" | "yearly" | null {
  const metadata = obj.metadata as Record<string, unknown> | undefined;
  const raw = typeof metadata?.planId === "string" ? (metadata.planId as string) : undefined;
  const plan = PLANS.find((p) => p.id === raw);
  return plan ? plan.id : null;
}

function daysFrom(base: Date, days: number): string {
  return new Date(base.getTime() + days * 86400000).toISOString().slice(0, 10);
}

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "webhook_secret_not_set" }, { status: 400 });
  }

  const raw = await req.text();
  const header = req.headers.get("stripe-signature");
  const ok = await verifyStripeSignature(raw, header, secret);
  if (!ok) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  let event: { type?: string; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(raw) as typeof event;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const type = event.type ?? "";
  const object = event.data?.object ?? {};

  if (type !== "checkout.session.completed" && type !== "invoice.paid") {
    // Acknowledge everything else so Stripe stops retrying.
    return NextResponse.json({ received: true, stored: 0 });
  }

  const deviceId = deviceIdFrom(object);
  if (!deviceId) {
    // Can't map the payment to a device — nothing we can store.
    return NextResponse.json({ received: true, stored: 0 });
  }

  const today = new Date();
  const planId = planIdFrom(object);
  const periodDays = planId ? (PLANS.find((p) => p.id === planId)?.periodDays ?? 365) : 365;

  // invoice.paid carries the true period end when present. Stripe JSON
  // uses epoch seconds for these fields; accept ISO strings too.
  const periodEndMs =
    typeof object.period_end === "number"
      ? object.period_end * 1000
      : typeof object.period_end === "string" && /^\d+$/.test(object.period_end)
        ? Number(object.period_end) * 1000
        : typeof object.period_end === "string"
          ? Date.parse(object.period_end)
          : NaN;
  const periodEndRaw = Number.isNaN(periodEndMs) ? null : new Date(periodEndMs);
  const paidThrough =
    periodEndRaw && !Number.isNaN(periodEndRaw.getTime())
      ? periodEndRaw.toISOString().slice(0, 10)
      : daysFrom(today, periodDays);

  const store = loadStore();
  store[deviceId.slice(0, 64)] = {
    entitlement: {
      tier: "pro",
      since: today.toISOString().slice(0, 10),
      plan: planId,
      // checkout.session.completed on a trialing subscription means the
      // trial is safely under way; a paid invoice means money moved. Either
      // way the entitlement runs to the paid-through date.
      expiresAt: paidThrough,
    },
    renewsAt: paidThrough,
    updatedAt: today.toISOString(),
  };
  const stored = saveStore(store) ? 1 : 0;

  return NextResponse.json({ received: true, stored });
}
