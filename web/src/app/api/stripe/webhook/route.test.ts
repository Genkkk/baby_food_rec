import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { POST } from "./route";
import { verifyStripeSignature } from "@/lib/server/stripe-signature";

const SECRET = "whsec_test_secret";

async function signedRequest(body: string, opts?: { secret?: string; timestamp?: number; header?: string | null }) {
  const timestamp = Math.floor((opts?.timestamp ?? Date.now()) / 1000);
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(opts?.secret ?? SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(timestamp + "." + body))))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const header = opts && "header" in opts ? opts.header : "t=" + timestamp + ",v1=" + mac;
  return new Request("http://localhost:3000/api/stripe/webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json", "stripe-signature": header ?? "" },
    body,
  });
}

function tmpFile(): string {
  return path.join(os.tmpdir(), "tt-entitlements-" + Math.random().toString(36).slice(2) + ".json");
}

describe("verifyStripeSignature", () => {
  const payload = '{"id":"evt_1","type":"checkout.session.completed"}';

  it("accepts a correct signature", async () => {
    const timestamp = Math.floor(Date.now() / 1000);
    expect(await verifyStripeSignature(payload, await sig(payload, timestamp, SECRET), SECRET)).toBe(true);
  });

  it("rejects a wrong secret, stale timestamp and missing header", async () => {
    const timestamp = Math.floor(Date.now() / 1000);
    expect(await verifyStripeSignature(payload, await sig(payload, timestamp, "whsec_other"), SECRET)).toBe(false);
    const stale = Math.floor(Date.now() / 1000) - 4000;
    expect(await verifyStripeSignature(payload, await sig(payload, stale, SECRET), SECRET)).toBe(false);
    expect(await verifyStripeSignature(payload, null, SECRET)).toBe(false);
    expect(await verifyStripeSignature(payload, "t=123", SECRET)).toBe(false);
  });

  async function sig(body: string, timestamp: number, secret: string): Promise<string> {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(timestamp + "." + body))))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return "t=" + timestamp + ",v1=" + mac;
  }
});

describe("POST /api/stripe/webhook", () => {
  let file: string;

  beforeEach(() => {
    file = tmpFile();
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
    vi.stubEnv("TINYTABLE_ENTITLEMENTS_FILE", file);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    try {
      fs.unlinkSync(file);
    } catch {
      /* already gone */
    }
  });

  it("grants an entitlement on checkout.session.completed, keyed by device", async () => {
    const body = JSON.stringify({
      type: "checkout.session.completed",
      data: { object: { id: "cs_1", client_reference_id: "dev-abc", metadata: { planId: "yearly" } } },
    });
    const res = await POST(await signedRequest(body));
    expect(res.status).toBe(200);
    const data = (await res.json()) as { received: boolean; stored: number };
    expect(data.stored).toBe(1);

    const store = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, { entitlement: { tier: string; plan: string }; renewsAt: string }>;
    expect(store["dev-abc"].entitlement.tier).toBe("pro");
    expect(store["dev-abc"].entitlement.plan).toBe("yearly");
  });

  it("extends the entitlement on invoice.paid using period_end", async () => {
    const periodEnd = Math.floor(Date.now() / 1000) + 365 * 86400;
    const body = JSON.stringify({
      type: "invoice.paid",
      data: { object: { id: "in_1", period_end: periodEnd, subscription_details: { metadata: { deviceId: "dev-abc" } } } },
    });
    const res = await POST(await signedRequest(body));
    expect(res.status).toBe(200);
    const store = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, { entitlement: { expiresAt: string } }>;
    expect(store["dev-abc"].entitlement.expiresAt).toBe(new Date(periodEnd * 1000).toISOString().slice(0, 10));
  });

  it("rejects unsigned or wrongly signed deliveries, and 400s without a secret", async () => {
    const body = JSON.stringify({ type: "checkout.session.completed", data: { object: { client_reference_id: "dev-x" } } });
    const unsigned = new Request("http://localhost:3000/api/stripe/webhook", { method: "POST", body });
    expect((await POST(unsigned)).status).toBe(400);

    const wrongSecret = await signedRequest(body, { secret: "whsec_no" });
    expect((await POST(wrongSecret)).status).toBe(400);

    vi.unstubAllEnvs();
    delete process.env.STRIPE_WEBHOOK_SECRET;
    expect((await POST(await signedRequest(body))).status).toBe(400);
  });

  it("acknowledges other event types without storing", async () => {
    const body = JSON.stringify({ type: "customer.updated", data: { object: { id: "cus_1" } } });
    const res = await POST(await signedRequest(body));
    expect(res.status).toBe(200);
    const data = (await res.json()) as { stored: number };
    expect(data.stored).toBe(0);
    expect(fs.existsSync(file)).toBe(false);
  });
});
