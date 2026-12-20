// Uplift — one share picture per page family, made offline.
//
//   node scripts/make-og.mjs
//
// scripts/og-card.html holds the design: dark ink ground, gold glass arch,
// the U mark and one short line. Playwright Chromium loads the local template
// with our own CSS and fonts, then writes each 1200x630 PNG under
// docs/assets/og/. All text sits inside the middle 80% of the image.
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const outDir = path.join(root, "docs/assets/og");
const template = path.join(root, "scripts/og-card.html");

export const CARDS = [
  {
    page: "home",
    line: "Paste your site.",
    accent: "Get a better one.",
    alt: "Uplift share card: the Uplift mark in a gold glass arch on dark ink, with the line Paste your site. Get a better one.",
  },
  {
    page: "pricing",
    line: "Free to look.",
    accent: "19 EUR to keep.",
    alt: "Uplift share card: the Uplift mark in a gold glass arch on dark ink, with the line Free to look. 19 EUR to keep.",
  },
  {
    page: "build",
    line: "A new site",
    accent: "from one line.",
    alt: "Uplift share card: the Uplift mark in a gold glass arch on dark ink, with the line A new site from one line.",
  },
  {
    page: "best",
    line: "Demo pages,",
    accent: "scored by rules.",
    alt: "Uplift share card: the Uplift mark in a gold glass arch on dark ink, with the line Demo pages, scored by rules.",
  },
  {
    page: "fallback",
    line: "A better page",
    accent: "from your words.",
    alt: "Uplift share card: the Uplift mark in a gold glass arch on dark ink, with the line A better page from your words.",
  },
];

async function launchChromium() {
  const args = ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"];
  try {
    return await chromium.launch({ headless: true, args });
  } catch (firstError) {
    // In this sandbox Chromium needs the local runtime libraries in .tmp/libs.
    const libDir = path.join(root, ".tmp/libs/root/usr/lib/x86_64-linux-gnu");
    if (!existsSync(path.join(libDir, "libnss3.so"))) throw firstError;
    process.env.LD_LIBRARY_PATH = [
      libDir,
      path.join(root, ".tmp/libs/root/lib/x86_64-linux-gnu"),
      process.env.LD_LIBRARY_PATH,
    ]
      .filter(Boolean)
      .join(":");
    process.env.FONTCONFIG_FILE = path.join(root, ".tmp/libs/fonts.conf");
    process.env.HOME = path.join(root, ".tmp/libs/root");
    return await chromium.launch({ headless: true, executablePath: chromium.executablePath(), args });
  }
}

function pngSize(buffer) {
  if (buffer.length < 24 || buffer[0] !== 0x89 || buffer[1] !== 0x50 || buffer[2] !== 0x4e || buffer[3] !== 0x47) {
    throw new Error("not a PNG");
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

await mkdir(outDir, { recursive: true });
const browser = await launchChromium();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(template).href, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  for (const card of CARDS) {
    const fit = await page.evaluate((item) => {
      document.querySelector("[data-line]").textContent = item.line;
      document.querySelector("[data-accent]").textContent = item.accent;
      const line = document.querySelector(".line");
      let size = 48;
      line.style.fontSize = `${size}px`;
      while (line.scrollWidth > 880 && size > 30) {
        size -= 1;
        line.style.fontSize = `${size}px`;
      }
      return { size, width: line.scrollWidth };
    }, card);
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: 1200, height: 630 } });
    const size = pngSize(png);
    if (size.width !== 1200 || size.height !== 630) throw new Error(`${card.page}.png is ${size.width}x${size.height}`);
    if (png.length >= 600 * 1024) throw new Error(`${card.page}.png is ${png.length} bytes`);
    await writeFile(path.join(outDir, `${card.page}.png`), png);
    console.log(`${card.page}.png ${(png.length / 1024).toFixed(1)} KB (${size.width}x${size.height}, line ${fit.width}px at ${fit.size}px)`);
  }
} finally {
  await browser.close();
}
console.log("cards:", CARDS.length);
