/**
 * First-party, privacy-first usage events (contract: docs/product/10-free-rules-only.md §3).
 *
 * Events carry the random per-device id and nothing about the baby: no name,
 * birthday, foods or free text. Props are short strings, numbers or booleans
 * (the server allow-lists and caps them again). Events are queued in memory,
 * batched every few seconds and posted to /api/events, which keeps the raw
 * log plus the daily aggregates behind the owner dashboard (/admin).
 * Everything is mirrored into Vercel Web Analytics as custom events.
 * Nothing is sent if the network is down; nothing blocks the UI.
 */

import { track as vaTrack } from "@vercel/analytics";

type Props = Record<string, string | number | boolean>;

interface Event {
  name: string;
  props?: Props;
  at: string;
}

const MAX_QUEUE = 100;
const BATCH = 20;
const DELAY_MS = 3000;
/** How long a batch may wait for the device id (set once app state loads) before going out anonymous. */
const MAX_ID_WAITS = 5;

const queue: Event[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let deviceId = "";
let idWaits = 0;

export function setTrackDeviceId(id: string): void {
  deviceId = id;
}

export function track(name: string, props?: Props): void {
  if (typeof window === "undefined") return;
  // Mirror into Vercel Web Analytics (custom events → Analytics → Events).
  // Cookieless by design; a no-op when the project has no analytics id.
  try {
    void vaTrack(name, props);
  } catch {
    /* never let analytics break the UI */
  }
  queue.push({ name, props, at: new Date().toISOString() });
  if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE);
  if (queue.length >= BATCH && deviceId) void flush();
  else schedule();
}

function schedule(): void {
  if (!timer) timer = setTimeout(() => void send(false), DELAY_MS);
}

/** Send everything queued now (used on page hide and by tests). */
export async function flush(): Promise<void> {
  await send(true);
}

async function send(force: boolean): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (queue.length === 0) return;
  // The first events of a visit can fire before app state hands us the id;
  // wait a little so they count toward the right device.
  if (!deviceId && !force && idWaits < MAX_ID_WAITS) {
    idWaits++;
    schedule();
    return;
  }
  const batch = queue.splice(0, queue.length);
  try {
    await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId, events: batch }),
      keepalive: true,
    });
  } catch {
    // offline: the batch is dropped; counters are directional, not billing
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => void flush());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flush();
  });
}
