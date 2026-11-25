/**
 * Server-side KV for the small durable stores (quota, shares, entitlements,
 * counters). On Vercel the function filesystem is ephemeral and read-only,
 * so when a Redis REST endpoint (Vercel Marketplace "Upstash for Redis" or
 * Upstash direct) is configured we use it; locally we keep the JSON files.
 *
 * No SDK: the Upstash REST protocol is a POST of a command array with a
 * bearer token. Env names accepted: KV_REST_API_URL / KV_REST_API_TOKEN
 * (Vercel Marketplace) or UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.
 */

const URL =
  process.env.KV_REST_API_URL ??
  process.env.UPSTASH_REDIS_REST_URL ??
  "";
const TOKEN =
  process.env.KV_REST_API_TOKEN ??
  process.env.UPSTASH_REDIS_REST_TOKEN ??
  "";

export function kvEnabled(): boolean {
  return URL.length > 0 && TOKEN.length > 0;
}

async function command(cmd: string, ...args: (string | number)[]): Promise<unknown> {
  const res = await fetch(URL, {
    method: "POST",
    headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify([cmd, ...args]),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("kv_" + res.status);
  const data = (await res.json()) as { result?: unknown };
  return data.result;
}

export async function kvGetJson<T>(key: string): Promise<T | null> {
  const v = (await command("GET", key)) as string | null;
  if (v == null) return null;
  try {
    return JSON.parse(v) as T;
  } catch {
    return null;
  }
}

export async function kvSetJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
  if (ttlSeconds) await command("SET", key, JSON.stringify(value), "EX", ttlSeconds);
  else await command("SET", key, JSON.stringify(value));
}

/** Append-only list (counters). Keeps the newest `cap` entries. */
export async function kvPush(key: string, value: string, cap = 5000): Promise<void> {
  await command("RPUSH", key, value);
  await command("LTRIM", key, -cap, -1);
}

export async function kvList(key: string): Promise<string[]> {
  return ((await command("LRANGE", key, 0, -1)) as string[]) ?? [];
}
