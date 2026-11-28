// Structural UI audit (no vision needed): for each route, at 390x844, reports
//  - horizontal overflow (elements wider than the viewport)
//  - text contrast failures (WCAG, against the nearest opaque background)
//  - tap targets smaller than 44px (buttons, links, inputs)
//  - overlapping interactive elements
//  - an outline of the page: headings + landmark blocks with y-positions/sizes
// Usage: node scripts/ui-audit.mjs [/today,/journal] [base]   (dev server on :3456)
import { chromium } from "playwright";

const routes = (process.argv[2] ?? "/,/onboarding,/today,/journal,/allergens,/explore,/me,/pantry,/week,/pricing,/recipes/sweet-potato-puree,/cook/sweet-potato-puree,/foods/honey").split(",");
const base = process.argv[3] ?? "http://localhost:3456";
const iso = (d) => d.toISOString().slice(0, 10);
const now = new Date();
const bd = new Date(now); bd.setMonth(bd.getMonth() - 9);
const state = {
  version: 2, deviceId: "dev-audit", childId: "c1",
  profile: { name: "Mia", birthDate: iso(bd), feedingApproach: "mixed", dietStyle: "none", allergenAvoid: [], dislikedFoodIds: [], likedFoodIds: [], units: "us", textureStep: 2, timeBudget: 20 },
  onboardedAt: iso(now), consentAcceptedAt: iso(now),
};

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript((s) => {
  if (location.pathname.startsWith("/onboarding") || location.pathname === "/") return;
  const cur = JSON.parse(localStorage.getItem("tinytable.state.v2") || "null");
  if (!cur || !cur.profile) localStorage.setItem("tinytable.state.v2", JSON.stringify(s));
}, state);
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

for (const r of routes) {
  errors.length = 0;
  await page.goto(base + r, { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForTimeout(1500);
  const rep = await page.evaluate(() => {
    const vw = window.innerWidth;
    const cv = document.createElement("canvas"); cv.width = cv.height = 1; const cx = cv.getContext("2d", { willReadFrequently: true });
    const parse = (c) => { if (!c || c === "transparent") return null; cx.clearRect(0, 0, 1, 1); cx.fillStyle = "rgba(0,0,0,0)"; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data; return { r, g, b, a: a / 255 }; };
    const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const bgOf = (el) => { let stack = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 0.95) break; } if (getComputedStyle(e).backgroundImage.includes("gradient")) return null; } let out = { r: 245, g: 238, b: 227 }; for (const c of stack.reverse()) out = { r: c.r * c.a + out.r * (1 - c.a), g: c.g * c.a + out.g * (1 - c.a), b: c.b * c.a + out.b * (1 - c.a) }; return out; };
    const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity > 0.1; };
    const label = (el) => (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40);
    const overflow = [...document.querySelectorAll("body *")].filter((el) => { const r = el.getBoundingClientRect(); return visible(el) && (r.right > vw + 1 || r.left < -1) && !el.closest("[data-scroll-x], .overflow-x-auto, .snap-x, nextjs-portal") && !(() => { for (let e = el.parentElement; e; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o === "hidden" || o === "clip") return true; } return false; })(); }).slice(0, 6).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 3).join(".")} [${label(el)}] right=${Math.round(el.getBoundingClientRect().right)}`);
    const contrast = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!visible(el) || el.closest("svg, nextjs-portal")) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!own) continue;
      const cs = getComputedStyle(el); const fg = parse(cs.color); const bg = bgOf(el); if (!fg || !bg) continue;
      const f = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
      const L1 = lum(f), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700; const need = size >= 24 || (bold && size >= 18.5) ? 3 : 4.5;
      if (ratio < need) contrast.push(`${ratio.toFixed(2)} (need ${need}) ${size}px "${label(el)}"`);
    }
    const inter = [...document.querySelectorAll("a[href], button, input, select, textarea, [role=button], [role=radio], [role=switch]")].filter((el) => visible(el) && !el.closest("nextjs-portal"));
    const small = inter.filter((el) => { const r = el.getBoundingClientRect(); return (r.height < 43.5 || r.width < 43.5) && !(el.tagName === "A" && getComputedStyle(el).display === "inline"); }).slice(0, 12).map((el) => { const r = el.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)} [${label(el)}]`; });
    const overlaps = [];
    for (let i = 0; i < inter.length; i++) for (let j = i + 1; j < inter.length; j++) { const a = inter[i].getBoundingClientRect(), b = inter[j].getBoundingClientRect(); if (inter[i].contains(inter[j]) || inter[j].contains(inter[i])) continue; const fixedIn = (e) => { for (; e; e = e.parentElement) if (getComputedStyle(e).position === "fixed") return true; return false; }; if (fixedIn(inter[i]) !== fixedIn(inter[j])) continue; const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (ox > 6 && oy > 6) overlaps.push(`[${label(inter[i])}] x [${label(inter[j])}]`); }
    const outline = [...document.querySelectorAll("main h1, main h2, main h3, main section, main > div > *")].filter(visible).slice(0, 40).map((el) => { const r = el.getBoundingClientRect(); return `${el.tagName.toLowerCase()} y=${Math.round(r.top + scrollY)} h=${Math.round(r.height)} ${/^H/.test(el.tagName) ? '"' + label(el) + '" ' + getComputedStyle(el).fontSize : ""}`; });
    const fonts = [...new Set([...document.querySelectorAll("main *")].map((e) => getComputedStyle(e).fontFamily.split(",")[0]))].slice(0, 5);
    return { height: document.documentElement.scrollHeight, overflow, contrast: [...new Set(contrast)].slice(0, 12), small, overlaps: overlaps.slice(0, 8), outline, fonts };
  });
  console.log(`\n=== ${r}  (page height ${rep.height}px; fonts ${rep.fonts.join(" | ")})`);
  if (errors.length) console.log("  JS errors:", errors.slice(0, 3).join(" || "));
  for (const k of ["overflow", "contrast", "small", "overlaps"]) if (rep[k].length) console.log(`  ${k}:\n    - ` + rep[k].join("\n    - "));
  if (process.env.OUTLINE) console.log("  outline:\n    " + rep.outline.join("\n    "));
}
await browser.close();
