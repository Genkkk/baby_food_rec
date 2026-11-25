import type { DayPlan } from "@/lib/domain/types";

/**
 * TT-06 — the read-only "Tonight's table" link (no accounts).
 *
 * A share link carries a frozen snapshot: one to seven day plans plus the
 * bare minimum of context (title, first date, display name, units). Never a
 * birth date, an allergen list, logs or any other health record — anything
 * here is readable by anyone holding the link.
 */

export interface ShareSnapshot {
  /** e.g. "Tonight's table" · "Tomorrow's table" */
  title: string;
  /** Display name only; optional. */
  babyName?: string;
  /** ISO date (yyyy-mm-dd) of the first shared day — anchors the header. */
  date: string;
  /** 1–7 plans, today and/or tomorrow, oldest first. */
  days: DayPlan[];
  profileUnits: "us" | "metric";
}

/** What the server stores per link. */
export interface ShareRecord {
  /** 10-char base62, crypto random. */
  token: string;
  /** ISO timestamp. */
  createdAt: string;
  /** ISO timestamp — createdAt + 7 days. */
  expiresAt: string;
  snapshot: ShareSnapshot;
}

/** POST /api/share — the snapshot fields at the top level. */
export type ShareCreateBody = ShareSnapshot;

/** POST /api/share response. `url` marks the host's own preview (host=1). */
export interface ShareCreateResponse {
  url: string;
  token: string;
  expiresAt: string;
}

/** GET /api/share/<token> — 200 with the snapshot, or 404 when expired/unknown. */
export interface ShareReadResponse {
  snapshot: ShareSnapshot;
  createdAt: string;
  expiresAt: string;
}
