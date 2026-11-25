import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import type { Entitlement } from "@/lib/domain/billing";

/**
 * GET /api/entitlement?deviceId=… — re-sync a device with what the webhook
 * stored server-side (TT-14 "Restore purchases"). Entitlements are written by
 * /api/stripe/webhook into .data/entitlements.json; nothing about the baby
 * is ever involved — just a device id and a tier.
 */

export const runtime = "nodejs";

function storeFile(): string {
  return process.env.TINYTABLE_ENTITLEMENTS_FILE ?? path.join(process.cwd(), ".data", "entitlements.json");
}

interface StoredEntry {
  entitlement: Entitlement;
  renewsAt: string;
  updatedAt: string;
}

export async function GET(req: Request) {
  const deviceId = new URL(req.url).searchParams.get("deviceId");
  if (!deviceId) {
    return NextResponse.json({ error: "missing_deviceId" }, { status: 400 });
  }

  let entry: StoredEntry | undefined;
  try {
    const store = JSON.parse(fs.readFileSync(storeFile(), "utf8")) as Record<string, StoredEntry>;
    entry = store[deviceId.slice(0, 64)];
  } catch {
    /* no store yet */
  }

  if (!entry?.entitlement) {
    return NextResponse.json({ entitlement: null });
  }
  return NextResponse.json({
    entitlement: entry.entitlement,
    renewsAt: entry.renewsAt,
    updatedAt: entry.updatedAt,
  });
}
