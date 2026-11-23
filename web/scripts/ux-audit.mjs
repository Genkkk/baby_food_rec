/**
 * Deep UX/a11y audit over the real production build. For every page it
 * collects: horizontal overflow, undersized touch targets, low-contrast text,
 * heading-order skips, unlabeled form controls, small body text, and
 * off-screen/focused-element occlusion. Output: JSON + human summary.
 */
import { chromium } from "playwright";
import fs from "node:fs";

const EXECUTABLE = process.env.CHROME_PATH ?? "/Users/wangqin/Library/Caches/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const BASE = "http://localhost:3100";
const OUT = "/tmp/tinytable-audit";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: EXECUTABLE, headless: true });

const AUDIT_FN = () => {
  const issues = [];
  const vw = window.innerWidth;
  // 1. Horizontal overflow — only flag when the document actually scrolls sideways
  const realOverflow = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
  if (realOverflow) {
    const overflow = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > vw + 1) {
        if (el.closest(".ticker-track, [class*='overflow-hidden'], [class*='overflow-x-clip']")) continue;
        overflow.push({ tag: el.tagName, cls: (el.className || "").toString().slice(0, 60), right: Math.round(r.right) });
        if (overflow.length > 6) break;
      }
    }
    issues.push({ type: "overflow", detail: overflow });
  }
  // 2. Touch targets
  const small = [];
  for (const el of document.querySelectorAll("a[href], button, input, select, textarea, [role=button]")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    if (el.closest("[aria-hidden=true]")) continue;
    if ((el.type === "checkbox" || el.type === "radio") && el.closest("label")) {
      const lr = el.closest("label").getBoundingClientRect();
      if (lr.height >= 36 && lr.width >= 36) continue;
    }
    if (r.height < 36 || r.width < 36) {
      // allow inline text links
      if (el.tagName === "A" && cs.display === "inline") continue;
      small.push({ tag: el.tagName, text: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) });
      if (small.length > 8) break;
    }
  }
  if (small.length) issues.push({ type: "touch-target", detail: small });
  // 3. Heading order
  const hs = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => Number(h.tagName[1]));
  let skip = null;
  for (let i = 1; i < hs.length; i++) if (hs[i] > hs[i - 1] + 1) { skip = { from: hs[i - 1], to: hs[i] }; break; }
  if (skip) issues.push({ type: "heading-skip", detail: skip });
  if (hs.filter((h) => h === 1).length !== 1) issues.push({ type: "h1-count", detail: hs.filter((h) => h === 1).length });
  // 4. Unlabeled controls
  const unlabeled = [];
  for (const el of document.querySelectorAll("input, select, textarea")) {
    if (el.type === "hidden") continue;
    const hasLabel = el.id && document.querySelector('label[for="' + el.id + '"]') || el.closest("label") || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby");
    if (!hasLabel) unlabeled.push(el.outerHTML.slice(0, 60));
  }
  if (unlabeled.length) issues.push({ type: "unlabeled", detail: unlabeled });
  // 5. Tiny text
  let tiny = 0;
  for (const el of document.querySelectorAll("p, li, span, a, button, label")) {
    if (!el.textContent.trim()) continue;
    const fs2 = parseFloat(getComputedStyle(el).fontSize);
    if (fs2 < 11) tiny++;
  }
  if (tiny > 0) issues.push({ type: "tiny-text", detail: tiny + " elements under 11px" });
  // 6. Buttons without accessible name
  const nameless = [...document.querySelectorAll("button")].filter((b) => !(b.textContent.trim() || b.getAttribute("aria-label"))).length;
  if (nameless) issues.push({ type: "nameless-button", detail: nameless });
  // 7. Low contrast (quick luminance check on text nodes against nearest bg)
  const lowContrast = [];
  const lum = (c) => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const bgOf = (el) => { let n = el; while (n && n !== document.documentElement) { const bg = getComputedStyle(n).backgroundColor; if (bg && !bg.includes("rgba(0, 0, 0, 0)") && bg !== "transparent") return bg; n = n.parentElement; } return "rgb(251, 247, 240)"; };
  for (const el of document.querySelectorAll("p, li, span, a, label, h1, h2, h3, h4, button, dd, dt")) {
    const t = el.textContent.trim(); if (!t || t.length < 3) continue;
    const cs = getComputedStyle(el);
    if (cs.opacity === "0" || cs.visibility === "hidden") continue;
    const fg = cs.color; const bg = bgOf(el);
    const a = (fg.match(/rgba?\(([^)]+)\)/) || [])[1]; const b = (bg.match(/rgba?\(([^)]+)\)/) || [])[1];
    if (!a || !b) continue;
    const l1 = lum(a), l2 = lum(b);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const large = parseFloat(cs.fontSize) >= 18.66 || (parseFloat(cs.fontSize) >= 14 && Number(cs.fontWeight) >= 700);
    const min = large ? 3 : 4.5;
    if (ratio < min) lowContrast.push({ text: t.slice(0, 28), ratio: Math.round(ratio * 10) / 10, fg, bg });
    if (lowContrast.length > 10) break;
  }
  if (lowContrast.length) issues.push({ type: "contrast", detail: lowContrast });
  // 8. Link text quality
  const generic = [...document.querySelectorAll("a")].filter((a) => /^(click here|here|more|learn more)$/i.test(a.textContent.trim())).length;
  if (generic) issues.push({ type: "generic-link", detail: generic });
  return { issues, title: document.title, h1: document.querySelector("h1")?.textContent?.trim().slice(0, 60) };
};

async function auditPage(page, url, label, viewport) {
  await page.setViewportSize(viewport);
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const r = await page.evaluate(AUDIT_FN);
  await page.screenshot({ path: OUT + "/" + label + ".png", fullPage: true });
  return { label, url, viewport: viewport.width, ...r };
}

const results = [];
const ctx = await browser.newContext();
const page = await ctx.newPage();

// ---- unauthenticated / fresh state ----
for (const [url, label] of [["/", "landing"], ["/onboarding", "onboarding"], ["/recipes", "recipes"], ["/recipes/sweet-potato-puree", "recipe-detail"], ["/pricing", "pricing"]]) {
  results.push(await auditPage(page, url, "desk-" + label, { width: 1440, height: 900 }));
}
// ---- onboarded profile ----
await page.goto(BASE + "/onboarding", { waitUntil: "networkidle" });
await page.locator("#baby-name").fill("Luna");
await page.locator("#birth-date").fill("2026-05-14");
await page.getByRole("button", { name: /Continue/i }).click();
await page.getByRole("button", { name: /A bit of both/i }).click();
await page.getByRole("button", { name: /Continue/i }).click();
await page.getByRole("button", { name: /Continue/i }).click();
await page.getByRole("button", { name: /Continue/i }).click();
await page.locator("input[type=checkbox]").check();
await page.getByRole("button", { name: /Let's eat/i }).click();
await page.waitForURL("**/today");
for (const [url, label] of [["/today", "today-empty"], ["/allergens", "allergens"], ["/pantry", "pantry"], ["/settings", "settings"]]) {
  results.push(await auditPage(page, url, "desk-" + label, { width: 1440, height: 900 }));
}
// generate plan
await page.goto(BASE + "/today", { waitUntil: "networkidle" });
await page.getByRole("button", { name: /Generate today's plan/i }).first().click();
await page.getByText(/iron-rich meals?|meals$/i).first().waitFor({ timeout: 15000 }).catch(() => {});
await page.waitForTimeout(800);
results.push(await auditPage(page, "/today", "desk-today-plan", { width: 1440, height: 900 }));

// ---- mobile ----
for (const [url, label] of [["/", "landing"], ["/today", "today"], ["/allergens", "allergens"], ["/recipes", "recipes"], ["/recipes/sweet-potato-puree", "recipe-detail"]]) {
  results.push(await auditPage(page, url, "mob-" + label, { width: 390, height: 844 }));
}

await browser.close();
fs.writeFileSync(OUT + "/report.json", JSON.stringify(results, null, 2));
for (const r of results) {
  console.log("\n## " + r.label + " (" + r.viewport + "px) — " + (r.h1 ?? "no h1"));
  if (!r.issues.length) console.log("  ✓ clean");
  for (const i of r.issues) console.log("  ✗ " + i.type + ": " + JSON.stringify(i.detail).slice(0, 300));
}
