#!/usr/bin/env node
/**
 * make-icons.mjs — renders TinyTable's favicon and home-screen icons from
 * the current logo mark (components/shell/logo.tsx: a plate seen from above
 * on a caramel field), so the app icon can never drift from the brand.
 *
 *   cd web && node scripts/make-icons.mjs
 *
 * Output (all under public/):
 *   icons/icon-192.png · icons/icon-512.png              "any": rounded square, transparent corners
 *   icons/icon-maskable-192.png · icons/icon-maskable-512.png  full-bleed caramel, mark inside the 80% safe zone
 *   icons/apple-touch-icon.png (180)                     full-bleed (iOS applies its own rounding)
 *   favicon.ico                                          48px PNG in an ICO wrapper
 *
 * LogoMark is TSX, so it is transpiled with the project's TypeScript and
 * rendered with react-dom/server; the PNG comes from Playwright's chromium
 * headless shell (a devDependency). Set PLAYWRIGHT_CHROMIUM_EXECUTABLE to
 * point at a specific binary.
 */

import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.resolve(here, "..");
const outDir = path.join(web, "public", "icons");

// v6 "Kitchen light" palette (globals.css).
const BRAND = "#a85a1f";
const CREAM = "#fbf6ee";

const DEFAULT_EXECUTABLE =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ??
  path.join(
    process.env.HOME ?? "",
    "Library/Caches/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-mac-arm64/chrome-headless-shell",
  );

/** iOS-style squircle radius for the "any" icons; full-bleed ones have none. */
const radiusFor = (fullBleed, size) => (fullBleed ? 0 : Math.round(size * 0.225));

async function compileLogo() {
  // Transpile components/shell/logo.tsx → ESM and park it inside node_modules
  // so "react" resolves; deleted again afterwards.
  const source = await readFile(path.join(web, "src/components/shell/logo.tsx"), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
    fileName: "logo.tsx",
  });
  const tmpDir = path.join(web, "node_modules", ".cache", "tinytable-icons");
  await mkdir(tmpDir, { recursive: true });
  // logo.tsx imports "@/components/ds/cn"; rewrite to a relative path for the temp module.
  const fixed = outputText.replace(/@\/components\/ds\/cn/g, path.join(web, "src/components/ds/cn.ts"));
  const tmpFile = path.join(tmpDir, "logo.mjs");
  await writeFile(tmpFile, fixed);
  try {
    return (await import(pathToFileURL(tmpFile).href)).LogoMark;
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
}

function iconHtml({ size, markSize, fullBleed, markup }) {
  // The mark is a disc with a plate ring. On full-bleed icons the field is
  // caramel and the plate is cream (reads on any launcher); on "any" icons and
  // the favicon the caramel disc sits on a cream rounded square.
  const field = fullBleed ? BRAND : CREAM;
  const disc = fullBleed ? CREAM : BRAND;
  const ring = fullBleed ? BRAND : "#fff";
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  html, body { margin: 0; background: transparent; }
  .box {
    width: ${size}px; height: ${size}px;
    background: ${field};
    border-radius: ${radiusFor(fullBleed, size)}px;
    display: flex; align-items: center; justify-content: center;
    overflow: hidden;
  }
  .mark { display: block; line-height: 0; }
  .mark svg circle:nth-child(1) { fill: ${disc}; }
  .mark svg circle:nth-child(2) { stroke: ${ring}; }
  .mark svg circle:nth-child(3) { fill: ${ring}; }
</style></head>
<body><div class="box"><span class="mark">${markup(markSize)}</span></div></body></html>`;
}

async function main() {
  const React = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const LogoMark = await compileLogo();
  const markup = (size) => renderToStaticMarkup(React.createElement(LogoMark, { size }));

  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: DEFAULT_EXECUTABLE });
  // mark = the logo's share of the canvas. 0.62 keeps every pixel inside the
  // circle launchers crop maskable icons to (the 80% safe zone).
  const shots = [
    { file: "icon-192.png", size: 192, mark: 0.64, fullBleed: false },
    { file: "icon-512.png", size: 512, mark: 0.64, fullBleed: false },
    { file: "icon-maskable-192.png", size: 192, mark: 0.56, fullBleed: true },
    { file: "icon-maskable-512.png", size: 512, mark: 0.56, fullBleed: true },
    { file: "apple-touch-icon.png", size: 180, mark: 0.56, fullBleed: true },
    { file: "favicon-48.png", size: 48, mark: 0.86, fullBleed: false },
  ];

  try {
    for (const s of shots) {
      const html = iconHtml({ size: s.size, markSize: Math.round(s.size * s.mark), fullBleed: s.fullBleed, markup });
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
