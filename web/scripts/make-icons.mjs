#!/usr/bin/env node
/**
 * make-icons.mjs — renders TinyTable's home-screen icons from the Pip
 * mascot itself (mood "happy" on a butter rounded square), so the app icon
 * can never drift from the chick in the app.
 *
 *   cd web && node scripts/make-icons.mjs
 *
 * Output (all under public/):
 *   icons/icon-192.png · icons/icon-512.png              "any": rounded square, transparent corners
 *   icons/icon-maskable-192.png · icon-maskable-512.png  full-bleed butter, Pip inside the 80% safe zone
 *   icons/apple-touch-icon.png (180)                     full-bleed (iOS applies its own rounding)
 *   favicon.ico                                          48px PNG in an ICO wrapper
 *
 * Pip is TSX, so it is transpiled with the project's TypeScript and rendered
 * with react-dom/server; the PNG comes from Playwright's chromium headless
 * shell (a devDependency — `npx playwright install chromium` if missing).
 * Set PLAYWRIGHT_CHROMIUM_EXECUTABLE to point at a specific binary.
 */

import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.resolve(here, "..");
const outDir = path.join(web, "public", "icons");

const BUTTER = "#FFD66B";
const DEFAULT_EXECUTABLE =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ??
  path.join(
    process.env.HOME ?? "",
    "Library/Caches/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-mac-arm64/chrome-headless-shell",
  );

/** iOS-style squircle radius for the "any" icons; full-bleed ones have none. */
const radiusFor = (fullBleed, size) => (fullBleed ? 0 : Math.round(size * 0.225));

async function compilePip() {
  // Transpile components/pip/pip.tsx → ESM and park it inside node_modules
  // so "react" / "react/jsx-runtime" resolve; deleted again afterwards.
  const source = await readFile(path.join(web, "src/components/pip/pip.tsx"), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
    fileName: "pip.tsx",
  });
  const tmpDir = path.join(web, "node_modules", ".cache", "tinytable-icons");
  await mkdir(tmpDir, { recursive: true });
  const tmpFile = path.join(tmpDir, "pip.mjs");
  await writeFile(tmpFile, outputText);
  try {
    return (await import(pathToFileURL(tmpFile).href)).Pip;
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
}

function iconHtml({ size, pipSize, fullBleed, markup }) {
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  html, body { margin: 0; background: transparent; }
  /* Pip's blink lid is hidden by globals.css; reproduce that one rule. */
  .pip .pip-lid { transform: scaleY(0); }
  .pip .pip-breathe { animation: none; }
  .box {
    width: ${size}px; height: ${size}px;
    background: ${BUTTER};
    border-radius: ${radiusFor(fullBleed, size)}px;
    display: flex; align-items: center; justify-content: center;
    overflow: hidden;
  }
</style></head>
<body><div class="box">${markup(pipSize)}</div></body></html>`;
}

async function main() {
  const React = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const Pip = await compilePip();
  const markup = (size) => renderToStaticMarkup(React.createElement(Pip, { mood: "happy", size }));

  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: DEFAULT_EXECUTABLE });
  // pip = Pip's share of the canvas. 0.78 keeps every pixel inside the
  // circle that launchers crop maskable icons to (the 80% safe zone).
  const shots = [
    { file: "icon-192.png", size: 192, pip: 0.88, fullBleed: false },
    { file: "icon-512.png", size: 512, pip: 0.88, fullBleed: false },
    { file: "icon-maskable-192.png", size: 192, pip: 0.78, fullBleed: true },
    { file: "icon-maskable-512.png", size: 512, pip: 0.78, fullBleed: true },
    { file: "apple-touch-icon.png", size: 180, pip: 0.78, fullBleed: true },
    { file: "favicon-48.png", size: 48, pip: 0.9, fullBleed: false },
  ];

  try {
    for (const s of shots) {
      const html = iconHtml({ size: s.size, pipSize: Math.round(s.size * s.pip), fullBleed: s.fullBleed, markup });
      const page = await browser.newPage({ viewport: { width: s.size, height: s.size }, deviceScaleFactor: 1 });
      await page.setContent(html, { waitUntil: "load" });
      const file = path.join(outDir, s.file);
      await page.screenshot({ path: file, omitBackground: true });
      await page.close();
      console.log("wrote", path.relative(web, file), s.size + "px");
    }
  } finally {
    await browser.close();
  }

  // favicon.ico: the 48px PNG in an ICO container (PNG-in-ICO, read by every modern browser).
  const png = await readFile(path.join(outDir, "favicon-48.png"));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  const entry = Buffer.alloc(16);
  entry.writeUInt8(48, 0); // width
  entry.writeUInt8(48, 1); // height
  entry.writeUInt8(0, 2); // palette
  entry.writeUInt8(0, 3); // reserved
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(22, 12); // data offset = 6 (header) + 16 (entry)
  await writeFile(path.join(web, "public", "favicon.ico"), Buffer.concat([header, entry, png]));
  await rm(path.join(outDir, "favicon-48.png"), { force: true });
  console.log("wrote public/favicon.ico 48px");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
