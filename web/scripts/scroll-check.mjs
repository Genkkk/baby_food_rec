import { chromium } from "playwright";
const EXECUTABLE = "/Users/wangqin/Library/Caches/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const browser = await chromium.launch({ executablePath: EXECUTABLE, headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
for (const url of ["/", "/recipes", "/pricing", "/onboarding"]) {
  await page.goto("http://localhost:3100" + url, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
    bodyScrollW: document.body.scrollWidth,
  }));
  console.log(url, JSON.stringify(r), r.scrollW > r.clientW + 1 ? "← HORIZONTAL SCROLL" : "ok");
}
await browser.close();
