import { NextResponse } from "next/server";
import { MAX_BODY_BYTES, adminKeyOk, cleanDeviceId, cleanEvents } from "@/lib/server/analytics";
import { analyticsBackend, ingestEvents, loadDashboard } from "@/lib/server/analytics-store";

/**
 * POST /api/events: first-party usage events from lib/track.ts.
 *   Body: { deviceId, events: [{ name, props?, at }] } (max 50 events, 32 KB).
 *   Stores the raw events (capped log) and updates the daily aggregates the
 *   owner dashboard reads (lib/server/analytics*.ts). Nothing about the baby
 *   is accepted: prop keys and values are allow-listed and size-capped.
 * GET /api/events?key=…[&days=30]: the dashboard as JSON, plus the older
 *   `counts` / `byDay` shape. Key = TINYTABLE_ADMIN_KEY ("dev" outside production when unset).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });
  let text: string;
  try {
    text = await req.text();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  if (text.length > MAX_BODY_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });
  let body: { deviceId?: unknown; events?: unknown };
  try {
    body = JSON.parse(text) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  const now = new Date();
  const events = cleanEvents(body.events, now);
  if (events.length === 0) return NextResponse.json({ ok: true, stored: 0 });
  try {
    const { stored } = await ingestEvents(cleanDeviceId(body.deviceId), events, now);
    return NextResponse.json({ ok: true, stored });
  } catch {
    return NextResponse.json({ ok: false, error: "storage_unavailable" }, { status: 507 });
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!adminKeyOk(url.searchParams.get("key"))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const days = Math.min(90, Math.max(1, Math.round(Number(url.searchParams.get("days")) || 30)));
  try {
    const dashboard = await loadDashboard(new Date(), days);
    const byDay: Record<string, Record<string, number>> = {};
    for (const d of dashboard.days) if (Object.keys(d.counts).length > 0) byDay[d.day] = d.counts;
    return NextResponse.json(
      { backend: analyticsBackend(), counts: dashboard.eventTotals, byDay, dashboard },
      { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
    );
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
