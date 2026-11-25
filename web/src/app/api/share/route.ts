import { NextResponse } from "next/server";
import { createShareAsync, validateSnapshot } from "@/lib/share-store";

/**
 * POST /api/share — turn a day (or today + tomorrow) into a read-only link.
 *
 * Body: { title, babyName?, date, days: DayPlan[], profileUnits } (validated
 * and size-capped in share-store). Returns the host's preview URL
 * (/s/<token>?host=1); the ShareButton strips the host flag before the link
 * leaves the phone. No account, no cookie, nothing about the baby beyond the
 * display name the parent chose to send.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

// A tiny in-memory limiter so an anonymous writer can't churn the file.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 30;
const hits = new Map<string, number[]>();

function limited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return false;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json", message: "Send JSON." }, { status: 400, headers: NO_STORE });
  }

  const ip = (req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "local")
    .split(",")[0]
    .trim();
  if (limited(ip)) {
    return NextResponse.json(
      { error: "rate_limited", message: "Too many links in a row — try again in a minute." },
      { status: 429, headers: NO_STORE },
    );
  }

  const result = validateSnapshot(body);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, message: result.message },
      { status: result.error === "too_large" ? 413 : 400, headers: NO_STORE },
    );
  }

  try {
    const rec = await createShareAsync(result.snapshot);
    return NextResponse.json(
      { url: "/s/" + rec.token + "?host=1", token: rec.token, expiresAt: rec.expiresAt },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "storage_unavailable", message: "Sharing is temporarily unavailable." },
      { status: 507, headers: NO_STORE },
    );
  }
}
