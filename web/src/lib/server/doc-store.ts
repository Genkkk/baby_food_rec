import fs from "node:fs";
import path from "node:path";
import { kvGetJson, kvSetJson, kvEnabled } from "./kv";

/**
 * A tiny JSON document store with two backends: a file on disk (local dev,
 * tests) or Redis when configured (Vercel). Each document is small (a few KB
 * at most); writes are whole-document. Nothing here is a database — it is
 * the minimum that survives a serverless restart.
 */

export async function readDoc<T>(key: string, file: string, fallback: T): Promise<T> {
  if (kvEnabled()) {
    const v = await kvGetJson<T>(key);
    return v ?? fallback;
  }
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

export async function writeDoc(key: string, file: string, value: unknown): Promise<boolean> {
  if (kvEnabled()) {
    try {
      await kvSetJson(key, value);
      return true;
    } catch {
      return false;
    }
  }
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(value));
    fs.renameSync(tmp, file);
    return true;
  } catch {
    return false;
  }
}

export function dataFile(name: string): string {
  return path.join(process.cwd(), ".data", name);
}
