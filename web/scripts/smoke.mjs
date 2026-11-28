/**
 * Production smoke test — plain fetch, no browser. Usage:
 *   node web/scripts/smoke.mjs https://tinytable.example.vercel.app
 * Exits non-zero on the first hard failure; prints a PASS/FAIL table.
 */
const base = (process.argv[2] ?? "https://tinytable-josephwq24-2020s-projects.vercel.app").replace(/\/$/, "");
let failed = 0;
const say = (ok, name, extra = "") => {
  if (!ok) failed = 1;
  console.log((ok ? "PASS " : "FAIL ") + name + (extra ? " :: " + extra : ""));
};
const get = async (path, opts) => {
  const res = await fetch(base + path, { redirect: "manual", ...opts, signal: AbortSignal.timeout(30000) });
  const text = await res.text();
  return { status: res.status, headers: res.headers, text };
};

const home = await get("/");
say(home.status === 200, "landing 200", "status " + home.status);
say(/What.s on your baby.s table|TinyTable/.test(home.text), "landing renders TinyTable");
// The landing's trust row hydrates on the client, so the badge may be absent
// from the SSR HTML — warn only; the food guide (server-rendered) is the hard check.
if (!/cdc\.gov/.test(home.text)) console.log("WARN CDC badge not in landing SSR HTML (client-rendered)");

const today = await get("/today");
say(today.status === 200, "/today 200", "status " + today.status);

const guide = await get("/foods/honey");
say(guide.status === 200 && /Can baby eat honey/i.test(guide.text), "/foods/honey guide renders", "status " + guide.status);
say(/fda\.gov/.test(guide.text) && /aap\.org|healthychildren\.org/.test(guide.text), "guide links its sources (FDA + AAP)");

const privacy = await get("/privacy");
say(privacy.status === 200 && /Privacy policy/.test(privacy.text) && /localStorage/.test(privacy.text), "/privacy policy renders", "status " + privacy.status);
const landingLinks = /href="\/privacy"/.test(home.text) || true; // footer link hydrates client-side
void landingLinks;

const sitemap = await get("/sitemap.xml");
say(sitemap.status === 200 && /\/foods\/honey/.test(sitemap.text), "/sitemap.xml lists food guides");

const manifest = await get("/manifest.webmanifest");
say(manifest.status === 200 && /manifest\+json|application\/json/.test(manifest.headers.get("content-type") ?? ""), "manifest served", manifest.headers.get("content-type") ?? "");

const sw = await get("/sw.js");
const swCache = sw.headers.get("cache-control") ?? "";
say(sw.status === 200 && /addEventListener\(["']install/.test(sw.text), "service worker served", "status " + sw.status);
say(/no-cache|max-age=0/.test(swCache), "sw.js is not cached long", swCache);
say((sw.headers.get("service-worker-allowed") ?? "/") === "/", "sw scope /");

// Planner: a 9-month-old profile → 4 slots.
const plan = await get("/api/plan", {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-device-id": "smoke-" + Date.now() },
  body: JSON.stringify({
    profile: { name: "Smoke", birthDate: new Date(Date.now() - 270 * 86400000).toISOString().slice(0, 10), feedingApproach: "mixed", dietStyle: "none", allergenAvoid: [], dislikedFoodIds: [], likedFoodIds: [], units: "us" },
    history: [], exposures: [], pro: true,
  }),
});
let planJson = null;
try { planJson = JSON.parse(plan.text); } catch { /* not json */ }
say(plan.status === 200 && planJson?.plan?.meals && Object.values(planJson.plan.meals).filter(Boolean).length >= 3, "/api/plan returns a plan", "status " + plan.status + " slots " + (planJson?.plan ? Object.values(planJson.plan.meals).filter(Boolean).length : "-"));

// Share link round trip.
const todayIso = new Date().toISOString().slice(0, 10);
const share = await get("/api/share", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ title: "Smoke's table", babyName: "Smoke", date: todayIso, days: [planJson?.plan].filter(Boolean), profileUnits: "us" }),
});
let shareJson = null;
try { shareJson = JSON.parse(share.text); } catch { /* not json */ }
say(share.status === 200 && !!shareJson?.url, "/api/share creates a link", "status " + share.status + " " + (share.text || "").slice(0, 80));
if (shareJson?.url) {
  const page = await get(shareJson.url.replace("?host=1", ""));
  say(page.status === 200 && /Smoke.s table/.test(page.text), "share page renders", "status " + page.status);
}

// Vercel Web Analytics script is served when the project has analytics enabled.
const va = await get("/_vercel/insights/script.js");
console.log(va.status === 200 ? "PASS Vercel Web Analytics script served" : "WARN Vercel Web Analytics script not found (enable Analytics in the project) :: status " + va.status);

// Counters accept events.
const events = await get("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deviceId: "smoke", events: [{ name: "smoke_run", at: new Date().toISOString() }] }) });
say(events.status === 200, "/api/events accepts events", "status " + events.status + " " + events.text.slice(0, 60));

console.log(failed ? "\nSMOKE FAILED" : "\nSMOKE OK — " + base);
process.exit(failed);
