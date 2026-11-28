/**
 * First-party, privacy-first event counters (TT-05).
 *
 * Events carry the random deviceId and nothing about the baby — no name, no
 * birthday, no foods. They are queued in memory, batched every few seconds
 * and posted to /api/events, which appends them to a file on the server.
 * Nothing is sent if the network is down; nothing blocks the UI.
 */

import { track as vaTrack } from "@vercel/analytics";

type Props = Record<string, string | number | boolean>;

interface Event {
  name: string;
  props?: Props;
  at: string;
}

const queue: Event[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let deviceId = "";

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
  if (queue.length >= 20) void flush();
  else if (!timer) timer = setTimeout(() => void flush(), 3000);
}

export async function flush(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (queue.length === 0) return;
  const batch = queue.splice(0, queue.length);
  try {
    await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId, events: batch }),
      keepalive: true,
    });
  } catch {
    // offline — the batch is dropped; counters are directional, not billing
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => void flush());
}