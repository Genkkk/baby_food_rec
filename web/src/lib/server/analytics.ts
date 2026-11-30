import { timingSafeEqual } from "node:crypto";

/**
 * First-party usage analytics (contract: docs/product/10-free-rules-only.md §3).
 *
 * This module is pure: the event vocabulary, input validation, the key
 * layout, the write plan for one POST and the dashboard maths. Storage lives
 * in analytics-store.ts and speaks the same small set of Redis-shaped
 * operations to either Upstash (production) or a JSON file (local dev).
 *
 * Aggregates (key prefix `tt:a:` in Redis):
 *   ev:{day}            hash   event name -> count (plus "app_open:standalone")
 *   dau:{day}           set    devices active that day
 *   new:{day}           set    devices first seen that day (install cohort)
 *   first               hash   device -> first-seen day (HSETNX)
 *   f:{event}:{day}     set    devices that fired a feature event that day
 *   raw                 list   newest raw events (capped), for debugging
 *
 * Nothing about the baby is stored: no name, birthday, foods or free text.
 */

// ---------------------------------------------------------------- vocabulary

/** The canonical events (§3 of the contract), plus the two the paid-signal block needs. */
export const CANONICAL_EVENTS = [
  "app_open",
  "onboarding_started",
  "onboarding_completed",
  "plan_generated",
  "meal_swapped",
  "meal_logged",
  "recipe_viewed",
  "cook_started",
  "cook_finished",
  "food_lookup",
  "allergen_introduced",
  "reaction_marked",
  "week_planned",
  "shopping_copied",
  "pantry_planned",
  "favourite_added",
  "print",
  "share_created",
  "share_viewed",
  "pediatrician_summary_opened",
  "backup_saved",
  "install_accepted",
  "batch_started",
  "allergen_order_set",
] as const;

/** Older names still fired by some screens. Counted under the canonical name. */
export const EVENT_ALIASES: Record<string, string> = {
  lookup: "food_lookup",
  week_shopping_copied: "shopping_copied",
  share_printed: "print",
};

/** Other names the app fires today. Recorded as-is; anything else becomes "other". */
const EXTRA_EVENTS = [
  "week_replanned",
  "week_swap",
  "week_staple_added",
  "week_pantry_add_all",
  "batch_froze",
  "visit_prep_share",
  "visit_prep_dismiss",
  "install_prompt_shown",
  "install_dismissed",
  "reminder_notification_opened",
  "reminder_blocked",
  "backup_restored",
  "backup_restore_failed",
  "backup_reminder_shown",
  "backup_reminder_dismissed",
  "child_added",
  "child_removed",
  "child_switched",
  "daycare_set",
  "time_budget_set",
  "texture_step_set",
  "mode_set",
  "learned_undo",
  "learned_removed",
  "welcome_back_shown",
  "graduation_share",
  "graduation_done",
  "exit_survey",
  "badge_tap",
  "today_focus",
];

const KNOWN = new Set<string>([...CANONICAL_EVENTS, ...EXTRA_EVENTS, "other"]);

export const EVENT_LABELS: Record<string, string> = {
  app_open: "App opens",
  onboarding_started: "Onboarding started",
  onboarding_completed: "Onboarding completed",
  plan_generated: "Day plan created",
  meal_swapped: "Meal swapped",
  meal_logged: "Meal logged",
  recipe_viewed: "Recipe viewed",
  cook_started: "Cook mode started",
  cook_finished: "Cook mode finished",
  food_lookup: "Food lookup",
  allergen_introduced: "Allergen introduced",
  reaction_marked: "Reaction marked",
  week_planned: "Week planned",
  shopping_copied: "Shopping list copied",
  pantry_planned: "Pantry plan",
  favourite_added: "Favourite added",
  print: "Printed",
  share_created: "Share link created",
  share_viewed: "Share link viewed",
  pediatrician_summary_opened: "Pediatrician summary",
  backup_saved: "Data exported",
  install_accepted: "App installed",
  batch_started: "Batch cook started",
  allergen_order_set: "Allergen schedule set",
};

/** Feature adoption rows: canonical events that are a deliberate use of something. */
export const ADOPTION_EVENTS = CANONICAL_EVENTS.filter(
  (e) => e !== "app_open" && e !== "onboarding_started" && e !== "onboarding_completed" && e !== "install_accepted",
);

/** Features that used to be Pro. A device counts once if it fired any listed event. */
export const PAID_SIGNALS: { id: string; label: string; events: string[] }[] = [
  { id: "week", label: "Week planning", events: ["week_planned", "week_replanned"] },
  { id: "batch", label: "Batch cook", events: ["batch_started", "batch_froze"] },
  { id: "pantry", label: "Pantry plan", events: ["pantry_planned", "week_pantry_add_all"] },
  { id: "favourites", label: "Favourites", events: ["favourite_added"] },
  { id: "print", label: "Print", events: ["print"] },
  { id: "allergen_scheduler", label: "Allergen scheduler", events: ["allergen_order_set"] },
  { id: "pediatrician", label: "Pediatrician summary", events: ["pediatrician_summary_opened", "visit_prep_share"] },
];

/** Pseudo-feature set: devices that opened the installed (standalone) app. */
export const STANDALONE_FEATURE = "app_open_standalone";

// ---------------------------------------------------------------- validation

export type Props = Record<string, string | number | boolean>;

export interface CleanEvent {
  name: string;
  props: Props;
  at: string;
}

export const MAX_EVENTS_PER_POST = 50;
export const MAX_BODY_BYTES = 32_000;
const MAX_PROPS = 8;
const MAX_STRING = 40;
/** Prop keys that could carry personal or baby data are dropped outright. */
const DENY_KEY = /(name|baby|child|birth|dob|note|text|query|search|email|phone|food|recipe|title|message|token|id)$/i;
const SAFE_STRING = /^[A-Za-z0-9 _\-./:[\]]*$/;

export function canonicalName(raw: unknown): string | null {
  if (typeof raw !== "string" || !/^[a-z][a-z0-9_]{0,47}$/.test(raw)) return null;
  const name = EVENT_ALIASES[raw] ?? raw;
  return KNOWN.has(name) ? name : "other";
}

/** Device ids are random UUID-ish strings. Anything else is anonymous (counted, but not as a device). */
export function cleanDeviceId(raw: unknown): string | null {
  return typeof raw === "string" && /^[A-Za-z0-9-]{8,64}$/.test(raw) ? raw : null;
}

/** "/s/AbC123?x" -> "/s/[token]"; keeps at most two path segments. */
export function normalizeRoute(raw: string): string {
  const pathOnly = raw.split(/[?#]/)[0] || "/";
  const segs = pathOnly.split("/").filter(Boolean).slice(0, 2);
  if (segs[0] === "s" && segs.length > 1) segs[1] = "[token]";
  return ("/" + segs.join("/")).slice(0, MAX_STRING);
}

export function cleanProps(p: unknown): Props {
  if (!p || typeof p !== "object" || Array.isArray(p)) return {};
  const out: Props = {};
  let n = 0;
  for (const [k, v] of Object.entries(p as Record<string, unknown>)) {
    if (n >= MAX_PROPS) break;
    if (!/^[a-z][a-z0-9_]{0,23}$/.test(k) || DENY_KEY.test(k)) continue;
    if (typeof v === "boolean") out[k] = v;
    else if (typeof v === "number" && Number.isFinite(v)) out[k] = Math.round(v * 100) / 100;
    else if (typeof v === "string") {
      const s = k === "route" ? normalizeRoute(v) : v.trim();
      if (s.length > MAX_STRING || !SAFE_STRING.test(s)) continue;
      out[k] = s;
    } else continue;
    n++;
  }
  return out;
}

export function cleanEvents(raw: unknown, now: Date): CleanEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: CleanEvent[] = [];
  for (const e of raw.slice(0, MAX_EVENTS_PER_POST)) {
    if (!e || typeof e !== "object") continue;
    const r = e as { name?: unknown; props?: unknown; at?: unknown };
    const name = canonicalName(r.name);
    if (!name) continue;
    const at = typeof r.at === "string" && !Number.isNaN(Date.parse(r.at)) ? new Date(r.at).toISOString() : now.toISOString();
    out.push({ name, props: cleanProps(r.props), at });
  }
  return out;
}

// ---------------------------------------------------------------- days

export function analyticsTimeZone(env: Record<string, string | undefined> = process.env): string {
  const tz = env.TINYTABLE_ANALYTICS_TZ || "UTC";
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

/** Calendar day ("YYYY-MM-DD") of an instant in the given time zone. */
export function dayOf(date: Date, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function addDays(day: string, n: number): string {
  const t = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

/** The `count` days ending at `last`, oldest first. */
export function dayRange(last: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(last, i - count + 1));
}

// ---------------------------------------------------------------- keys + ops

export const K = {
  ev: (day: string) => "ev:" + day,
  dau: (day: string) => "dau:" + day,
  new: (day: string) => "new:" + day,
  first: "first",
  feat: (event: string, day: string) => "f:" + event + ":" + day,
  raw: "raw",
};

/** Per-day keys live ~13 months. */
export const DAY_KEY_TTL_SECONDS = 400 * 86_400;
export const RAW_LOG_CAP = 10_000;

export type WriteOp =
  | { op: "hincrby"; key: string; field: string; by: number }
  | { op: "sadd"; key: string; members: string[] }
  | { op: "expire"; key: string; seconds: number };

export interface IngestPlan {
  day: string;
  device: string | null;
  /** Raw JSONL lines (one per event). */
  lines: string[];
  ops: WriteOp[];
  /** Ops to run only if HSETNX first[device] = day created the field (a new device). */
  onNewDevice: WriteOp[];
}

/** Everything one POST writes. Days are bucketed by server receipt time (client clocks lie). */
export function planIngest(device: string | null, events: CleanEvent[], now: Date, timeZone = "UTC"): IngestPlan {
  const day = dayOf(now, timeZone);
  const lines = events.map((e) => JSON.stringify({ d: device ?? "anonymous", n: e.name, p: e.props, t: e.at, r: now.toISOString() }));
  const counts = new Map<string, number>();
  const bump = (f: string) => counts.set(f, (counts.get(f) ?? 0) + 1);
  const features = new Set<string>();
  for (const e of events) {
    bump(e.name);
    if (e.name === "app_open" && e.props.standalone === true) {
      bump("app_open:standalone");
      features.add(STANDALONE_FEATURE);
    } else if (e.name !== "app_open" && e.name !== "other") features.add(e.name);
  }
  const ops: WriteOp[] = [];
  const touched: string[] = [];
  if (counts.size > 0) {
    for (const [field, by] of counts) ops.push({ op: "hincrby", key: K.ev(day), field, by });
    touched.push(K.ev(day));
  }
  const onNewDevice: WriteOp[] = [];
  if (device && events.length > 0) {
    ops.push({ op: "sadd", key: K.dau(day), members: [device] });
    touched.push(K.dau(day));
    for (const f of features) {
      ops.push({ op: "sadd", key: K.feat(f, day), members: [device] });
      touched.push(K.feat(f, day));
    }
    onNewDevice.push({ op: "sadd", key: K.new(day), members: [device] }, { op: "expire", key: K.new(day), seconds: DAY_KEY_TTL_SECONDS });
  }
  for (const key of touched) ops.push({ op: "expire", key, seconds: DAY_KEY_TTL_SECONDS });
  return { day, device, lines, ops, onNewDevice };
}

export type ReadOp =
  | { op: "scard"; key: string }
  | { op: "hlen"; key: string }
  | { op: "hgetall"; key: string }
  | { op: "unioncard"; keys: string[] }
  | { op: "intercard"; keys: [string, string] };

export type ReadResult = number | Record<string, number>;

/** Runs a batch of read ops in order (Redis: one pipeline; file: in memory). */
export type ReadExec = (ops: ReadOp[]) => Promise<ReadResult[]>;

// ---------------------------------------------------------------- dashboard

export interface DayRow {
  day: string;
  active: number;
  new: number;
  events: number;
  counts: Record<string, number>;
}

export interface Rate {
  retained: number;
  eligible: number;
  /** 0..1, or null when no cohort member is old enough yet. */
  rate: number | null;
}

export interface CohortRow {
  start: string;
  end: string;
  size: number;
  d1: Rate;
  d7: Rate;
  d30: Rate;
}

export interface AdoptionRow {
  id: string;
  label: string;
  events: string[];
  devices: number;
  /** Share of 30-day active devices, 0..1. */
  share: number;
}

export interface Dashboard {
  generatedAt: string;
  today: string;
  timeZone: string;
  windowDays: number;
  totalDevices: number;
  dau: number;
  wau: number;
  mau: number;
  /** Average daily active devices (from the first active day in the window) divided by MAU. */
  stickiness: number;
  days: DayRow[];
  eventTotals: Record<string, number>;
  cohorts: CohortRow[];
  cohortTotal: { d1: Rate; d7: Rate; d30: Rate };
  onboarding: { started: number; completed: number; rate: number | null };
  adoption: AdoptionRow[];
  paidSignals: AdoptionRow[];
  pwa: { installs: number; installDevices: number; standaloneDevices: number; standaloneOpens: number };
}

const RETENTION_OFFSETS = [1, 7, 30] as const;
export const COHORT_WEEKS = 8;

function rate(retained: number, eligible: number): Rate {
  return { retained, eligible, rate: eligible > 0 ? retained / eligible : null };
}

/**
 * Builds the owner dashboard with one batched read. Window = 30 days ending
 * `today` (inclusive). Retention cohorts are install weeks (7 days each,
 * newest first); a member counts toward D-n once day first+n has arrived,
 * and is retained if it was active on exactly that day.
 */
export async function computeDashboard(exec: ReadExec, now: Date, timeZone = "UTC", windowDays = 30): Promise<Dashboard> {
  const today = dayOf(now, timeZone);
  const window = dayRange(today, windowDays);
  const week = dayRange(today, 7);
  const cohortDays = dayRange(today, COHORT_WEEKS * 7);

  const ops: ReadOp[] = [];
  const at = (op: ReadOp) => ops.push(op) - 1;

  const iTotal = at({ op: "hlen", key: K.first });
  const iDays = window.map((d) => ({ active: at({ op: "scard", key: K.dau(d) }), new: at({ op: "scard", key: K.new(d) }), ev: at({ op: "hgetall", key: K.ev(d) }) }));
  const iWau = at({ op: "unioncard", keys: week.map(K.dau) });
  const iMau = at({ op: "unioncard", keys: window.map(K.dau) });
  const featKeys = (events: string[]) => events.flatMap((e) => window.map((d) => K.feat(e, d)));
  const iAdopt = ADOPTION_EVENTS.map((e) => at({ op: "unioncard", keys: featKeys([e]) }));
  const iPaid = PAID_SIGNALS.map((s) => at({ op: "unioncard", keys: featKeys(s.events) }));
  const iStarted = at({ op: "unioncard", keys: featKeys(["onboarding_started"]) });
  const iCompleted = at({ op: "unioncard", keys: featKeys(["onboarding_completed"]) });
  const iInstallDevices = at({ op: "unioncard", keys: featKeys(["install_accepted"]) });
  const iStandalone = at({ op: "unioncard", keys: featKeys([STANDALONE_FEATURE]) });
  const iCohort = cohortDays.map((c) => ({
    day: c,
    size: at({ op: "scard", key: K.new(c) }),
    back: RETENTION_OFFSETS.map((n) => (addDays(c, n) <= today ? at({ op: "intercard", keys: [K.new(c), K.dau(addDays(c, n))] }) : -1)),
  }));

  const r = await exec(ops);
  const num = (i: number) => (typeof r[i] === "number" ? (r[i] as number) : 0);
  const hash = (i: number) => (r[i] && typeof r[i] === "object" ? (r[i] as Record<string, number>) : {});

  const days: DayRow[] = window.map((day, k) => {
    const counts = hash(iDays[k].ev);
    const events = Object.entries(counts).reduce((s, [f, v]) => (f.includes(":") ? s : s + v), 0);
    return { day, active: num(iDays[k].active), new: num(iDays[k].new), events, counts };
  });
  const eventTotals: Record<string, number> = {};
  for (const d of days) for (const [f, v] of Object.entries(d.counts)) eventTotals[f] = (eventTotals[f] ?? 0) + v;

  const mau = num(iMau);
  // Average over the days since data starts in the window, so a new install
  // of the dashboard is not diluted by empty days before launch.
  const firstActive = days.findIndex((d) => d.active > 0);
  const liveDays = firstActive < 0 ? 1 : days.length - firstActive;
  const avgDau = days.reduce((s, d) => s + d.active, 0) / liveDays;
  const share = (n: number) => (mau > 0 ? Math.min(1, n / mau) : 0);

  const cohorts: CohortRow[] = [];
  const total = RETENTION_OFFSETS.map(() => ({ retained: 0, eligible: 0 }));
  for (let w = 0; w < COHORT_WEEKS; w++) {
    // newest week first
    const slice = iCohort.slice(iCohort.length - (w + 1) * 7, iCohort.length - w * 7);
    const acc = RETENTION_OFFSETS.map(() => ({ retained: 0, eligible: 0 }));
    let size = 0;
    for (const c of slice) {
      const n = num(c.size);
      size += n;
      c.back.forEach((idx, j) => {
        if (idx < 0) return;
        acc[j].eligible += n;
        acc[j].retained += num(idx);
      });
    }
    acc.forEach((a, j) => {
      total[j].retained += a.retained;
      total[j].eligible += a.eligible;
    });
    cohorts.push({ start: slice[0].day, end: slice[slice.length - 1].day, size, d1: rate(acc[0].retained, acc[0].eligible), d7: rate(acc[1].retained, acc[1].eligible), d30: rate(acc[2].retained, acc[2].eligible) });
  }

  const started = num(iStarted);
  const completed = num(iCompleted);
  const adoptionRow = (id: string, label: string, events: string[], devices: number): AdoptionRow => ({ id, label, events, devices, share: share(devices) });

  return {
    generatedAt: now.toISOString(),
    today,
    timeZone,
    windowDays,
    totalDevices: num(iTotal),
    dau: days[days.length - 1].active,
    wau: num(iWau),
    mau,
    stickiness: mau > 0 ? Math.min(1, avgDau / mau) : 0,
    days,
    eventTotals,
    cohorts,
    cohortTotal: { d1: rate(total[0].retained, total[0].eligible), d7: rate(total[1].retained, total[1].eligible), d30: rate(total[2].retained, total[2].eligible) },
    onboarding: { started, completed, rate: started > 0 ? Math.min(1, completed / started) : null },
    adoption: ADOPTION_EVENTS.map((e, k) => adoptionRow(e, EVENT_LABELS[e] ?? e, [e], num(iAdopt[k]))).sort((a, b) => b.devices - a.devices),
    paidSignals: PAID_SIGNALS.map((s, k) => adoptionRow(s.id, s.label, s.events, num(iPaid[k]))),
    pwa: {
      installs: eventTotals.install_accepted ?? 0,
      installDevices: num(iInstallDevices),
      standaloneDevices: num(iStandalone),
      standaloneOpens: eventTotals["app_open:standalone"] ?? 0,
    },
  };
}

// ---------------------------------------------------------------- auth

/**
 * Owner key check for /admin and GET /api/events. With TINYTABLE_ADMIN_KEY set
 * the key must match it (constant time). Without it, only outside production,
 * the key "dev" is accepted so local dashboards work out of the box.
 */
export function adminKeyOk(key: string | null | undefined, env: Record<string, string | undefined> = process.env): boolean {
  if (typeof key !== "string" || key.length === 0) return false;
  const admin = env.TINYTABLE_ADMIN_KEY;
  if (admin) {
    const a = Buffer.from(key);
    const b = Buffer.from(admin);
    return a.length === b.length && timingSafeEqual(a, b);
  }
  return env.NODE_ENV !== "production" && key === "dev";
}
