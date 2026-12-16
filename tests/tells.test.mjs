// Uplift — the robot tells stay out of the pages: one eyebrow label at most
// on home, and no accent-coloured word inside an h1.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

async function htmlFiles(dir, skip = new Set(["demo", "demos", "example", "preview", "showcase", "p17"])) {
  const out = [];
  for (const entry of await readdir(path.join(root, dir), { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (skip.has(entry.name)) continue;
      out.push(...await htmlFiles(path.join(dir, entry.name), skip));
    } else if (entry.name.endsWith(".html")) {
      out.push(path.join(dir, entry.name).replaceAll("\\", "/"));
    }
  }
  return out;
}

test("home page carries at most one eyebrow label", async () => {
  const html = await read("docs/index.html");
  const classTokens = [...html.matchAll(/<[a-z0-9]+\b[^>]*\bclass="([^"]*)"[^>]*>/gi)]
    .flatMap((match) => match[1].split(/\s+/).filter(Boolean));
  const eyebrowClasses = classTokens.filter((token) => token === "eyebrow").length;
  const metaLabels = classTokens.filter((token) => token === "hero__meta").length;
  assert.ok(eyebrowClasses + metaLabels <= 1, `home has ${eyebrowClasses + metaLabels} eyebrow labels (max 1)`);
});

test("no word inside an h1 carries the accent colour", async () => {
  const pages = await htmlFiles("docs");
  for (const file of pages) {
    const html = await read(file);
    for (const match of html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)) {
      const inner = match[1];
      assert.doesNotMatch(inner, /<(?:em|mark|strong|span)\b[^>]*(?:class="[^"]*(?:accent|gold)|style="[^"]*(?:accent|gold))/i, `${file}: h1 has an accent-coloured word`);
    }
  }
  const cssDir = path.join(root, "docs/assets/css");
  for (const name of await readdir(cssDir)) {
    if (!name.endsWith(".css") || name.endsWith(".min.css")) continue;
    const css = await read(`docs/assets/css/${name}`);
    for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = match[1];
      const body = match[2];
      if (!/(?:^|[\s,>])(?:h1|[a-z0-9-]*-(?:title|headline))(?:\s|$|[.,:#])/.test(selector)) continue;
      if (!/\b(?:em|span|i|b|strong)\b/.test(selector)) continue;
      assert.doesNotMatch(body, /(?:^|;)\s*color\s*:\s*(?:var\(--(?:accent|owner-gold)|#f2c879|#e6d6b8)/i, `${name}: ${selector.trim()} colours an h1 word`);
    }
  }
  const jsDir = path.join(root, "docs/assets/js");
  for (const name of await readdir(jsDir)) {
    if (!name.endsWith(".js") || name.endsWith(".min.js")) continue;
    const source = await read(`docs/assets/js/${name}`);
    for (const match of source.matchAll(/"(?:hero\.title|for\.[a-z]+\.title|ai\.titleHtml|build\.titleHtml|best\.titleHtml|wall\.titleHtml)"\s*:\s*"([^"]*)"/g)) {
      assert.doesNotMatch(match[1], /<(?:em|span)\b/i, `${name}: title copy has an accent span`);
    }
  }
});
