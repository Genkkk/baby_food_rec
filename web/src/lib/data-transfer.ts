/**
 * One-tap export and import of everything TinyTable keeps in this browser.
 *
 * TinyTable has no account: every profile, plan, journal entry and allergen
 * record lives in this browser's localStorage, which the browser can clear
 * (clearing browsing data, private windows, Safari evicting storage of sites
 * not visited for a while, a new phone). Export writes one readable JSON file
 * with every `tinytable.*` key; import puts them back on any device.
 *
 * Pure helpers plus two thin localStorage adapters. No React.
 */

export const EXPORT_FORMAT = "tinytable-export";
export const EXPORT_VERSION = 1;

/** When the parent last exported (ISO date); drives the gentle reminder. */
export const LAST_EXPORT_KEY = "tinytable.backup.lastExport";
/** When the reminder was last dismissed (ISO date). */
export const REMINDER_DISMISSED_KEY = "tinytable.backup.reminderDismissed";

const PREFIX = "tinytable.";

/** Keys that describe this browser, not the family's data: never exported, never overwritten. */
function isDeviceKey(key: string): boolean {
  return (
    key === "tinytable.device" ||
    key === "tinytable.lastSeen" ||
    key.startsWith("tinytable.analytics.") ||
    key.startsWith("tinytable.install.") ||
    key.startsWith("tinytable.backup.") ||
    key.startsWith("tinytable.state.corrupt")
  );
}

export interface ExportFile {
  format: typeof EXPORT_FORMAT;
  version: number;
  app: "TinyTable";
  exportedAt: string;
  /** Raw localStorage values, keyed by their `tinytable.*` key. */
  data: Record<string, string>;
}

export interface ExportSummary {
  babies: string[];
  mealsLogged: number;
  allergensTracked: number;
  exportedAt: string | null;
}

/** Minimal Storage surface, so tests can pass a Map-backed fake. */
export interface KeyValueStore {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function familyKeys(store: KeyValueStore): string[] {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k && k.startsWith(PREFIX) && !isDeviceKey(k)) keys.push(k);
  }
  return keys.sort();
}

/** Everything worth keeping, as one export document. */
export function buildExport(store: KeyValueStore, now: Date = new Date()): ExportFile {
  const data: Record<string, string> = {};
  for (const k of familyKeys(store)) {
    const v = store.getItem(k);
    if (v != null) data[k] = v;
  }
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, app: "TinyTable", exportedAt: now.toISOString(), data };
}

/** True when the store holds anything a parent would miss. */
export function hasFamilyData(store: KeyValueStore): boolean {
  return familyKeys(store).length > 0;
}

function safeJson(raw: string | undefined): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

interface StateLike {
  childId?: string;
  profile?: { name?: string } | null;
  logs?: unknown[];
  exposures?: unknown[];
}

/** Who and how much is inside an export (for the confirm sheet). */
export function summarize(file: ExportFile): ExportSummary {
  const states = new Map<string, StateLike>();
  const children = safeJson(file.data["tinytable.children"]) as { docs?: Record<string, StateLike> } | null;
  for (const [id, doc] of Object.entries(children?.docs ?? {})) if (doc && typeof doc === "object") states.set(id, doc);
  const active = safeJson(file.data["tinytable.state.v2"] ?? file.data["tinytable.state.v1"]) as StateLike | null;
  if (active && typeof active === "object") states.set(active.childId ?? "active", active);

  const babies: string[] = [];
  let mealsLogged = 0;
  let allergensTracked = 0;
  for (const s of states.values()) {
    if (s.profile) babies.push(s.profile.name?.trim() || "Baby");
    mealsLogged += Array.isArray(s.logs) ? s.logs.length : 0;
    allergensTracked += Array.isArray(s.exposures) ? s.exposures.length : 0;
  }
  return { babies, mealsLogged, allergensTracked, exportedAt: file.exportedAt || null };
}

export type ParsedImport =
  | { kind: "export"; file: ExportFile; summary: ExportSummary }
  | { kind: "encrypted" }
  | { kind: "invalid"; reason: string };

/**
 * Read a file the parent picked. Accepts this format, a bare saved state
 * (older manual copies), and recognises the old passphrase-locked backups.
 */
export function parseImport(text: string): ParsedImport {
  const raw = safeJson(text.trim());
  if (!raw || typeof raw !== "object") return { kind: "invalid", reason: "This file isn't a TinyTable export." };
  const o = raw as Record<string, unknown>;

  if (o.format === EXPORT_FORMAT) {
    if (typeof o.version !== "number" || o.version > EXPORT_VERSION) {
      return { kind: "invalid", reason: "This export comes from a newer TinyTable. Update the app, then try again." };
    }
    if (!o.data || typeof o.data !== "object") return { kind: "invalid", reason: "This export is empty or damaged." };
    const data: Record<string, string> = {};
    for (const [k, v] of Object.entries(o.data as Record<string, unknown>)) {
      if (k.startsWith(PREFIX) && !isDeviceKey(k) && typeof v === "string") data[k] = v;
    }
    if (Object.keys(data).length === 0) return { kind: "invalid", reason: "This export has no baby data in it." };
    const file: ExportFile = {
      format: EXPORT_FORMAT,
      version: o.version,
      app: "TinyTable",
      exportedAt: typeof o.exportedAt === "string" ? o.exportedAt : "",
      data,
    };
    return { kind: "export", file, summary: summarize(file) };
  }

  // Old passphrase-locked backup envelope (lib/backup.ts).
  if (o.v === 1 && typeof o.salt === "string" && typeof o.iv === "string" && typeof o.data === "string") {
    return { kind: "encrypted" };
  }

  // A bare saved state document.
  if (o.version === 2 && "profile" in o) {
    const file: ExportFile = { format: EXPORT_FORMAT, version: EXPORT_VERSION, app: "TinyTable", exportedAt: "", data: { "tinytable.state.v2": JSON.stringify(o) } };
    return { kind: "export", file, summary: summarize(file) };
  }

  return { kind: "invalid", reason: "This file isn't a TinyTable export." };
}

/**
 * Replace this browser's family data with the export's. Device keys (the
 * analytics id, install prompts) stay untouched. The caller reloads the page
 * so every screen rehydrates from the restored data.
 */
export function applyImport(store: KeyValueStore, file: ExportFile): void {
  for (const k of familyKeys(store)) store.removeItem(k);
  for (const [k, v] of Object.entries(file.data)) store.setItem(k, v);
}

/** "tinytable-mia-2026-11-30.json" */
export function exportFilename(file: ExportFile, today: string): string {
  const names = summarize(file).babies;
  const slug = (names.length === 1 ? names[0] : names.length > 1 ? "family" : "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return "tinytable-" + (slug ? slug + "-" : "") + today + ".json";
}

/** Should the gentle "back up" reminder show? */
export function shouldRemindExport(opts: {
  mealsLogged: number;
  lastExport: string | null;
  dismissedOn: string | null;
  today: string;
}): boolean {
  const days = (from: string) => Math.floor((Date.parse(opts.today) - Date.parse(from)) / 86400000);
  if (opts.mealsLogged < 3) return false;
  if (opts.dismissedOn && days(opts.dismissedOn) < 7) return false;
  if (opts.lastExport && days(opts.lastExport) < 30) return false;
  return true;
}
