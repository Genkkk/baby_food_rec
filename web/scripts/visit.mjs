/**
 * Visit the production site in a real (headless) browser so Vercel Web
 * Analytics records page views and our custom events — a plain fetch never
 * runs the insights script. Usage: node scripts/visit.mjs <url>
 * Prints every /_vercel/insights/* request with its status.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const base = (process.argv[2] ?? "https://tinytable-josephwq24-2020s-projects.vercel.app").replace(/\/$/, "");
const pages = ["/", "/privacy", "/explore", "/foods/honey", "/today", "/journal"];

// On a dev machine the cached headless shell may be older than the installed
// playwright expects; fall back to the newest cached one. CI uses the default.
function localExecutable() {
  const dir = path.join(os.homedir(), "Library", "Caches", "ms-playwright");
  if (!fs.existsSync(dir)) return undefined;
  const shells = fs
    .readdirSync(dir)
    .filter((d) => d.startsWith("chromium_headless_shell-"))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]))
    .map((d) => path.join(dir, d, "chrome-headless-shell-mac-arm64", "chrome-headless-shell"))
    .filter((p) => fs.existsSync(p));
  return shells[0];
}

async function launch() {
  try {
    return await chromium.launch();
  } catch {
    const exe = localExecutable();
    if (!exe) throw new Error("No chromium available — run: npx playwright install chromium");
    return chromium.launch({ executablePath: exe });
  }
}

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-US" });
const insights = [];
const errors = [];
// Capture every /_vercel/* request (the client config may point the script at
// a path other than /_vercel/insights/ on newer projects).
const vercelRequests = [];
const scriptHosts = new Set();
ctx.on("request", (r) => {
  if (r.resourceType() === "script") scriptHosts.add(new URL(r.url()).host);
  if (r.url().includes("/_vercel/") || /vercel/i.test(new URL(r.url()).host)) {
    const url = r.url().replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    insights.push({ url, status: "pending" });
    vercelRequests.push(r.url());
  }
});
ctx.on("response", (r) => {
  const p = r.url().replace(/^https?:\/\/[^/]+/, "").split("?")[0];
  if (insights.some((i) => i.url === p && i.status === "pending")) {
    const hit = insights.find((i) => i.url === p && i.status === "pending");
    if (hit) hit.status = String(r.status());
  }
});
ctx.on("weberror", (e) => errors.push(e.error()?.message?.slice(0, 120)));

for (const p of pages) {
  const page = await ctx.newPage();
  await page.goto(base + p, { waitUntil: "networkidle", timeout: 45000 }).catch((e) => errors.push(p + ": " + e.message.slice(0, 80)));
  await page.waitForTimeout(1200);
  await page.close();
}
await browser.close();

console.log("script hosts:", [...scriptHosts].join(" ") || "(none)");
console.log("vercel requests:", vercelRequests.map((u) => u.replace(/^https?:\/\/[^/]+/, "")).join(" ") || "(none)");
const script = insights.find((i) => i.url.endsWith("script.js"));
const views = insights.filter((i) => i.url.endsWith("/view") || i.url === "view");
const events = insights.filter((i) => i.url.endsWith("/event") || i.url === "event");
console.log("analytics script:", script ? script.status : "never requested (analytics not enabled or content-blocked)");
console.log("page views sent:", views.length, "ok:", views.filter((v) => v.status === "200" || v.status === "204").length);
console.log("custom events sent:", events.length, "ok:", events.filter((v) => v.status === "200" || v.status === "204").length);
if (errors.length) console.log("page errors:", errors.slice(0, 5).join(" | "));
process.exit(script && script.status !== "pending" && script.status !== "404" ? 0 : 1);