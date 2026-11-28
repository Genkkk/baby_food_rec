// Design-review harness: seeds an onboarded baby and screenshots every screen.
// Usage: node scripts/shots.mjs <outDir> [base]
import { chromium } from "playwright";
const out = process.argv[2] ?? ".shots/now";
const base = process.argv[3] ?? "http://localhost:3456";
const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const bd = new Date(today); bd.setMonth(bd.getMonth() - 9);
const state = {
  version: 2, deviceId: "dev-shots", childId: "c1",
  profile: { name: "Mia", birthDate: iso(bd), feedingApproach: "mixed", dietStyle: "none", allergenAvoid: [], dislikedFoodIds: [], likedFoodIds: [], units: "us", textureStep: 2, timeBudget: 20 },
  onboardedAt: iso(today), consentAcceptedAt: iso(today),
};
const routes = (process.env.ROUTES ?? "/,/onboarding,/today,/journal,/allergens,/explore,/me,/pantry,/week,/pricing,/recipes/__FIRST__,/cook/__FIRST__,/foods/honey").split(",");
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });
const ctx = await browser.newContext({ viewport: { width: Number(process.env.VW ?? 390), height: Number(process.env.VH ?? 844) }, deviceScaleFactor: 1 });
await ctx.addInitScript(([s, ob]) => {
  if (location.pathname.startsWith("/onboarding") || (location.pathname === "/" && ob)) return;
  const cur = JSON.parse(localStorage.getItem("tinytable.state.v2") || "null"); if (!cur || !cur.profile) localStorage.setItem("tinytable.state.v2", JSON.stringify(s));
}, [state, true]);
const page = await ctx.newPage();
let first = process.env.RECIPE ?? null;
for (let r of routes) {
  if (r.includes("__FIRST__")) {
    if (!first) { await page.goto(base + "/explore"); await page.waitForTimeout(1500); const h = await page.$$eval("a[href^='/recipes/']", (as) => as.map((a) => a.getAttribute("href"))); first = h[0]?.split("/").pop(); }
    r = r.replace("__FIRST__", first);
  }
  await page.goto(base + r, { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForTimeout(1800); await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(()=>{});
  const name = r === "/" ? "landing" : r.slice(1).replace(/\//g, "_");
  // Small tiles (390x844 @1x, jpeg) so each image stays cheap to review.
  const h = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), 844 * 4);
  for (let y = 0, i = 0; y < h; y += 844, i++) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/${name}-${i}.jpg`, type: "jpeg", quality: 70 });
  }
  console.log("shot", name);
}
await browser.close();
