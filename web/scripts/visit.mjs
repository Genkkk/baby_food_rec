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
// Vercel's observability client loads from a deployment-specific prefix
// (/<16-hex>/script.js) or the classic /_vercel/insights/script.js, and posts
// to .../view and .../event under the same prefix.
const analyticsPath = (u) => {
  const p = u.replace(/^https?:\/\/[^/]+/, "").split("?")[0];
  return /\/(?:_vercel\/insights|[0-9a-f]{16})\/(script\.js|view|event|session)$/.test(p) ? p : null;
};
ctx.on("request", (r) => {
  const p = analyticsPath(r.url());
  if (p) {
    insights.push({ url: p, status: "pending" });
    vercelRequests.push(p);
  }
});
ctx.on("response", (r) => {
  const p = analyticsPath(r.url());
  const hit = p && insights.find((i) => i.url === p && i.status === "pending");
  if (hit) hit.status = String(r.status());
});
ctx.on("weberror", (e) => errors.push(e.error()?.message?.slice(0, 120)));

for (const p of pages) {
  const page = await ctx.newPage();
  await page.goto(base + p, { waitUntil: "networkidle", timeout: 45000 }).catch((e) => errors.push(p + ": " + e.message.slice(0, 80)));
  await page.waitForTimeout(3000); // let the client flush its page view
  await page.close();
}
await browser.close();

console.log("analytics requests:", vercelRequests.join(" ") || "(none)");
const script = insights.find((i) => i.url.endsWith("script.js"));
const views = insights.filter((i) => i.url.endsWith("/view"));
const events = insights.filter((i) => i.url.endsWith("/event"));
console.log("analytics script:", script ? script.status : "never requested (analytics not enabled or content-blocked)");
console.log("page views sent:", views.length, "ok:", views.filter((v) => v.status === "200" || v.status === "204").length);
console.log("custom events sent:", events.length, "ok:", events.filter((v) => v.status === "200" || v.status === "204").length);
if (errors.length) console.log("page errors:", errors.slice(0, 5).join(" | "));
// Success = the analytics client loads on every page. The page-view beacon is
// sent on page hide/visibility change, which a headless close does not always
// surface, so its absence here is not a failure.
process.exit(script && script.status === "200" ? 0 : 1);