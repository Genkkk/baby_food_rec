import fs from "node:fs";
import path from "node:path";
import { randomInt } from "node:crypto";
import { readDoc, writeDoc } from "@/lib/server/doc-store";
import { kvEnabled } from "@/lib/server/kv";
import {
  ALLERGEN_GROUPS,
  SLOT_ORDER,
  type AllergenGroup,
  type DayPlan,
  type MealSlot,
  type PlanPick,
  type StageId,
} from "@/lib/domain/types";
import type { ShareRecord, ShareSnapshot } from "@/components/share/share-types";

/**
 * Share-link storage (TT-06) — a small JSON file, server-only. Imported by
 * POST/GET /api/share and by the public /s/[token] page; never by a client
 * component (client code imports the types from components/share/share-types).
 *
 * One file (web/.data/shares.json, gitignored) holds every live link:
 * read-modify-write on each create, expired entries pruned on every write,
 * capped at MAX_SHARES (oldest dropped first). Links are write-once and
 * read-only; there is no account and no update path.
 */

export const SHARE_TTL_DAYS = 7;
export const MAX_SHARES = 500;
export const MAX_DAYS = 7;
export const MAX_SNAPSHOT_BYTES = 60 * 1024;

const TOKEN_LENGTH = 10;
const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const TOKEN_RE = new RegExp("^[0-9A-Za-z]{" + TOKEN_LENGTH + "}$");
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const RECIPE_ID = /^[a-z0-9-]{1,80}$/;
const GROUPS = new Set<string>(ALLERGEN_GROUPS);
const STAGES = new Set<number>([1, 2, 3, 4]);

/** Where the links live; override with TINYTABLE_SHARES_FILE (tests, previews). */
export function sharesFile(): string {
  return process.env.TINYTABLE_SHARES_FILE ?? path.join(process.cwd(), ".data", "shares.json");
}

// ---------- tokens ----------

/** 10 characters of base62 from the CSPRNG — ~8.4e17 combinations. */
export function newToken(): string {
  let out = "";
  for (let i = 0; i < TOKEN_LENGTH; i++) out += BASE62[randomInt(0, BASE62.length)];
  return out;
}

export function isValidToken(token: string): boolean {
  return TOKEN_RE.test(token);
}

// ---------- pruning (pure — unit-tested directly) ----------

export function isExpired(rec: Pick<ShareRecord, "expiresAt">, now: Date = new Date()): boolean {
  const t = Date.parse(rec.expiresAt);
  return !Number.isFinite(t) || t <= now.getTime();
}

/** Drops every record whose expiresAt has passed (or is unreadable). */
export function pruneExpired<T extends Pick<ShareRecord, "expiresAt">>(records: T[], now: Date = new Date()): T[] {
  return records.filter((r) => !isExpired(r, now));
}

/** Keeps the newest `max` records by createdAt; oldest go first. */
export function capRecords<T extends Pick<ShareRecord, "createdAt">>(records: T[], max: number = MAX_SHARES): T[] {
  if (records.length <= max) return records;
  return [...records]
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .slice(0, max);
}

// ---------- file I/O ----------

function isRecord(v: unknown): v is ShareRecord {
  if (!v || typeof v !== "object") return false;
  const r = v as Partial<ShareRecord>;
  return typeof r.token === "string" && typeof r.createdAt === "string" && typeof r.expiresAt === "string" && !!r.snapshot;
}

export function readShares(file: string = sharesFile()): ShareRecord[] {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
    return Array.isArray(parsed) ? parsed.filter(isRecord) : [];
  } catch {
    return []; // no file yet, or unreadable — treat as empty
  }
}

/** Atomic write: temp file in the same directory, then rename over the target. */
export function writeShares(records: ShareRecord[], file: string = sharesFile()): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(records));
  fs.renameSync(tmp, file);
}

// ---------- create / read ----------

function addDays(d: Date, days: number): Date {
  const out = new Date(d.getTime());
  out.setUTCDate(out.getUTCDate() + days);
  return out;
}

export function createShare(
  snapshot: ShareSnapshot,
  opts: { file?: string; now?: Date } = {},
): ShareRecord {
  const now = opts.now ?? new Date();
  const file = opts.file ?? sharesFile();
  const live = pruneExpired(readShares(file), now);
  const taken = new Set(live.map((r) => r.token));
  let token = newToken();
  while (taken.has(token)) token = newToken();
  const record: ShareRecord = {
    token,
    createdAt: now.toISOString(),
    expiresAt: addDays(now, SHARE_TTL_DAYS).toISOString(),
    snapshot,
  };
  writeShares(capRecords([...live, record]), file);
  return record;
}

/** The live record for a token, or null when unknown, malformed or expired. */
export function getShare(token: string, opts: { file?: string; now?: Date } = {}): ShareRecord | null {
  if (!isValidToken(token)) return null;
  const rec = readShares(opts.file ?? sharesFile()).find((r) => r.token === token);
  return rec && !isExpired(rec, opts.now ?? new Date()) ? rec : null;
}

// ---------- serverless variants (Redis when configured, files otherwise) ----------

const SHARES_KEY = "tinytable:shares";

export async function readSharesAsync(file: string = sharesFile()): Promise<ShareRecord[]> {
  if (!kvEnabled()) return readShares(file);
  const raw = await readDoc<unknown>(SHARES_KEY, file, []);
  return Array.isArray(raw) ? raw.filter(isRecord) : [];
}

export async function writeSharesAsync(records: ShareRecord[], file: string = sharesFile()): Promise<void> {
  if (!kvEnabled()) {
    writeShares(records, file);
    return;
  }
  await writeDoc(SHARES_KEY, file, records);
}

export async function createShareAsync(
  snapshot: ShareSnapshot,
  opts: { file?: string; now?: Date } = {},
): Promise<ShareRecord> {
  const now = opts.now ?? new Date();
  const file = opts.file ?? sharesFile();
  const live = pruneExpired(await readSharesAsync(file), now);
  const taken = new Set(live.map((r) => r.token));
  let token = newToken();
  while (taken.has(token)) token = newToken();
  const record: ShareRecord = {
    token,
    createdAt: now.toISOString(),
    expiresAt: addDays(now, SHARE_TTL_DAYS).toISOString(),
    snapshot,
  };
  await writeSharesAsync(capRecords([...live, record]), file);
  return record;
}

export async function getShareAsync(token: string, opts: { file?: string; now?: Date } = {}): Promise<ShareRecord | null> {
  if (!isValidToken(token)) return null;
  const rec = (await readSharesAsync(opts.file ?? sharesFile())).find((r) => r.token === token);
  return rec && !isExpired(rec, opts.now ?? new Date()) ? rec : null;
}

// ---------- validation (shape + size; the client is never trusted) ----------

export type ValidationResult =
  | { ok: true; snapshot: ShareSnapshot }
  | { ok: false; error: string; message: string };

const fail = (error: string, message: string): ValidationResult => ({ ok: false, error, message });

function text(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !ISO_DATE.test(v)) return false;
  const d = new Date(v + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function sanitizePick(raw: unknown): PlanPick | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.recipeId !== "string" || !RECIPE_ID.test(p.recipeId)) return null;
  const safetyNotes = Array.isArray(p.safetyNotes)
    ? p.safetyNotes.map((n) => text(n, 240)).filter((n): n is string => n != null).slice(0, 8)
    : [];
  const group =
    typeof p.introducesAllergen === "string" && GROUPS.has(p.introducesAllergen)
      ? (p.introducesAllergen as AllergenGroup)
      : null;
  return { recipeId: p.recipeId, reason: text(p.reason, 240) ?? "", safetyNotes, introducesAllergen: group };
}

function sanitizeDay(raw: unknown): DayPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  if (!isIsoDate(d.date)) return null;
  const stageId = (typeof d.stageId === "number" && STAGES.has(d.stageId) ? d.stageId : 1) as StageId;
  const meals: DayPlan["meals"] = {};
  const rawMeals = d.meals && typeof d.meals === "object" ? (d.meals as Record<string, unknown>) : {};
  for (const slot of SLOT_ORDER) {
    if (!(slot in rawMeals)) continue;
    // An explicit null is kept: the page shows "nothing planned" with the planner's reason.
    if (rawMeals[slot] === null) {
      meals[slot] = null;
      continue;
    }
    const pick = sanitizePick(rawMeals[slot]);
    if (pick) meals[slot] = pick;
  }
  const slotNotes: Partial<Record<MealSlot, string>> = {};
  const rawNotes = d.slotNotes && typeof d.slotNotes === "object" ? (d.slotNotes as Record<string, unknown>) : {};
  for (const slot of SLOT_ORDER) {
    const n = text(rawNotes[slot], 240);
    if (n) slotNotes[slot] = n;
  }
  const day: DayPlan = { date: d.date, meals, summary: text(d.summary, 240) ?? "", stageId };
  if (Object.keys(slotNotes).length > 0) day.slotNotes = slotNotes;
  return day;
}

/**
 * Checks the POST body and returns a cleaned snapshot: unknown keys dropped,
 * strings trimmed and capped, invalid meals treated as empty slots, duplicate
 * dates collapsed. Nothing from the client reaches the file unvalidated.
 */
export function validateSnapshot(body: unknown): ValidationResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("invalid_body", "Send a snapshot object.");
  const b = body as Record<string, unknown>;

  const title = text(b.title, 80);
  if (!title) return fail("title_required", "A title is required.");
  if (!isIsoDate(b.date)) return fail("date_invalid", "date must be an ISO date (yyyy-mm-dd).");
  if (!Array.isArray(b.days) || b.days.length === 0) return fail("days_required", "Include 1 to 7 day plans.");
  if (b.days.length > MAX_DAYS) return fail("too_many_days", "Include at most " + MAX_DAYS + " day plans.");

  const days: DayPlan[] = [];
  const seen = new Set<string>();
  for (const raw of b.days) {
    const day = sanitizeDay(raw);
    if (!day) return fail("day_invalid", "Each day must be a plan with an ISO date and a meals object.");
    if (seen.has(day.date)) continue;
    seen.add(day.date);
    days.push(day);
  }

  const snapshot: ShareSnapshot = {
    title,
    date: b.date,
    days,
    profileUnits: b.profileUnits === "metric" ? "metric" : "us",
  };
  const babyName = text(b.babyName, 40);
  if (babyName) snapshot.babyName = babyName;

  if (Buffer.byteLength(JSON.stringify(snapshot), "utf8") > MAX_SNAPSHOT_BYTES) {
    return fail("too_large", "That table is too big to share.");
  }
  return { ok: true, snapshot };
}
