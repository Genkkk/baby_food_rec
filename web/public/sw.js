/*
 * TinyTable service worker (TT-01) — plain JavaScript, no build step, no deps.
 *
 * Caching
 *   install        precache the app shell (the tabs + the styleguide) and the
 *                  manifest/icons, so an installed app opens offline before
 *                  every page has been visited.
 *   navigations    network first, then the last-seen copy from cache — a page
 *                  she has opened once always opens offline. Next.js's full
 *                  client-side navigations (the RSC fetch) get the same
 *                  treatment; link prefetches are left alone.
 *   /_next/static  stale-while-revalidate (hashed, immutable files), plus
 *                  icons, fonts and the manifest.
 *   /api/*         never touched — network only. Offline, the app's own
 *                  planner falls back to the on-device engine (use-planner).
 *
 * Reminders (opt-in, best effort, while the app is open or installed)
 *   The page posts { type: "schedule", ... } (built in src/lib/pwa.ts); the
 *   SW arms a timer for each enabled slot's window start and shows a local
 *   notification with the meal the page named. SW timers are not guaranteed
 *   — the page re-posts when it becomes visible and every 10 minutes, and a
 *   slot never fires twice in one day. Where Chrome's Periodic Background
 *   Sync exists it wakes us too. A service worker cannot read localStorage,
 *   so the latest schedule is mirrored into IndexedDB here.
 */

const VERSION = "v1";
const NAV_CACHE = "tinytable-" + VERSION + "-pages";
const ASSET_CACHE = "tinytable-" + VERSION + "-assets";
const CACHE_PREFIX = "tinytable-";

/** Pages precached on install (the five tabs + the dev styleguide). */
const SHELL = ["/", "/today", "/journal", "/explore", "/me", "/styleguide"];
const SHELL_ASSETS = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-192.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];
const NOTIFICATION_ICON = "/icons/icon-192.png";
const PERIODIC_TAG = "tinytable-reminders";
/** Keep the asset cache bounded across deploys (hashed chunk names change). */
const MAX_ASSETS = 200;

/** Slot windows (local clock) — the page normally sends its own copy. */
const DEFAULT_WINDOWS = {
  breakfast: { start: "07:00", end: "10:00" },
  lunch: { start: "11:30", end: "14:00" },
  dinner: { start: "17:30", end: "19:30" },
};
const SLOT_TITLES = { breakfast: "Breakfast time", lunch: "Lunchtime", dinner: "Dinnertime" };

// ---------- lifecycle ----------

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const pages = await caches.open(NAV_CACHE);
      await Promise.allSettled(SHELL.map((url) => pages.add(new Request(url, { cache: "reload" }))));
      const assets = await caches.open(ASSET_CACHE);
      await Promise.allSettled(SHELL_ASSETS.map((url) => assets.add(new Request(url, { cache: "reload" }))));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith(CACHE_PREFIX) && n !== NAV_CACHE && n !== ASSET_CACHE).map((n) => caches.delete(n)),
      );
      const assets = await caches.open(ASSET_CACHE);
      await trimAssets(assets);
      await self.clients.claim();
    })(),
  );
});

// ---------- fetch ----------

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Plan, agent, checkout, events: network only. Never cached, never answered from cache.
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
    return;
  }

  // Next.js client-side navigation = a fetch with RSC: 1. Full navigations
  // get network-first + cache; link prefetches (partial payloads) pass through.
  if (request.headers.get("rsc") === "1") {
    if (request.headers.get("next-router-prefetch") === "1") return;
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (isStaticAsset(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event, request));
  }
});

function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/_next/image") ||
    pathname.startsWith("/icons/") ||
    pathname === "/manifest.webmanifest" ||
    /\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|ttf|otf|txt|webmanifest)$/.test(pathname)
  );
}

/** Cache key for pages: the URL without the per-build _rsc cache-buster. */
function pageKey(urlString) {
  const url = new URL(urlString);
  url.hash = "";
  url.searchParams.delete("_rsc");
  return url.href;
}

async function networkFirstPage(request) {
  const key = pageKey(request.url);
  const cache = await caches.open(NAV_CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) cache.put(key, fresh.clone());
    return fresh;
  } catch {
    const cached = await cache.match(key);
    if (cached) return cached;
    return offlinePage();
  }
}

async function staleWhileRevalidate(event, request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  const revalidate = fetch(request)
    .then(async (fresh) => {
      if (fresh && fresh.ok) {
        await cache.put(request, fresh.clone());
        await trimAssets(cache);
      }
      return fresh;
    })
    .catch(() => null);
  if (cached) {
    event.waitUntil(revalidate);
    return cached;
  }
  const fresh = await revalidate;
  if (fresh) return fresh;
  return new Response("", { status: 504, statusText: "Offline" });
}

let assetWrites = 0;
async function trimAssets(cache) {
  assetWrites += 1;
  if (assetWrites % 20 !== 0) return;
  const keys = await cache.keys();
  if (keys.length <= MAX_ASSETS) return;
  // keys() is insertion order: drop the oldest (previous deploys' chunks).
  await Promise.all(keys.slice(0, keys.length - MAX_ASSETS).map((k) => cache.delete(k)));
}

/** Refresh the precached shell from the network (periodic sync). */
async function refreshShell() {
  const pages = await caches.open(NAV_CACHE);
  await Promise.all(
    SHELL.map(async (url) => {
      try {
        const fresh = await fetch(new Request(url, { cache: "reload" }));
        if (fresh.ok) await pages.put(url, fresh);
      } catch {
        /* offline — keep the last copy */
      }
    }),
  );
}

/** Page-driven precache: today's recipes and cook pages (message { type: "precache" }). */
async function precacheUrls(urls) {
  const pages = await caches.open(NAV_CACHE);
  await Promise.allSettled(
    urls
      .filter((u) => typeof u === "string" && u.startsWith("/") && !u.startsWith("//") && !u.startsWith("/api/"))
      .map(async (u) => {
        try {
          const fresh = await fetch(new Request(u, { cache: "reload" }));
          if (fresh.ok) await pages.put(pageKey(new URL(u, self.location.origin).href), fresh);
        } catch {
          /* offline — the page will ask again next time */
        }
      }),
  );
}

function offlinePage() {
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    "<title>Offline · TinyTable</title><style>" +
    "body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#FFF9F0;color:#3F2E27;font-family:ui-rounded,system-ui,-apple-system,sans-serif;padding:24px;text-align:center}" +
    "main{max-width:360px}h1{font-size:22px;margin:0 0 8px}p{font-size:15px;line-height:1.5;margin:0 0 16px;color:#6B564D}" +
    "a{display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border-radius:999px;background:#FF8A5B;color:#fff;font-weight:700;text-decoration:none}" +
    "</style></head><body><main><h1>You&#39;re offline</h1>" +
    "<p>This page hasn&#39;t been saved on this phone yet. Today&#39;s table has &#8212; open it below.</p>" +
    '<a href="/today">Open today&#39;s table</a></main></body></html>';
  return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

// ---------- reminders ----------

let timers = {};
/** The latest schedule in memory (also mirrored to IndexedDB for wake-ups). */
let schedule = null;
const firing = new Set();

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;
  if (data.type === "schedule") {
    event.waitUntil(applySchedule(data));
  } else if (data.type === "precache") {
    event.waitUntil(precacheUrls(Array.isArray(data.urls) ? data.urls : []));
  }
});

self.addEventListener("periodicsync", (event) => {
  if (event.tag !== PERIODIC_TAG) return;
  event.waitUntil(
    (async () => {
      const sched = schedule || (await idbGet("schedule"));
      if (sched) await armTimers(sched, true);
      await refreshShell();
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  const data = (event.notification && event.notification.data) || {};
  const target = typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/today";
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).filter(
        (c) => new URL(c.url).origin === self.location.origin,
      );
      const client = windows[0];
      if (client) {
        try {
          await client.navigate(target);
        } catch {
          client.postMessage({ type: "notificationclick", slot: data.slot ?? null });
          await client.focus();
        }
        return;
      }
      await self.clients.openWindow(target);
    })(),
  );
});

async function applySchedule(msg) {
  const sched = normalizeSchedule(msg);
  schedule = sched;
  await idbSet("schedule", sched);
  await armTimers(sched, msg.catchUp === true);
}

function normalizeSchedule(msg) {
  const slots = msg.slots && typeof msg.slots === "object" ? msg.slots : {};
  return {
    date: typeof msg.date === "string" ? msg.date : localDate(),
    slots: { breakfast: slots.breakfast === true, lunch: slots.lunch === true, dinner: slots.dinner === true },
    windows: { ...DEFAULT_WINDOWS, ...(msg.windows && typeof msg.windows === "object" ? msg.windows : {}) },
    texts: msg.texts && typeof msg.texts === "object" ? msg.texts : {},
  };
}

function clearTimers() {
  for (const t of Object.values(timers)) clearTimeout(t);
  timers = {};
}

/**
 * Arm a timer for each enabled slot's next window start. With catchUp, a
 * slot whose window is already open today (we were asleep when it began)
 * fires now — once per day.
 */
async function armTimers(sched, catchUp) {
  clearTimers();
  const now = new Date();
  const today = localDate(now);
  for (const slot of Object.keys(sched.slots)) {
    if (!sched.slots[slot]) continue;
    if (catchUp && sched.date === today && isWithin(sched.windows[slot], now)) {
      void fire(sched, slot);
      continue;
    }
    const delay = nextOccurrence(sched.windows[slot].start, now).getTime() - now.getTime();
    if (delay <= 0 || delay >= 2 ** 31 - 1) continue;
    timers[slot] = setTimeout(() => {
      delete timers[slot];
      void fire(sched, slot);
    }, delay);
  }
}

async function fire(sched, slot) {
  if (!sched.slots[slot] || firing.has(slot)) return;
  if (!("Notification" in self) || self.Notification.permission !== "granted") return;
  const today = localDate();
  if (sched.date !== today) return;
  // She's looking at the app: Today's nudge rail already says it — no system banner on top.
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true }).catch(() => []);
  if (windows.some((c) => c.visibilityState === "visible")) return;
  firing.add(slot);
  try {
    const fired = (await idbGet("fired")) || {};
    const done = Array.isArray(fired[today]) ? fired[today] : [];
    if (done.includes(slot)) return;
    const text = (sched.texts && sched.texts[slot]) || fallbackText(slot);
    await self.registration.showNotification(text.title, {
      body: text.body,
      icon: NOTIFICATION_ICON,
      tag: "tinytable-" + slot,
      data: { url: "/today", slot },
    });
    await idbSet("fired", { [today]: [...done, slot] });
  } catch {
    /* notifications were switched off since the page asked — nothing to do */
  } finally {
    firing.delete(slot);
  }
}

function fallbackText(slot) {
  return { title: SLOT_TITLES[slot] || "Mealtime", body: "Today's table is ready in TinyTable." };
}

function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function isWithin(win, now) {
  const mins = now.getHours() * 60 + now.getMinutes();
  return mins >= toMinutes(win.start) && mins < toMinutes(win.end);
}

function nextOccurrence(hhmm, now) {
  const [h, m] = String(hhmm).split(":").map(Number);
  const t = new Date(now);
  t.setHours(h || 0, m || 0, 0, 0);
  if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1);
  return t;
}

function localDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

// ---------- IndexedDB (tiny key-value mirror; a SW cannot read localStorage) ----------

const DB_NAME = "tinytable-pwa";
const DB_STORE = "kv";

function idbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  try {
    const db = await idbOpen();
    return await new Promise((resolve, reject) => {
      const req = db.transaction(DB_STORE, "readonly").objectStore(DB_STORE).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbSet(key, value) {
  try {
    const db = await idbOpen();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* storage blocked — reminders stay best-effort */
  }
}
