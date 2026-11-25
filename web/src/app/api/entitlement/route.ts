import { NextResponse } from "next/server";
import type { Entitlement } from "@/lib/domain/billing";
import { dataFile, readDoc } from "@/lib/server/doc-store";

/**
 * GET /api/entitlement?deviceId=… — re-sync a device with what the webhook
 * stored server-side (TT-14 "Restore purchases"). Entitlements live in a
 * small JSON document (Redis when configured, .data/entitlements.json
 * locally); nothing about the baby is ever involved — just a device id.
 */

export const runtime = "nodejs";

export const ENTITLEMENTS_KEY = "tinytable:entitlements";

export interface StoredEntry {
  entitlement: Entitlement;
  renewsAt: string;
  updatedAt: string;
}

export function entitlementsFile(): string {
  return process.env.TINYTABLE_ENTITLEMENTS_FILE ?? dataFile("entitlements.json");
}

export async function GET(req: Request) {
  const deviceId = new URL(req.url).searchParams.get("deviceId");
  if (!deviceId) {
    return NextResponse.json({ error: "missing_deviceId" }, { status: 400 });
  }
  const store = await readDoc<Record<string, StoredEntry>>(ENTITLEMENTS_KEY, entitlementsFile(), {});
  const entry = store[deviceId.slice(0, 64)];
  if (!entry?.entitlement) {
    return NextResponse.json({ entitlement: null });
  }
  return NextResponse.json({
    entitlement: entry.entitlement,
    renewsAt: entry.renewsAt,
    updatedAt: entry.updatedAt,
  });
}
