/**
 * public/sw.js is plain JavaScript with no build step, so it is exercised
 * here in a small fake browser: a vm context with the service-worker globals
 * (caches, clients, Notification, IndexedDB), a controllable clock and
 * queued timers. This keeps the offline + reminder logic honest until it
 * runs in a real browser (production only).
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { createContext, runInContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";

const ORIGIN = "http://localhost:3000";
const LUNCH_TEXT = { title: "Lunchtime", body: "Cod, pea & leek purée is on the table." };

interface FakeEvent {
  type: string;
  request?: Request;
  data?: unknown;
  tag?: string;
  notification?: { data?: Record<string, unknown>; close: () => void };
  waitUntil: (p: unknown) => void;
  respondWith: (p: unknown) => void;
}

function loadSw(start: Date) {
  // vitest runs from web/ (where vitest.config.ts lives), so public/ is a fixed step away.
  const source = readFileSync(path.resolve(process.cwd(), "public", "sw.js"), "utf8");
  let clock = start.getTime();
  class FakeDate extends Date {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(clock);
      else super(...(args as [string | number]));
    }
    static override now() {
      return clock;
    }
  }

  const timers: { at: number; fn: () => void }[] = [];
  const fakeSetTimeout = (fn: () => void, ms = 0) => {
    timers.push({ at: clock + ms, fn });
    return timers.length;
  };
  const fakeClearTimeout = (id: number) => {
    const t = timers[id - 1];
    if (t) t.at = Infinity;
  };
  /** Advance the clock and drain every timer that comes due (and the microtasks they spawn). */
  const advance = async (ms: number) => {
    clock += ms;
    for (let guard = 0; guard < 400; guard++) {
      const due = timers.filter((t) => t.at <= clock);
      if (due.length === 0) break;
      for (const t of due) t.at = Infinity;
      for (const t of due) t.fn();
      await new Promise((r) => setImmediate(r));
    }
    await new Promise((r) => setImmediate(r));
  };
  /** Let every waitUntil promise settle, running the queued callbacks (IDB) they await. */
  const settle = () => advance(0);

  const listeners: Record<string, Array<(e: FakeEvent) => void>> = {};
  const cachesStore = new Map<string, ReturnType<typeof makeCache>>();
  const fetchMock = vi.fn();
  const idbStore = new Map<string, unknown>();
  const clients = {
    claim: vi.fn(async () => undefined),
    matchAll: vi.fn(async () => [] as { visibilityState: string }[]),
    openWindow: vi.fn(async () => undefined),
  };
  const showNotification = vi.fn(async (_title: string, _options?: Record<string, unknown>) => undefined);
  const skipWaiting = vi.fn(async () => undefined);

  function makeCache(name: string) {
    const map = new Map<string, Response>();
    const keyOf = (k: string | { url: string }) => (typeof k === "string" ? k : k.url);
    return {
      name,
      add: vi.fn(async (req: Request) => {
        const res = (await fetchMock(req)) as Response | undefined;
        if (!res || !res.ok) throw new Error("precache failed: " + req.url);
        map.set(keyOf(req), res.clone() as Response);
      }),
      put: vi.fn(async (k: string | { url: string }, v: Response) => void map.set(keyOf(k), v)),
      match: vi.fn(async (k: string | { url: string }) => map.get(keyOf(k))?.clone()),
      keys: vi.fn(async () => [...map.keys()].map((u) => new Request(u))),
      delete: vi.fn(async (k: string | { url: string }) => map.delete(keyOf(k))),
    };
  }

  const swGlobal = {
    addEventListener: (type: string, fn: (e: FakeEvent) => void) => void ((listeners[type] ||= []).push(fn)),
    skipWaiting,
    clients,
    registration: { showNotification },
    location: { origin: ORIGIN },
    Notification: { permission: "granted" },
  };

  const indexedDB = {
    open: () => {
      const tx: { objectStore: () => unknown; oncomplete?: () => void; onerror?: () => void } = {
        objectStore: () => ({
          get: (k: string) => {
            const r: { result?: unknown; onsuccess?: () => void } = {};
            fakeSetTimeout(() => {
              r.result = idbStore.get(k);
              r.onsuccess?.();
            }, 0);
            return r;
          },
          put: (v: unknown, k: string) => {
            idbStore.set(k, v);
            fakeSetTimeout(() => tx.oncomplete?.(), 0);
          },
        }),
        oncomplete: undefined,
        onerror: undefined,
      };
      const req: { result: unknown; onupgradeneeded?: () => void; onsuccess?: () => void; onerror?: () => void } = {
        result: { createObjectStore: () => undefined, transaction: () => tx },
      };
      fakeSetTimeout(() => {
        req.onupgradeneeded?.();
        req.onsuccess?.();
      }, 0);
      return req;
    },
  };

  // In a browser the SW resolves "/" against its own location; Node's Request needs an absolute URL.
  class SwRequest extends Request {
    constructor(input: string | URL | Request, init?: RequestInit) {
      super(typeof input === "string" ? new URL(input, ORIGIN).href : input, init);
    }
  }

  const context = createContext({
    self: swGlobal,
    caches: {
      open: async (name: string) => {
        if (!cachesStore.has(name)) cachesStore.set(name, makeCache(name));
        return cachesStore.get(name);
      },
      keys: async () => [...cachesStore.keys()],
      delete: async (name: string) => cachesStore.delete(name),
    },
    Notification: swGlobal.Notification,
    setTimeout: fakeSetTimeout,
    clearTimeout: fakeClearTimeout,
    Date: FakeDate,
    indexedDB,
    URL,
    Request: SwRequest,
    Response,
    fetch: fetchMock,
    console,
  });
  runInContext(source, context, { filename: "sw.js" });

  const dispatch = (event: Partial<FakeEvent> & { type: string }) => {
    const responded: { value?: unknown } = {};
    const full: FakeEvent = {
      waitUntil: () => undefined,
      respondWith: (p) => void (responded.value = p),
      ...event,
    };
    for (const fn of listeners[full.type] ?? []) fn(full);
    return { responded: responded.value };
  };

  return { dispatch, advance, settle, fetchMock, cachesStore, showNotification, clients, skipWaiting, idbStore };
}

const req = (path: string, init?: RequestInit) => new Request(ORIGIN + path, init);
/** A browser navigation (the SW checks request.mode first; fetch() itself refuses to build one). */
const nav = (path: string) => {
  const r = req(path);
  Object.defineProperty(r, "mode", { value: "navigate" });
  return r;
};
const html = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/html" } });

async function installed(start = new Date(2026, 10, 25, 11, 0)) {
  const sw = loadSw(start);
  sw.fetchMock.mockImplementation(async (r: Request) => html("<html>" + r.url + "</html>"));
  sw.dispatch({ type: "install" });
  await sw.settle();
  return sw;
}

const schedule = (over: Record<string, unknown> = {}) => ({
  type: "schedule",
  date: "2026-11-25",
  slots: { breakfast: false, lunch: true, dinner: false },
  windows: {
    breakfast: { start: "07:00", end: "10:00" },
    lunch: { start: "11:30", end: "14:00" },
    dinner: { start: "17:30", end: "19:30" },
  },
  texts: { lunch: LUNCH_TEXT },
  catchUp: false,
  ...over,
});

describe("service worker: caching", () => {
  it("precaches the shell on install, skips waiting and claims clients", async () => {
    const sw = await installed();
    const urls = sw.fetchMock.mock.calls.map((c) => (c[0] as Request).url.replace(ORIGIN, ""));
    for (const p of ["/", "/today", "/journal", "/explore", "/me", "/styleguide", "/manifest.webmanifest", "/icons/icon-192.png"]) {
      expect(urls).toContain(p);
    }
    expect(sw.skipWaiting).toHaveBeenCalledTimes(1);
    sw.dispatch({ type: "activate" });
    await sw.settle();
    expect(sw.clients.claim).toHaveBeenCalledTimes(1);
  });

  it("serves navigations network-first and keeps the last-seen copy for offline", async () => {
    const sw = await installed();
    sw.fetchMock.mockImplementation(async (r: Request) => html("<html>fresh " + r.url + "</html>"));
    const online = sw.dispatch({ type: "fetch", request: nav("/recipes/peanut-oatmeal") });
    expect(await ((await online.responded) as Response).text()).toContain("fresh");

    sw.fetchMock.mockRejectedValue(new Error("offline"));
    const offline = sw.dispatch({ type: "fetch", request: nav("/recipes/peanut-oatmeal") });
    const res = (await offline.responded) as Response;
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("fresh");
  });

  it("has no dead end offline: an unvisited page gets a Pip-voiced fallback to Today", async () => {
    const sw = await installed();
    sw.fetchMock.mockRejectedValue(new Error("offline"));
    const { responded } = sw.dispatch({ type: "fetch", request: nav("/pantry") });
    const res = (await responded) as Response;
    expect(await res.text()).toContain("Open today&#39;s table");
  });

  it("never touches the API: plan, agent and checkout stay network-only", async () => {
    const sw = await installed();
    const before = sw.fetchMock.mock.calls.length;
    for (const p of ["/api/plan", "/api/agent", "/api/checkout", "/api/events"]) {
      expect(sw.dispatch({ type: "fetch", request: req(p, { method: "POST" }) }).responded).toBeUndefined();
      expect(sw.dispatch({ type: "fetch", request: req(p) }).responded).toBeUndefined();
    }
    await sw.settle();
    expect(sw.fetchMock).toHaveBeenCalledTimes(before); // the browser went straight to the network
  });

  it("revalidates hashed assets in the background and serves them from cache while offline", async () => {
    const sw = await installed();
    sw.fetchMock.mockImplementation(async () => new Response("chunk-v1", { status: 200 }));
    const first = sw.dispatch({ type: "fetch", request: req("/_next/static/chunks/a1b2.js") });
    expect(await ((await first.responded) as Response).text()).toBe("chunk-v1");
    await sw.settle();

    sw.fetchMock.mockRejectedValue(new Error("offline"));
    const second = sw.dispatch({ type: "fetch", request: req("/_next/static/chunks/a1b2.js") });
    expect(await ((await second.responded) as Response).text()).toBe("chunk-v1");
  });

  it("treats Next's full RSC navigation like a page and leaves prefetches alone", async () => {
    const sw = await installed();
    sw.fetchMock.mockImplementation(async (r: Request) =>
      r.headers.get("next-router-prefetch") === "1" ? new Response("partial", { status: 200 }) : new Response("full-rsc", { status: 200 }),
    );
    expect(sw.dispatch({ type: "fetch", request: req("/journal?_rsc=abc", { headers: { rsc: "1", "next-router-prefetch": "1" } }) }).responded).toBeUndefined();

    const full = sw.dispatch({ type: "fetch", request: req("/journal?_rsc=abc", { headers: { rsc: "1" } }) });
    expect(await ((await full.responded) as Response).text()).toBe("full-rsc");

    // Offline, the same navigation (any _rsc value) is answered from the cached payload.
    sw.fetchMock.mockRejectedValue(new Error("offline"));
    const offline = sw.dispatch({ type: "fetch", request: req("/journal?_rsc=zzz", { headers: { rsc: "1" } }) });
    expect(await ((await offline.responded) as Response).text()).toBe("full-rsc");
  });
});

describe("service worker: reminders", () => {
  it("shows the slot's notification at the window start, once per day, and opens Today on tap", async () => {
    const sw = await installed(new Date(2026, 10, 25, 11, 0));
    sw.dispatch({ type: "message", data: schedule() });
    await sw.settle();
    expect(sw.showNotification).not.toHaveBeenCalled();

    await sw.advance(29 * 60_000); // 11:29 — still early
    expect(sw.showNotification).not.toHaveBeenCalled();
    await sw.advance(60_001); // 11:30
    expect(sw.showNotification).toHaveBeenCalledTimes(1);
    expect(sw.showNotification.mock.calls[0][0]).toBe("Lunchtime");
    expect(sw.showNotification.mock.calls[0][1]).toMatchObject({
      body: LUNCH_TEXT.body,
      tag: "tinytable-lunch",
      data: { url: "/today", slot: "lunch" },
    });

    // A re-post while the window is still open (page came back) must not ring twice.
    sw.dispatch({ type: "message", data: schedule({ catchUp: true }) });
    await sw.settle();
    expect(sw.showNotification).toHaveBeenCalledTimes(1);

    sw.dispatch({ type: "notificationclick", notification: { data: { url: "/today", slot: "lunch" }, close: vi.fn() } });
    await sw.settle();
    expect(sw.clients.openWindow).toHaveBeenCalledWith("/today");
  });

  it("catches up a window that opened while the SW was asleep — only when asked, and not for an old schedule", async () => {
    const sw = await installed(new Date(2026, 10, 25, 11, 40)); // inside the lunch window
    sw.dispatch({ type: "message", data: schedule() }); // a fresh toggle-on: no catch-up
    await sw.settle();
    expect(sw.showNotification).not.toHaveBeenCalled();

    sw.dispatch({ type: "message", data: schedule({ catchUp: true }) });
    await sw.settle();
    expect(sw.showNotification).toHaveBeenCalledTimes(1);

    // A day later, yesterday's schedule is ignored.
    await sw.advance(86_400_000);
    sw.dispatch({ type: "message", data: schedule({ catchUp: true }) });
    await sw.settle();
    expect(sw.showNotification).toHaveBeenCalledTimes(1);
  });

  it("stays quiet when she is looking at the app — the nudge rail already speaks", async () => {
    const sw = await installed(new Date(2026, 10, 25, 11, 0));
    sw.clients.matchAll.mockResolvedValue([{ visibilityState: "visible" }]);
    sw.dispatch({ type: "message", data: schedule() });
    await sw.settle();
    await sw.advance(31 * 60_000);
    expect(sw.showNotification).not.toHaveBeenCalled();
  });

  it("remembers the schedule across wake-ups and re-arms on periodic sync", async () => {
    const sw = await installed(new Date(2026, 10, 25, 10, 0));
    sw.dispatch({ type: "message", data: schedule() });
    await sw.settle();
    expect(sw.idbStore.get("schedule")).toMatchObject({ slots: { lunch: true }, texts: { lunch: LUNCH_TEXT } });

    // Chrome's periodic sync wakes the SW: the shell is refreshed and the timer re-armed.
    const before = sw.fetchMock.mock.calls.length;
    sw.dispatch({ type: "periodicsync", tag: "tinytable-reminders" });
    await sw.settle();
    expect(sw.fetchMock.mock.calls.length).toBeGreaterThan(before);
    expect(sw.fetchMock.mock.calls.slice(before).some((c) => (c[0] as Request).url === ORIGIN + "/today")).toBe(true);
    await sw.advance(90 * 60_000);
    expect(sw.showNotification).toHaveBeenCalledTimes(1);
  });
});
