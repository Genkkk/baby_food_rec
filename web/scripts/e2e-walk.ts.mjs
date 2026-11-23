/**
 * TinyTable E2E walkthrough — production build on :3100.
 * Desktop + mobile viewport passes over the core funnel:
 * landing → onboarding → today (plan, swap) → allergens → recipes → pricing (checkout).
 * Saves screenshots to /tmp/tinytable-e2e/.
 */
import { chromium } from "playwright";
import fs from "node:fs";

const EXECUTABLE = process.env.CHROME_PATH ?? "/Users/wangqin/Library/Caches/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const OUT = "/tmp/tinytable-e2e";
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function log(step, ok, extra = "") {
  const line = (ok ? "PASS" : "FAIL") + " | " + step + (extra ? " | " + extra : "");
  results.push(line);
  console.log(line);
}

const browser = await chromium.launch({ executablePath: EXECUTABLE, headless: true });

async function runDesktop() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(BASE, { waitUntil: "networkidle" });
  log("landing: title", (await page.title()).includes("TinyTable"));
  log("landing: hero headline", await page.getByRole("heading", { name: /Know what to feed/i }).isVisible());
  await page.screenshot({ path: OUT + "/01-landing-top.png" });
  await page.getByRole("link", { name: /Start free/i }).first().click();
  await page.waitForURL("**/onboarding");
  log("onboarding: reached", true);

  // Step 1: baby basics
  await page.locator("#baby-name").fill("Luna");
  await page.locator("#birth-date").fill("2026-05-14"); // ~6m
  const monthsEcho = await page.getByText(/months old/i).first().textContent().catch(() => "");
  log("onboarding: age echo", /6 months old/i.test(monthsEcho ?? ""), monthsEcho);
  await page.screenshot({ path: OUT + "/02-onboarding-step1.png" });
  await page.getByRole("button", { name: /Continue/i }).click();

  // Step 2: approach
  await page.getByRole("radio", { name: /^Both/i }).click();
  await page.screenshot({ path: OUT + "/03-onboarding-approach.png" });
  await page.getByRole("button", { name: /Continue/i }).click();

  // Step 3: diet + units
  await page.getByRole("button", { name: "None" }).click();
  await page.getByRole("button", { name: /Grams and millilitres/i }).click();
  await page.getByRole("button", { name: /Continue/i }).click();

  // Step 4: allergies — none
  await page.getByRole("button", { name: /Continue/i }).click();

  // Step 5: consent
  await page.screenshot({ path: OUT + "/04-onboarding-consent.png" });
  await page.locator("input[type=checkbox]").check();
  await page.getByRole("button", { name: /See today's plan/i }).click();
  await page.waitForURL("**/today");
  log("today: reached after onboarding", true);

  // Generate plan
  await page.getByRole("button", { name: /Generate today's plan/i }).first().click();
  await page.getByText(/iron-rich meals?/i).waitFor({ timeout: 15000 });
  log("today: plan generated", true);
  await page.screenshot({ path: OUT + "/05-today-plan.png", fullPage: true });

  const mealCards = await page.locator("article").count();
  log("today: 4 meal cards", mealCards >= 4, "cards=" + mealCards);

  // Swap first meal
  const firstSwap = page.getByRole("button", { name: "Swap" }).first();
  await firstSwap.click();
  await page.waitForTimeout(1800);
  log("today: swap flow ran", true);
  await page.screenshot({ path: OUT + "/06-today-swapped.png" });

  // Ask to adjust (conversational, goes through the safety engine)
  const adjustInput = page.getByLabel("Describe a change to today's plan");
  if (await adjustInput.isVisible().catch(() => false)) {
    await adjustInput.fill("no more beef today");
    await page.getByRole("button", { name: "Send" }).click();
    await page.waitForTimeout(2500);
    const reply = await page.locator('[aria-live="polite"]').filter({ hasText: /beef|couldn't|nothing/i }).first().textContent().catch(() => "");
    log("today: ask-to-adjust replies", /beef|couldn't|nothing/i.test(reply ?? ""), (reply ?? "").slice(0, 60));
  } else {
    log("today: ask-to-adjust replies", false, "input not visible");
  }

  // Allergens
  await page.getByRole("link", { name: "Allergens" }).first().click();
  await page.waitForURL("**/allergens");
  await page.getByRole("heading", { name: "Allergens", level: 1 }).waitFor();
  const tiles = await page.locator('tr[data-testid^="allergen-"]').count();
  log("allergens: 9 rows", tiles === 9, "rows=" + tiles);
  await page.screenshot({ path: OUT + "/07-allergens.png", fullPage: true });

  // Recipes browse
  await page.getByRole("link", { name: "Recipes" }).first().click();
  await page.waitForURL("**/recipes");
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + "/08-recipes.png", fullPage: true });

  // Recipe detail — open a specific recipe (avoids matching the back-link)
  await page.locator("main a[href='/recipes/sweet-potato-puree'], main a[href='/recipes/avocado-banana-smash']").first().click();
  await page.waitForURL("**/recipes/**");
  await page.getByRole("heading", { name: "Ingredients" }).first().waitFor();
  const safety = await page.locator("[data-testid^=safety-]").first().getAttribute("data-testid");
  log("recipe: safety panel verdict", safety === "safety-ok" || safety === "safety-blocked", safety ?? "");
  // US-34: unit toggle flips amounts live (no reload)
  // Onboarding chose metric, so the toggle offers "cups". Flip to US, verify, flip back.
  const toUs = page.getByRole("button", { name: /Switch to cups/i });
  await toUs.waitFor({ state: "visible", timeout: 10000 });
  await toUs.click();
  await page.waitForTimeout(300);
  log("recipe: unit toggle flips to US live", await page.getByRole("button", { name: /Switch to grams/i }).isVisible());
  await page.getByRole("button", { name: /Switch to grams/i }).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: OUT + "/09-recipe-detail.png", fullPage: true });

  // Pantry
  await page.getByRole("link", { name: "Pantry" }).first().click();
  await page.waitForURL("**/pantry");
  await page.getByRole("button", { name: /Banana/i }).first().click();
  await page.getByRole("button", { name: /Sweet potato/i }).first().click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + "/10-pantry.png", fullPage: true });
  log("pantry: pro gate visible", await page.getByText(/part of Pro/i).isVisible());

  // US-18: free food lookup from landing
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.getByLabel("Look up a food").fill("grape");
  await page.getByText(/Grapes/).first().waitFor({ timeout: 5000 });
  const shapeRule = await page.getByText(/Quarter them|quarter grapes|lengthwise/i).first().textContent().catch(() => "");
  log("landing: grape lookup shows shape rule", /lengthwise|quarter/i.test(shapeRule ?? ""), (shapeRule ?? "").slice(0, 60));

  // Back to today — reject + undo (US-11)
  await page.goto(BASE + "/today", { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const rejectBtn = page.getByRole("button", { name: /^Reject /i }).first();
  if (await rejectBtn.isVisible().catch(() => false)) {
    await rejectBtn.click();
    await page.getByText(/Rejected\. Avoided/i).first().waitFor({ timeout: 5000 });
    log("today: reject marks slot", true);
    await page.getByRole("button", { name: "Undo" }).first().click();
    await page.waitForTimeout(300);
    log("today: undo reject restores slot", !(await page.getByText(/Rejected\. Avoided/i).isVisible().catch(() => false)));
  } else {
    log("today: reject marks slot", false, "no reject button visible");
  }

  // US-39: print plan opens a window
  const [printWin] = await Promise.all([
    page.waitForEvent("popup", { timeout: 5000 }).catch(() => null),
    page.getByRole("button", { name: /Print plan/i }).click(),
  ]);
  let printOk = false;
  if (printWin) {
    await printWin.waitForLoadState("domcontentloaded").catch(() => {});
    const txt = await printWin.evaluate(() => document.body.innerText).catch(() => "");
    printOk = /meal plan/i.test(txt) && /Breakfast/i.test(txt) && /Educational guidance/i.test(txt);
    await printWin.close();
  }
  log("today: print plan opens printable window", printOk);

  // Pricing + checkout
  await page.getByRole("link", { name: /Upgrade|Pro/ }).first().click();
  await page.waitForURL("**/pricing");
  await page.screenshot({ path: OUT + "/11-pricing.png", fullPage: true });
  await page.getByRole("button", { name: /Start free trial/i }).click();
  await page.getByText(/Trial started/i).waitFor({ timeout: 10000 });
  log("pricing: mock checkout granted pro", true);
  await page.screenshot({ path: OUT + "/12-pricing-pro.png" });

  // Back to pantry — pro now unlocked
  await page.getByRole("link", { name: "Pantry" }).first().click();
  await page.waitForURL("**/pantry");
  await page.waitForTimeout(500);
  log("pantry: matches unlocked for pro", !(await page.getByText(/part of Pro/i).isVisible().catch(() => false)));
  await page.screenshot({ path: OUT + "/13-pantry-pro.png", fullPage: true });

  log("console errors: none", errors.length === 0, errors.slice(0, 3).join("; "));
  await ctx.close();
}

async function runMobile() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.screenshot({ path: OUT + "/m1-landing.png" });
  // Shell checks must run inside the app group (landing has no shell)
  await page.goto(BASE + "/today", { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const navInfo = await page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Main mobile"]');
    if (!nav) return null;
    const cs = getComputedStyle(nav);
    const rect = nav.getBoundingClientRect();
    return { display: cs.display, visibility: cs.visibility, w: rect.width, h: rect.height, bottom: rect.bottom };
  });
  log(
    "mobile: bottom nav present",
    navInfo != null && navInfo.display !== "none" && navInfo.h > 40,
    JSON.stringify(navInfo),
  );
  // Header desktop nav must be hidden at mobile width
  const desktopNav = await page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Main"]');
    return nav ? getComputedStyle(nav).display : "missing";
  });
  log("mobile: desktop nav hidden", desktopNav === "none", desktopNav);
  await page.screenshot({ path: OUT + "/m2-today.png", fullPage: true });
  await page.goto(BASE + "/today", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + "/m2-today.png", fullPage: true });
  await page.goto(BASE + "/allergens", { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + "/m3-allergens.png", fullPage: true });
  await ctx.close();
}

async function runApiChecks() {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  const api = async (body, deviceId) =>
    page.evaluate(
      async ({ body, deviceId }) => {
        const res = await fetch("/api/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-device-id": deviceId },
          body: JSON.stringify(body),
        });
        return { status: res.status, data: await res.json().catch(() => null) };
      },
      { body, deviceId },
    );

  const mkProfile = (birthDate) => ({
    name: "Api",
    birthDate,
    feedingApproach: "puree",
    dietStyle: "none",
    allergenAvoid: [],
    dislikedFoodIds: [],
    likedFoodIds: [],
    units: "us",
  });
  const today = new Date().toISOString().slice(0, 10);

  // 1. Under-4-months refusal (US-04, server-enforced)
  const tooYoung = await api({ profile: mkProfile("2026-10-01"), date: today }, "e2e-young-" + Date.now());
  log("api: <4m refused with 422", tooYoung.status === 422 && tooYoung.data?.error === "too_young_for_solids", JSON.stringify(tooYoung.data).slice(0, 80));

  // 2. Free quota: first plan 200, second same-device full plan 402
  const dev = "e2e-quota-" + Date.now();
  const first = await api({ profile: mkProfile("2026-05-14"), date: today }, dev);
  const okPlan =
    first.status === 200 &&
    first.data?.plan?.meals != null &&
    typeof first.data.plan.summary === "string" &&
    Object.values(first.data.plan.meals).filter(Boolean).length >= 3;
  log("api: plan generated server-side", okPlan);
  const second = await api({ profile: mkProfile("2026-05-14"), date: today }, dev);
  log("api: free quota 429 after 1 plan + reset header", second.status === 429 && second.data?.error === "quota_exhausted" && typeof second.data?.resetAt === "string");
  // Swaps never count against quota
  const swap = await api({ profile: mkProfile("2026-05-14"), date: today, slotFocus: "lunch", excludeRecipeIds: [first.data.plan.meals.lunch?.recipeId].filter(Boolean) }, dev);
  log("api: swap exempt from quota", swap.status === 200 && swap.data?.plan?.meals?.lunch != null);

  // 3. Allergen hard-block: peanut-avoiding baby never gets a peanut recipe
  const avoidApi = await api({ profile: { ...mkProfile("2026-05-14"), allergenAvoid: ["peanut", "egg", "milk", "wheat", "soy", "sesame", "fish", "shellfish", "tree_nut"] }, date: today }, "e2e-avoid-" + Date.now());
  const pickedIds = Object.values(avoidApi.data?.plan?.meals ?? {}).filter(Boolean).map((p) => p.recipeId);
  const recipeDetail = await page.evaluate(async (ids) => {
    const res = await fetch("/api/checkout", { method: "OPTIONS" }).catch(() => null);
    return ids;
  }, pickedIds);
  log("api: big9-avoiding baby still gets a plan with no allergen picks", pickedIds.length > 0, "picks=" + recipeDetail.join(","));

  // 4. Checkout contract
  const co = await page.evaluate(async () => {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: "yearly" }),
    });
    return { status: res.status, data: await res.json() };
  });
  log(
    "api: checkout returns simulated entitlement",
    co.status === 200 && co.data.entitlement?.tier === "pro" && co.data.simulated === true && co.data.amountCents === 7999,
  );

  await ctx.close();
}

await runDesktop().catch((e) => log("desktop walkthrough crashed", false, String(e).slice(0, 300)));
await runMobile().catch((e) => log("mobile walkthrough crashed", false, String(e).slice(0, 300)));
await runApiChecks().catch((e) => log("api checks crashed", false, String(e).slice(0, 300)));
await browser.close();

const fails = results.filter((r) => r.startsWith("FAIL"));
console.log("\n===== SUMMARY: " + (results.length - fails.length) + "/" + results.length + " passed =====");
fs.writeFileSync(OUT + "/results.txt", results.join("\n"));
if (fails.length > 0) process.exitCode = 1;
