import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

function request(body: unknown): Request {
  return new Request("http://localhost:3000/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** ISO date N days from the real clock (local, like the route's math). */
function isoDaysFrom(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

describe("POST /api/checkout (simulated path)", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    delete process.env.STRIPE_SECRET_KEY;
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.STRIPE_SECRET_KEY;
    vi.unstubAllGlobals();
  });

  it("returns an entitlement that is exactly the 7-day trial", async () => {
    const res = await POST(request({ planId: "yearly", deviceId: "dev-123" }));
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      simulated: boolean;
      planId: string;
      entitlement: { tier: string; plan: string; expiresAt: string };
      trialEndsAt: string;
      renewsAt: string;
      amountCents: number;
      currency: string;
    };

    expect(data.simulated).toBe(true);
    expect(data.planId).toBe("yearly");
    // Honest trial semantics: expiry == trial end, not the full period.
    expect(data.entitlement.tier).toBe("pro");
    expect(data.entitlement.plan).toBe("yearly");
    expect(data.entitlement.expiresAt).toBe(data.trialEndsAt);
    expect(data.trialEndsAt).toBe(isoDaysFrom(7));
    expect(data.renewsAt).toBe(isoDaysFrom(365));
    expect(data.amountCents).toBe(7999);
    expect(data.currency).toBe("usd");
  });

  it("uses the monthly plan's period for renewsAt", async () => {
    const res = await POST(request({ planId: "monthly" }));
    const data = (await res.json()) as { renewsAt: string; amountCents: number };
    expect(data.renewsAt).toBe(isoDaysFrom(30));
    expect(data.amountCents).toBe(1299);
  });

  it("rejects unknown plans and bad bodies", async () => {
    expect((await POST(request({ planId: "lifetime" }))).status).toBe(400);
    const bad = new Request("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "not json",
    });
    expect((await POST(bad)).status).toBe(400);
  });
});

describe("POST /api/checkout (Stripe path)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.STRIPE_SECRET_KEY;
    vi.unstubAllGlobals();
  });

  it("creates a subscription Checkout Session and returns only { url }", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_123");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "cs_test", url: "https://checkout.stripe.com/pay/cs_test" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(request({ planId: "monthly", deviceId: "dev-456" }));
    expect(res.status).toBe(200);
    const data = (await res.json()) as { url: string; mode: string };
    expect(data.url).toBe("https://checkout.stripe.com/pay/cs_test");
    expect(data.mode).toBe("stripe");
    expect(data).not.toHaveProperty("entitlement");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk_test_123");
    const body = String(init.body);
    expect(body).toContain("mode=subscription");
    expect(body).toContain("subscription_data%5Btrial_period_days%5D=7");
    expect(body).toContain("line_items%5B0%5D%5Bprice_data%5D%5Bunit_amount%5D=1299");
    expect(body).toContain("%5Brecurring%5D%5Binterval%5D=month");
    expect(body).toContain("client_reference_id=dev-456");
    expect(body).toContain("success_url=http%3A%2F%2Flocalhost%3A3000%2Fpricing%3Fsession_id%3D%7BCHECKOUT_SESSION_ID%7D");
    expect(body).toContain("cancel_url=http%3A%2F%2Flocalhost%3A3000%2Fpricing");
  });

  it("surfaces a Stripe failure as 502 without leaking details", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_123");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: {} }) }));
    const res = await POST(request({ planId: "yearly" }));
    expect(res.status).toBe(502);
    const data = (await res.json()) as { error: string };
    expect(data.error).toBe("stripe_unavailable");
  });
});
