import { NextResponse } from "next/server";
import fs from "node:fs";
import { kvEnabled, kvList, kvPush } from "@/lib/server/kv";
import { dataFile } from "@/lib/server/doc-store";
import path from "node:path";

/**
 * POST /api/events — append first-party counters to a JSONL file.
 * Body: { deviceId, events: [{ name, props?, at }] }. Nothing about the baby
 * is ever sent (see lib/track.ts). Props are size-capped and stringified.
 * GET /api/events?key=… — aggregated counts (requires TINYTABLE_ADMIN_KEY).
 */

export const runtime = "nodejs";

const EVENTS_KEY = "tinytable:events";
const FILE = process.env.TINYTABLE_EVENTS_FILE ?? dataFile("events.jsonl");

function safeProps(p: unknown): Record<string, string | number | boolean> {
  if (!p || typeof p !== "object") return {};
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(p as Record<string, unknown>).slice(0, 12)) {
    if (typeof v === "string") out[k] = v.slice(0, 60);
    else if (typeof v === "number" || typeof v === "boolean") out[k] = v;
  }
  return out;
}

export async function POST(req: Request) {
  let body: { deviceId?: string; events?: { name?: string; props?: unknown; at?: string }[] };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const events = Array.isArray(body?.events) ? body.events.slice(0, 50) : [];
  if (events.length === 0) return NextResponse.json({ ok: true, stored: 0 });
  const deviceId = typeof body.deviceId === "string" ? body.deviceId.slice(0, 64) : "anonymous";
  const lines = events
    .filter((e) => typeof e?.name === "string" && e.name.length <= 64)
    .map((e) => JSON.stringify({ d: deviceId, n: e.name, p: safeProps(e.props), t: typeof e.at === "string" ? e.at.slice(0, 30) : new Date().toISOString() }));
  try {
    if (kvEnabled()) {
      for (const line of lines) await kvPush(EVENTS_KEY, line);
    } else {
      fs.mkdirSync(path.dirname(FILE), { recursive: true });
      fs.appendFileSync(FILE, lines.join("\n") + "\n");
    }
  } catch (err) {
    return NextResponse.json({ ok: false, error: "storage_unavailable" }, { status: 507 });
  }
  return NextResponse.json({ ok: true, stored: lines.length });
}

export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("key");
  const admin = process.env.TINYTABLE_ADMIN_KEY;
  if (!admin || key !== admin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const counts: Record<string, number> = {};
  const byDay: Record<string, Record<string, number>> = {};
  try {
    const text = kvEnabled() ? (await kvList(EVENTS_KEY)).join("\n") : fs.readFileSync(FILE, "utf8");
    for (const line of text.split("\n")) {
      if (!line) continue;
      try {
        const e = JSON.parse(line) as { d: string; n: string; t: string };
        counts[e.n] = (counts[e.n] ?? 0) + 1;
        const day = e.t.slice(0, 10);
        byDay[day] = byDay[day] ?? {};
        byDay[day][e.n] = (byDay[day][e.n] ?? 0) + 1;
      } catch {
        /* skip a torn line */
      }
    }
  } catch {
    /* no file yet */
  }
  return NextResponse.json({ counts, byDay });
}
