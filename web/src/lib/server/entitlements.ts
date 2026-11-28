import type { Entitlement } from "@/lib/domain/billing";
import { dataFile } from "@/lib/server/doc-store";

/** Server-side entitlement store location (shared by /api/entitlement and the Stripe webhook). */

export const ENTITLEMENTS_KEY = "tinytable:entitlements";

export interface StoredEntry {
  entitlement: Entitlement;
  renewsAt: string;
  updatedAt: string;
}

export function entitlementsFile(): string {
  return process.env.TINYTABLE_ENTITLEMENTS_FILE ?? dataFile("entitlements.json");
}
