// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addDays,
  adminKeyOk,
  cleanDeviceId,
  cleanEvents,
  computeDashboard,
  dayOf,
  dayRange,
  normalizeRoute,
  planIngest,
  type CleanEvent,
} from "./analytics";
import { aggregatesReader, applyToAggregates, emptyAggregates, pruneAggregates, type FileAggregates } from "./analytics-store";

const NOW = new Date("2026-11-29T12:00:00Z");
const TODAY = "2026-11-29";

function ev(name: string, props: CleanEvent["props"] = {}): CleanEvent {
  return { name, props, at: NOW.toISOString() };
}

/** Feed events for a device on a given day into an in-memory aggregates doc. */
function feed(doc: FileAggregates, device: string | null, day: string, names: (string | CleanEvent)[]) {
  const at = new Date(day + "T12:00:00Z");
  applyToAggregates(doc, planIngest(device, names.map((x) => (typeof x === "string" ? ev(x) : x)), at));
}

describe("input validation", () => {
  it("maps aliases, buckets unknown names as other and drops malformed ones", () => {
    const out = cleanEvents(
      [{ name: "lookup" }, { name: "week_shopping_copied" }, { name: "mystery_event" }, { name: "Bad Name" }, { name: 42 }, null, { name: "app_open", at: "not a date" }],
      NOW,
    );
    expect(out.map((e) => e.name)).toEqual(["food_lookup", "shopping_copied", "other", "app_open"]);
    expect(out[3].at).toBe(NOW.toISOString());
  });

  it("caps a batch at 50 events", () => {
    expect(cleanEvents(Array.from({ length: 80 }, () => ({ name: "meal_logged" })), NOW)).toHaveLength(50);
  });

  it("never keeps baby data or free text in props", () => {
    const [e] = cleanEvents(
      [
        {
          name: "meal_logged",
          props: {
            slot: "lunch",
            amount: "most",
            baby_name: "Milo",
            food: "egg",
            recipe_id: "r1",
            note: "rash on cheek",
            verdict: "a long sentence that a parent typed into a box, much longer than forty characters",
            weird: "<script>",
            nested: { a: 1 },
            age_months: 9.333,
          },
        },
      ],
      NOW,
    );
    expect(e.props).toEqual({ slot: "lunch", amount: "most", age_months: 9.33 });
  });

  it("normalizes routes and masks share tokens", () => {
    expect(normalizeRoute("/s/AbC123xyz?ref=1")).toBe("/s/[token]");
    expect(normalizeRoute("/recipes/oat-porridge/extra#top")).toBe("/recipes/oat-porridge");
    expect(cleanEvents([{ name: "app_open", props: { route: "/s/secret-token-here" } }], NOW)[0].props.route).toBe("/s/[token]");
  });

  it("accepts uuid-like device ids only", () => {
    expect(cleanDeviceId("8f14e45f-ceea-467f-a0e6-2b5b1f0d2c11")).toBe("8f14e45f-ceea-467f-a0e6-2b5b1f0d2c11");
    expect(cleanDeviceId("")).toBeNull();
    expect(cleanDeviceId("short")).toBeNull();
    expect(cleanDeviceId("has spaces in it")).toBeNull();
    expect(cleanDeviceId(123)).toBeNull();
  });
});

describe("days", () => {
  it("adds days across month and year ends", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(dayRange("2026-11-29", 3)).toEqual(["2026-11-27", "2026-11-28", "2026-11-29"]);
  });

  it("buckets by the configured time zone", () => {
    const late = new Date("2026-11-29T03:00:00Z");
    expect(dayOf(late, "UTC")).toBe("2026-11-29");
    expect(dayOf(late, "America/New_York")).toBe("2026-11-28");
  });
});

describe("planIngest", () => {
  it("counts events per day, marks the device active and feature sets, and holds new-device ops", () => {
    const plan = planIngest("device-aaaa-1", [ev("app_open", { standalone: true }), ev("meal_logged"), ev("meal_logged"), ev("other")], NOW);
    expect(plan.day).toBe(TODAY);
    expect(plan.lines).toHaveLength(4);
    expect(plan.ops).toEqual(
      expect.arrayContaining([
        { op: "hincrby", key: "ev:2026-11-29", field: "app_open", by: 1 },
        { op: "hincrby", key: "ev:2026-11-29", field: "app_open:standalone", by: 1 },
        { op: "hincrby", key: "ev:2026-11-29", field: "meal_logged", by: 2 },
        { op: "hincrby", key: "ev:2026-11-29", field: "other", by: 1 },
        { op: "sadd", key: "dau:2026-11-29", members: ["device-aaaa-1"] },
        { op: "sadd", key: "f:meal_logged:2026-11-29", members: ["device-aaaa-1"] },
        { op: "sadd", key: "f:app_open_standalone:2026-11-29", members: ["device-aaaa-1"] },
      ]),
    );
    expect(plan.ops.some((o) => o.op === "sadd" && o.key.startsWith("f:other"))).toBe(false);
    expect(plan.onNewDevice[0]).toEqual({ op: "sadd", key: "new:2026-11-29", members: ["device-aaaa-1"] });
    expect(plan.ops.filter((o) => o.op === "expire").length).toBeGreaterThan(0);
  });

  it("counts anonymous events without touching device sets", () => {
    const plan = planIngest(null, [ev("meal_logged")], NOW);
    expect(plan.ops.filter((o) => o.op === "sadd")).toEqual([]);
    expect(plan.onNewDevice).toEqual([]);
    const doc = emptyAggregates();
    expect(applyToAggregates(doc, plan)).toBe(false);
    expect(doc.h["ev:2026-11-29"]).toEqual({ meal_logged: 1 });
  });

  it("records a device's first-seen day once", () => {
    const doc = emptyAggregates();
    feed(doc, "device-aaaa-1", "2026-11-20", ["app_open"]);
    feed(doc, "device-aaaa-1", "2026-11-21", ["app_open"]);
    expect(doc.h.first).toEqual({ "device-aaaa-1": "2026-11-20" });
    expect(doc.s["new:2026-11-20"]).toEqual(["device-aaaa-1"]);
    expect(doc.s["new:2026-11-21"]).toBeUndefined();
  });

  it("prunes per-day keys older than ~13 months", () => {
    const doc = emptyAggregates();
    feed(doc, "device-aaaa-1", "2025-01-01", ["app_open"]);
    feed(doc, "device-aaaa-1", TODAY, ["app_open"]);
    pruneAggregates(doc, TODAY);
    expect(doc.s["dau:2025-01-01"]).toBeUndefined();
    expect(doc.s["dau:" + TODAY]).toEqual(["device-aaaa-1"]);
    expect(doc.h.first["device-aaaa-1"]).toBe("2025-01-01");
  });
});

describe("computeDashboard", () => {
  function scenario(): FileAggregates {
    const doc = emptyAggregates();
    // A: installed 10 days ago, back on day 1 and day 7, plans weeks.
    feed(doc, "device-aaaa-1", addDays(TODAY, -10), ["app_open", "onboarding_started", "onboarding_completed"]);
    feed(doc, "device-aaaa-1", addDays(TODAY, -9), ["app_open", "week_planned"]);
    feed(doc, "device-aaaa-1", addDays(TODAY, -3), ["app_open", "week_replanned", "meal_logged"]);
    feed(doc, "device-aaaa-1", TODAY, ["app_open", "meal_logged"]);
    // B: installed 10 days ago, never came back after onboarding started.
    feed(doc, "device-bbbb-2", addDays(TODAY, -10), ["app_open", "onboarding_started"]);
    // C: installed today from the home screen.
    feed(doc, "device-cccc-3", TODAY, [ev("app_open", { standalone: true }), "install_accepted", "favourite_added"]);
    // D: installed 40 days ago, came back exactly 30 days later.
    feed(doc, "device-dddd-4", addDays(TODAY, -40), ["app_open"]);
    feed(doc, "device-dddd-4", addDays(TODAY, -10), ["app_open", "print"]);
    return doc;
  }

  it("computes devices, active counts and stickiness", async () => {
    const d = await computeDashboard(aggregatesReader(scenario()), NOW);
    expect(d.today).toBe(TODAY);
    expect(d.totalDevices).toBe(4);
    expect(d.days).toHaveLength(30);
    expect(d.dau).toBe(2); // A and C
    expect(d.wau).toBe(2); // A (day -3, today) and C
    expect(d.mau).toBe(4);
    const activeSum = d.days.reduce((s, x) => s + x.active, 0); // -10: A,B,D  -9: A  -3: A  today: A,C
    expect(activeSum).toBe(7);
    expect(d.stickiness).toBeCloseTo(7 / 11 / 4); // averaged from the first active day (-10), not over 30 days
    expect(d.days[d.days.length - 1].new).toBe(1);
    expect(d.days.find((x) => x.day === addDays(TODAY, -10))?.new).toBe(2);
  });

  it("computes D1 / D7 / D30 retention by install week, with too-early cells as null", async () => {
    const d = await computeDashboard(aggregatesReader(scenario()), NOW);
    expect(d.cohorts).toHaveLength(8);
    const thisWeek = d.cohorts[0];
    expect(thisWeek.end).toBe(TODAY);
    expect(thisWeek.size).toBe(1); // C
    expect(thisWeek.d1.rate).toBeNull();
    // Week holding day -10: A and B. A came back on day 1 (-9) and day 7 (-3); B never did.
    const wk = d.cohorts.find((c) => c.start <= addDays(TODAY, -10) && c.end >= addDays(TODAY, -10))!;
    expect(wk.size).toBe(2);
    expect(wk.d1).toEqual({ retained: 1, eligible: 2, rate: 0.5 });
    expect(wk.d7).toEqual({ retained: 1, eligible: 2, rate: 0.5 });
    expect(wk.d30.rate).toBeNull();
    // D (day -40) came back on day 30.
    const old = d.cohorts.find((c) => c.start <= addDays(TODAY, -40) && c.end >= addDays(TODAY, -40))!;
    expect(old.d30).toEqual({ retained: 1, eligible: 1, rate: 1 });
    expect(old.d1.rate).toBe(0);
    expect(d.cohortTotal.d30).toEqual({ retained: 1, eligible: 1, rate: 1 });
    expect(d.cohortTotal.d1).toEqual({ retained: 1, eligible: 3, rate: 1 / 3 });
  });

  it("computes onboarding conversion, adoption, paid-version signals and PWA numbers", async () => {
    const d = await computeDashboard(aggregatesReader(scenario()), NOW);
    expect(d.onboarding).toEqual({ started: 2, completed: 1, rate: 0.5 });
    const logged = d.adoption.find((r) => r.id === "meal_logged")!;
    expect(logged.devices).toBe(1);
    expect(logged.share).toBeCloseTo(0.25);
    const week = d.paidSignals.find((r) => r.id === "week")!;
    expect(week.devices).toBe(1); // week_planned + week_replanned from the same device count once
    expect(d.paidSignals.find((r) => r.id === "favourites")!.devices).toBe(1);
    expect(d.paidSignals.find((r) => r.id === "print")!.devices).toBe(1);
    expect(d.paidSignals.find((r) => r.id === "batch")!.devices).toBe(0);
    expect(d.pwa).toEqual({ installs: 1, installDevices: 1, standaloneDevices: 1, standaloneOpens: 1 });
    expect(d.eventTotals.app_open).toBe(7); // D's install day is outside the window
    expect(d.days[d.days.length - 1].events).toBe(5); // app_open x2, meal_logged, install_accepted, favourite_added
  });

  it("is all zeros, not NaN, with no data", async () => {
    const d = await computeDashboard(aggregatesReader(emptyAggregates()), NOW);
    expect(d.totalDevices).toBe(0);
    expect(d.stickiness).toBe(0);
    expect(d.onboarding.rate).toBeNull();
    expect(d.adoption.every((r) => r.share === 0)).toBe(true);
  });
});

describe("adminKeyOk", () => {
  it("requires the configured key", () => {
    expect(adminKeyOk("s3cret-key", { TINYTABLE_ADMIN_KEY: "s3cret-key", NODE_ENV: "production" })).toBe(true);
    expect(adminKeyOk("s3cret-kez", { TINYTABLE_ADMIN_KEY: "s3cret-key", NODE_ENV: "production" })).toBe(false);
    expect(adminKeyOk("dev", { TINYTABLE_ADMIN_KEY: "s3cret-key", NODE_ENV: "development" })).toBe(false);
    expect(adminKeyOk(null, { TINYTABLE_ADMIN_KEY: "s3cret-key" })).toBe(false);
  });

  it("accepts dev only outside production when no key is configured", () => {
    expect(adminKeyOk("dev", { NODE_ENV: "development" })).toBe(true);
    expect(adminKeyOk("dev", { NODE_ENV: "production" })).toBe(false);
    expect(adminKeyOk("other", { NODE_ENV: "development" })).toBe(false);
    expect(adminKeyOk("", { NODE_ENV: "development" })).toBe(false);
  });
});

describe("Redis backend", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("writes one pipeline per POST, a second only for a new device, and reads the dashboard in one", async () => {
    vi.stubEnv("KV_REST_API_URL", "https://kv.example.com/");
    vi.stubEnv("KV_REST_API_TOKEN", "tok");
    const calls: (string | number)[][][] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        expect(url).toBe("https://kv.example.com/pipeline");
        const cmds = JSON.parse(String(init.body)) as (string | number)[][];
        calls.push(cmds);
        return new Response(
          JSON.stringify(
            cmds.map((c) => ({
              result: c[0] === "HSETNX" ? 1 : c[0] === "HGETALL" ? ["meal_logged", "3"] : c[0] === "SINTER" ? ["x"] : c[0] === "SUNIONSTORE" ? 2 : 1,
            })),
          ),
        );
      }),
    );
    vi.resetModules();
    const store = await import("./analytics-store");
    expect(store.analyticsBackend()).toBe("redis");
    const res = await store.ingestEvents("device-aaaa-1", [ev("meal_logged")], NOW);
    expect(res).toEqual({ stored: 1, newDevice: true });
    expect(calls).toHaveLength(2);
    const first = calls[0].map((c) => c[0]);
    expect(first).toEqual(expect.arrayContaining(["HINCRBY", "SADD", "EXPIRE", "RPUSH", "LTRIM", "HSETNX"]));
    expect(calls[0].find((c) => c[0] === "HSETNX")).toEqual(["HSETNX", "tt:a:first", "device-aaaa-1", TODAY]);
    expect(calls[1][0]).toEqual(["SADD", "tt:a:new:" + TODAY, "device-aaaa-1"]);

    const dash = await store.loadDashboard(NOW);
    expect(calls).toHaveLength(3);
    const read = calls[2];
    expect(read[read.length - 1][0]).toBe("DEL");
    expect(read.some((c) => c[0] === "SUNIONSTORE")).toBe(true);
    expect(dash.mau).toBe(2);
    expect(dash.eventTotals.meal_logged).toBe(90);
  });
});
