/**
 * Visit the production site in a real (headless) browser so Vercel Web
 * Analytics records page views and our custom events — a plain fetch never
 * runs the insights script. Usage: node scripts/visit.mjs <url>
 * Prints every /_vercel/insights/* request with its status.
 */
import { chromium } from "playwright";

const base = (process.argv[2] ?? "https://tinytable-josephwq24-2020s-projects.vercel.app").replace(/\/$/, "");
const pages = ["/", "/privacy", "/explore", "/foods/honey", "/today", "/journal"];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-US" });
const insights = [];
const errors = [];
ctx.on("request", (r) => {
  if (r.url().includes("/_vercel/insights/")) insights.push({ url: r.url().split("/_vercel/insights/")[1].split("?")[0], status: "pending" });
});
ctx.on("response", (r) => {
  if (r.url().includes("/_vercel/insights/")) {
    const hit = insights.find((i) => r.url().includes("/_vercel/insights/" + i.url) && i.status === "pending");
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

const script = insights.find((i) => i.url === "script.js");
const views = insights.filter((i) => i.url === "view");
const events = insights.filter((i) => i.url === "event");
console.log("insights script:", script ? script.status : "never requested (analytics not enabled or content-blocked)");
console.log("page views sent:", views.length, "ok:", views.filter((v) => v.status === "200" || v.status === "204").length);
console.log("custom events sent:", events.length, "ok:", events.filter((v) => v.status === "200" || v.status === "204").length);
if (errors.length) console.log("page errors:", errors.slice(0, 5).join(" | "));
process.exit(script && script.status !== "pending" && script.status !== "404" ? 0 : 1);
