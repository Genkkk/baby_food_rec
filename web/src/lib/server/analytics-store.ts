import fs from "node:fs";
import path from "node:path";
import { dataFile } from "./doc-store";
import { kvEnabled } from "./kv";
import {
  DAY_KEY_TTL_SECONDS,
  K,
  RAW_LOG_CAP,
  analyticsTimeZone,
  computeDashboard,
  type CleanEvent,
  type Dashboard,
  type ReadExec,
  type ReadOp,
  type ReadResult,
  type WriteOp,
  planIngest,
} from "./analytics";

/**
 * Storage for analytics.ts. Two backends speak the same Redis-shaped ops:
 *
 * - Redis (Upstash REST, `/pipeline`): one round trip for the writes of a
 *   POST (two when the device is new) and one for the whole dashboard.
 * - Local JSON (no Redis): `.data/analytics.json` holds the same hashes and
 *   sets, next to the raw `.data/events.jsonl` log. Dev only: Vercel's
 *   filesystem is ephemeral.
 */

const PREFIX = "tt:a:";

export function eventsFile(): string {
  return process.env.TINYTABLE_EVENTS_FILE ?? dataFile("events.jsonl");
}

export function aggregatesFile(): string {
  return process.env.TINYTABLE_ANALYTICS_FILE ?? dataFile("analytics.json");
}

export function analyticsBackend(): "redis" | "file" {
  return kvEnabled() ? "redis" : "file";
}

// ---------------------------------------------------------------- Redis

function kvConfig(): { url: string; token: string } {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "";
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
  return { url: url.replace(/\/+$/, ""), token };
}

export async function redisPipeline(commands: (string | number)[][]): Promise<unknown[]> {
  if (commands.length === 0) return [];
  const { url, token } = kvConfig();
  const res = await fetch(url + "/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("kv_" + res.status);
  const data = (await res.json()) as { result?: unknown; error?: string }[];
  return data.map((d) => (d && "error" in d && d.error ? null : d?.result));
}

function writeCommands(ops: WriteOp[]): (string | number)[][] {
  return ops.map((o) =>
    o.op === "hincrby"
      ? ["HINCRBY", PREFIX + o.key, o.field, o.by]
      : o.op === "sadd"
        ? ["SADD", PREFIX + o.key, ...o.members]
        : ["EXPIRE", PREFIX + o.key, o.seconds],
  );
}

const redisRead: ReadExec = async (ops) => {
  const tmp = PREFIX + "tmp:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + ":";
  const tmpKeys: string[] = [];
  const cmds: (string | number)[][] = ops.map((o, i) => {
    switch (o.op) {
      case "scard":
        return ["SCARD", PREFIX + o.key];
      case "hlen":
        return ["HLEN", PREFIX + o.key];
      case "hgetall":
        return ["HGETALL", PREFIX + o.key];
      case "intercard":
        return ["SINTER", PREFIX + o.keys[0], PREFIX + o.keys[1]];
      case "unioncard": {
        const t = tmp + i;
        tmpKeys.push(t);
        return ["SUNIONSTORE", t, ...o.keys.map((k) => PREFIX + k)];
      }
    }
  });
  if (tmpKeys.length > 0) cmds.push(["DEL", ...tmpKeys]);
  const res = await redisPipeline(cmds);
  return ops.map((o, i): ReadResult => {
    const v = res[i];
    if (o.op === "hgetall") {
      const out: Record<string, number> = {};
      if (Array.isArray(v)) for (let j = 0; j + 1 < v.length; j += 2) out[String(v[j])] = Number(v[j + 1]) || 0;
      else if (v && typeof v === "object") for (const [f, n] of Object.entries(v)) out[f] = Number(n) || 0;
      return out;
    }
    if (o.op === "intercard") return Array.isArray(v) ? v.length : 0;
    return Number(v) || 0;
  });
};

async function redisIngest(plan: ReturnType<typeof planIngest>): Promise<boolean> {
  const cmds = writeCommands(plan.ops);
  if (plan.lines.length > 0) cmds.push(["RPUSH", PREFIX + K.raw, ...plan.lines], ["LTRIM", PREFIX + K.raw, -RAW_LOG_CAP, -1]);
  const firstIdx = plan.device ? cmds.push(["HSETNX", PREFIX + K.first, plan.device, plan.day]) - 1 : -1;
  const res = await redisPipeline(cmds);
  const isNew = firstIdx >= 0 && Number(res[firstIdx]) === 1;
  if (isNew) await redisPipeline(writeCommands(plan.onNewDevice));
  return isNew;
}

// ---------------------------------------------------------------- local JSON

export interface FileAggregates {
  v: 1;
  /** Counter hashes (ev:{day}) and the first-seen hash (values are days). */
  h: Record<string, Record<string, number | string>>;
  s: Record<string, string[]>;
}

export function emptyAggregates(): FileAggregates {
  return { v: 1, h: {}, s: {} };
}

/** Apply write ops to an in-memory aggregates document. Returns whether `first` gained the device. */
export function applyToAggregates(doc: FileAggregates, plan: ReturnType<typeof planIngest>): boolean {
  const run = (ops: WriteOp[]) => {
    for (const o of ops) {
      if (o.op === "hincrby") {
        const h = (doc.h[o.key] ??= {});
        h[o.field] = (Number(h[o.field]) || 0) + o.by;
      } else if (o.op === "sadd") {
        const set = new Set(doc.s[o.key] ?? []);
        for (const m of o.members) set.add(m);
        doc.s[o.key] = [...set];
      }
      // expire: handled by pruneAggregates on the file backend
    }
  };
  run(plan.ops);
  if (!plan.device) return false;
  const first = (doc.h[K.first] ??= {});
  if (first[plan.device] !== undefined) return false;
  first[plan.device] = plan.day;
  run(plan.onNewDevice);
  return true;
}

/** Drop per-day keys older than the Redis TTL so the local file stays bounded like Redis. */
export function pruneAggregates(doc: FileAggregates, today: string): void {
  const cutoff = new Date(Date.parse(today + "T00:00:00Z") - DAY_KEY_TTL_SECONDS * 1000).toISOString().slice(0, 10);
  const old = (key: string) => {
    const m = /(\d{4}-\d{2}-\d{2})$/.exec(key);
    return !!m && m[1] < cutoff;
  };
  for (const k of Object.keys(doc.h)) if (old(k)) delete doc.h[k];
  for (const k of Object.keys(doc.s)) if (old(k)) delete doc.s[k];
}

export function aggregatesReader(doc: FileAggregates): ReadExec {
  const set = (k: string) => doc.s[k] ?? [];
  return async (ops: ReadOp[]) =>
    ops.map((o): ReadResult => {
      switch (o.op) {
        case "scard":
          return set(o.key).length;
        case "hlen":
          return Object.keys(doc.h[o.key] ?? {}).length;
        case "hgetall": {
          const out: Record<string, number> = {};
          for (const [f, v] of Object.entries(doc.h[o.key] ?? {})) out[f] = Number(v) || 0;
          return out;
        }
        case "unioncard": {
          const u = new Set<string>();
          for (const k of o.keys) for (const m of set(k)) u.add(m);
          return u.size;
        }
        case "intercard": {
          const b = new Set(set(o.keys[1]));
          return set(o.keys[0]).filter((m) => b.has(m)).length;
        }
      }
    });
}

function readAggregates(): FileAggregates {
  try {
    const doc = JSON.parse(fs.readFileSync(aggregatesFile(), "utf8")) as FileAggregates;
    if (doc && doc.v === 1 && doc.h && doc.s) return doc;
  } catch {
    /* no file yet, or unreadable */
  }
  return emptyAggregates();
}

function fileIngest(plan: ReturnType<typeof planIngest>): boolean {
  // Synchronous read-modify-write: no await in between, so requests in one
  // Node process cannot interleave.
  const raw = eventsFile();
  fs.mkdirSync(path.dirname(raw), { recursive: true });
  if (plan.lines.length > 0) fs.appendFileSync(raw, plan.lines.join("\n") + "\n");
  const doc = readAggregates();
  const isNew = applyToAggregates(doc, plan);
  pruneAggregates(doc, plan.day);
  const file = aggregatesFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + ".tmp", JSON.stringify(doc));
  fs.renameSync(file + ".tmp", file);
  return isNew;
}

// ---------------------------------------------------------------- public API

export async function ingestEvents(device: string | null, events: CleanEvent[], now = new Date()): Promise<{ stored: number; newDevice: boolean }> {
  if (events.length === 0) return { stored: 0, newDevice: false };
  const plan = planIngest(device, events, now, analyticsTimeZone());
  const newDevice = analyticsBackend() === "redis" ? await redisIngest(plan) : fileIngest(plan);
  return { stored: plan.lines.length, newDevice };
}

export async function loadDashboard(now = new Date(), windowDays = 30): Promise<Dashboard> {
  const exec = analyticsBackend() === "redis" ? redisRead : aggregatesReader(readAggregates());
  return computeDashboard(exec, now, analyticsTimeZone(), windowDays);
}
