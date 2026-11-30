// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

let dir = "";

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "tt-events-"));
  vi.stubEnv("TINYTABLE_EVENTS_FILE", path.join(dir, "events.jsonl"));
  vi.stubEnv("TINYTABLE_ANALYTICS_FILE", path.join(dir, "analytics.json"));
  vi.stubEnv("TINYTABLE_ADMIN_KEY", "");
  vi.stubEnv("NODE_ENV", "test");
});

afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(dir, { recursive: true, force: true });
});

const DEVICE = "8f14e45f-ceea-467f-a0e6-2b5b1f0d2c11";

function post(body: unknown): Request {
  return new Request("http://localhost/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) });
}

describe("POST /api/events", () => {
  it("stores the raw events and the aggregates", async () => {
    const res = await POST(
      post({
        deviceId: DEVICE,
        events: [
          { name: "app_open", props: { route: "/today", standalone: false, returning: true }, at: new Date().toISOString() },
          { name: "meal_logged", props: { slot: "lunch", amount: "most", baby_name: "Milo" }, at: new Date().toISOString() },
        ],
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, stored: 2 });
    const raw = fs.readFileSync(path.join(dir, "events.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    expect(raw).toHaveLength(2);
    expect(raw[1]).toMatchObject({ d: DEVICE, n: "meal_logged", p: { slot: "lunch", amount: "most" } });
    expect(JSON.stringify(raw)).not.toContain("Milo");
    const agg = JSON.parse(fs.readFileSync(path.join(dir, "analytics.json"), "utf8"));
    expect(Object.values(agg.h.first)).toHaveLength(1);
  });

  it("returns stored: 0 for an empty or all-invalid batch", async () => {
    expect(await (await POST(post({ deviceId: DEVICE, events: [] }))).json()).toEqual({ ok: true, stored: 0 });
    expect(await (await POST(post({ deviceId: DEVICE, events: [{ name: "NOT VALID" }] }))).json()).toEqual({ ok: true, stored: 0 });
  });

  it("rejects bad JSON and oversized bodies", async () => {
    expect((await POST(post("{nope"))).status).toBe(400);
    const big = JSON.stringify({ deviceId: DEVICE, events: [{ name: "app_open", props: { x: "a".repeat(40_000) } }] });
    expect((await POST(post(big))).status).toBe(413);
  });
});

describe("GET /api/events", () => {
  it("is forbidden without a valid key", async () => {
    expect((await GET(new Request("http://localhost/api/events"))).status).toBe(403);
    expect((await GET(new Request("http://localhost/api/events?key=nope"))).status).toBe(403);
  });

  it("rejects the dev key once a real key is configured", async () => {
    vi.stubEnv("TINYTABLE_ADMIN_KEY", "a-long-random-key");
    expect((await GET(new Request("http://localhost/api/events?key=dev"))).status).toBe(403);
    expect((await GET(new Request("http://localhost/api/events?key=a-long-random-key"))).status).toBe(200);
  });

  it("returns the counts, byDay and the dashboard aggregates", async () => {
    await POST(post({ deviceId: DEVICE, events: [{ name: "app_open" }, { name: "lookup", props: { verdict: "yes" } }, { name: "week_planned" }] }));
    await POST(post({ deviceId: "another-device-0002", events: [{ name: "app_open" }] }));
    const res = await GET(new Request("http://localhost/api/events?key=dev&days=7"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.backend).toBe("file");
    expect(body.counts).toEqual({ app_open: 2, food_lookup: 1, week_planned: 1 });
    expect(Object.values(body.byDay)).toEqual([{ app_open: 2, food_lookup: 1, week_planned: 1 }]);
    expect(body.dashboard).toMatchObject({ windowDays: 7, totalDevices: 2, dau: 2, wau: 2, mau: 2 });
    expect(body.dashboard.paidSignals.find((r: { id: string }) => r.id === "week")).toMatchObject({ devices: 1, share: 0.5 });
  });
});
