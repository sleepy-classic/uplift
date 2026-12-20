// Uplift — every local .css and .js must carry ?v=<version>, and the service
// worker must use the same version.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { DEMO_WORDS, enrichPreview, isThinAudit } from "../docs/assets/js/preview-demo.js";
import { buildUpgradeReport } from "../shared/upgrade.js";
import { analyzeHtml } from "../shared/audit.js";

const root = process.cwd();
const docs = path.join(root, "docs");

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

const files = await walk(docs);
const htmlFiles = files.filter((file) => file.endsWith(".html"));
const jsFiles = files.filter((file) => file.endsWith(".js"));

test("the version in config and the service worker match", async () => {
  const config = await readFile(path.join(docs, "assets/js/config.js"), "utf8");
  const sw = await readFile(path.join(docs, "sw.js"), "utf8");
  const version = /export const VERSION = "([^"]+)"/.exec(config)?.[1];
  const swVersion = /const VERSION = "([^"]+)"/.exec(sw)?.[1];
  assert.ok(version, "config.js needs a VERSION");
  assert.equal(swVersion, version, "sw.js cache version must equal config VERSION");
});

test("every local .css and .js reference in HTML carries ?v=", async () => {
  const problems = [];
  let checked = 0;
  for (const file of htmlFiles) {
    const html = await readFile(file, "utf8");
    const refs = [...html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]);
    for (const ref of refs) {
      if (!/\.(css|js)(?:$|\?)/i.test(ref)) continue;
      if (/^https?:|^\/\//i.test(ref)) continue;
      checked += 1;
      if (!/[?&]v=\d+\.\d+\.\d+/.test(ref)) {
        problems.push(`${path.relative(root, file)} → ${ref}`);
      }
    }
  }
  assert.ok(checked > 0, "no local assets found to check");
  assert.deepEqual(problems, [], `assets without ?v=:\n${problems.join("\n")}`);
});

test("every local module import carries ?v=", async () => {
  const problems = [];
  for (const file of jsFiles) {
    const source = await readFile(file, "utf8");
    const imports = [...source.matchAll(/from\s+["'](\.{1,2}\/[^"']+)["']/g)].map((match) => match[1]);
    for (const spec of imports) {
      if (!/\.js(?:$|\?)/.test(spec)) continue;
      if (!/[?&]v=\d+\.\d+\.\d+/.test(spec)) problems.push(`${path.relative(root, file)} → ${spec}`);
    }
  }
  assert.deepEqual(problems, [], `imports without ?v=:\n${problems.join("\n")}`);
});

test("the service worker deletes old caches, claims clients and skips waiting", async () => {
  const sw = await readFile(path.join(docs, "sw.js"), "utf8");
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /clients\.claim\(\)/);
  assert.match(sw, /caches\.delete\(name\)/);
  assert.match(sw, /startsWith\(CACHE_PREFIX\)/);
});

test("the browser bundle carries no key and no secret", async () => {
  const problems = [];
  for (const file of jsFiles) {
    const source = await readFile(file, "utf8");
    if (/service_role|SUPABASE_SERVICE|eyJhbGciOi|apikey\s*[:=]\s*["'][A-Za-z0-9._-]{20,}/.test(source)) {
      problems.push(path.relative(root, file));
    }
  }
  assert.deepEqual(problems, [], `possible secret in the browser bundle: ${problems.join(", ")}`);
});

test("the bundled functions declare each name once", async () => {
  // A duplicate top-level name is a SyntaxError in a module: the function boots
  // and then fails on every request. This caught a real outage.
  for (const name of ["upl-analyze", "upl-upgrade", "upl-assistant", "upl-owner", "upl-share", "upl-build"]) {
    const source = await readFile(path.join(root, `supabase/functions/${name}/index.ts`), "utf8");
    const seen = new Map();
    for (const match of source.matchAll(/^(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      seen.set(match[1], (seen.get(match[1]) || 0) + 1);
    }
    const duplicates = [...seen].filter(([, count]) => count > 1).map(([key]) => key);
    assert.deepEqual(duplicates, [], `${name} declares the same name twice: ${duplicates.join(", ")}`);
  }
});

test("the upgrade seam calls the real function and keeps no demo", async () => {
  const seam = await readFile(path.join(docs, "lib/upgrade.js"), "utf8");
  const config = await readFile(path.join(docs, "assets/js/config.js"), "utf8");
  assert.match(seam, /export async function generateUpgrade/);
  assert.match(seam, /UPGRADE_ENDPOINT/);
  assert.doesNotMatch(seam, /sample-upgrade\.html|TODO\(next piece\)/);
  assert.match(config, /UPGRADE_ENDPOINT = `\$\{SUPABASE_URL\}\/functions\/v1\/upl-upgrade`/);
  assert.ok(!/GEMINI_API_KEY|OPENAI_API_KEY|sk-[A-Za-z0-9]/.test(seam), "the seam carries no key");
});

test("every interface key exists in English and German", async () => {
  const { addStrings, hasKey } = await import(path.join(docs, "assets/js/i18n.js"));
  // The builder and the chat send their own words in on their own page. The
  // dictionary must still hold every key in every language.
  const { BUILD_EXTRA } = await import(path.join(docs, "assets/js/i18n-build-extra.js"));
  const { AI_EXTRA } = await import(path.join(docs, "assets/js/i18n-ai.js"));
  addStrings(BUILD_EXTRA);
  addStrings(AI_EXTRA);
  // Each language pack arrives on demand, and the home copy is its own file.
  const i18nAll = await import(path.join(docs, "assets/js/i18n.js"));
  if (i18nAll.loadAllLanguages) await i18nAll.loadAllLanguages();
  if (i18nAll.loadAllHomeCopy) await i18nAll.loadAllHomeCopy();
  const keys = new Set();
  for (const file of htmlFiles) {
    const html = await readFile(file, "utf8");
    for (const match of html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) keys.add(match[1]);
    for (const match of html.matchAll(/data-i18n-attr="([^"]+)"/g)) {
      for (const pair of match[1].split(";")) {
        const key = pair.split(":")[1]?.trim();
        if (key) keys.add(key);
      }
    }
  }
  for (const file of jsFiles) {
    const source = await readFile(file, "utf8");
    for (const match of source.matchAll(/\bt\("([a-zA-Z]+\.[a-zA-Z0-9.]+)"\)/g)) keys.add(match[1]);
  }
  const missing = [...keys].filter((key) => !hasKey(key)).sort();
  assert.deepEqual(missing, [], `keys missing from a language: ${missing.join(", ")}`);
  assert.ok(keys.size > 60, `expected a real dictionary, found ${keys.size} keys`);
});

test("the shipped page assets stay inside the weight budget", async () => {
  // Raw bytes, measured before deploy; gzip lands far below this.
  // 1.41 adds the avatar picker, the star field and the upgrade animation.
  // 1.50 piece 36 adds the 100svh hero fallbacks and safe-area insets.
  // Piece 87 adds the localized failure sentences and next steps in five languages (+1 KB).
  const budget = 566 * 1024;
  const assets = [
    "assets/css/uplift.css",
    "assets/css/result.css",
    "assets/css/assistant.css",
    "assets/css/ai.css",
    "assets/css/numbers.css",
    "assets/css/invite.css",
    "assets/css/mine.css",
    "assets/css/status.css",
    "assets/css/for.css",
    "assets/js/config.js",
    "assets/js/ui.js",
    "assets/js/stars.js",
    "assets/js/craft.js",
    "assets/js/slider.js",
    "assets/js/i18n.js",
    "assets/js/i18n.js",
    "assets/js/design.js",
    "assets/js/app.js",
    "assets/js/result.js",
    "assets/js/settings.js",
    "assets/js/support.js",
    "assets/js/ai.js",
    "assets/js/live.js",
    "assets/js/numbers.js",
    "assets/js/invite.js",
    "assets/js/mine.js",
    "assets/js/mine-store.js",
    "assets/js/status.js",
    "assets/js/status-check.js",
    "assets/js/categories.js",
    "assets/js/for.js",
    "assets/css/keep.css",
    "assets/js/keep.js",
    "assets/js/edit.js",
    "assets/js/share.js",
    "assets/js/share-text.js",
    "demos/demos.css",
    "demos/demos.js",
    "demos/copy.js",
  ];
  let total = 0;
  for (const asset of assets) total += (await readFile(path.join(docs, asset))).byteLength;
  assert.ok(total < budget, `raw assets are ${Math.round(total / 1024)} KB, budget ${budget / 1024} KB`);
});

test("the shipped CSS and JavaScript stay under 140 KB gzipped", async () => {
  const assets = [
    "assets/css/uplift.css",
    "assets/css/result.css",
    "assets/css/assistant.css",
    "assets/css/ai.css",
    "assets/css/numbers.css",
    "assets/css/invite.css",
    "assets/css/mine.css",
    "assets/css/status.css",
    "assets/css/for.css",
    "assets/js/config.js",
    "assets/js/ui.js",
    "assets/js/stars.js",
    "assets/js/craft.js",
    "assets/js/slider.js",
    "assets/js/i18n.js",
    "assets/js/i18n.js",
    "assets/js/design.js",
    "assets/js/app.js",
    "assets/js/result.js",
    "assets/js/settings.js",
    "assets/js/support.js",
    "assets/js/ai.js",
    "assets/js/live.js",
    "assets/js/numbers.js",
    "assets/js/invite.js",
    "assets/js/mine.js",
    "assets/js/mine-store.js",
    "assets/js/status.js",
    "assets/js/status-check.js",
    "assets/js/categories.js",
    "assets/js/for.js",
    "assets/css/keep.css",
    "assets/js/keep.js",
    "assets/js/edit.js",
    "assets/js/share.js",
    "assets/js/share-text.js",
    "demos/demos.css",
    "demos/demos.js",
    "demos/copy.js",
  ];
  const parts = [];
  for (const asset of assets) parts.push(await readFile(path.join(docs, asset)));
  const bytes = gzipSync(Buffer.concat(parts), { level: 9 }).byteLength;
  assert.ok(bytes < 140 * 1024, `gzipped CSS and JavaScript are ${bytes} bytes, budget 143360`);
});

test("the private console keeps its own small weight budget", async () => {
  const assets = ["assets/css/owner.css", "assets/js/owner.js"];
  const parts = [];
  let total = 0;
  for (const asset of assets) {
    const file = await readFile(path.join(docs, asset));
    total += file.byteLength;
    parts.push(file);
  }
  assert.ok(total < 64 * 1024, `console assets are ${Math.round(total / 1024)} KB, budget 64 KB`);
  const bytes = gzipSync(Buffer.concat(parts), { level: 9 }).byteLength;
  assert.ok(bytes < 16 * 1024, `console gzip is ${bytes} bytes, budget 16384`);
});

test("the result page has a real phone and desktop preview with working links and menus", async () => {
  const html = await readFile(path.join(docs, "result.html"), "utf8");
  const js = await readFile(path.join(docs, "assets/js/result.js"), "utf8");
  assert.match(html, /data-preview-iframe/);
  const frame = html.match(/<iframe\b[^>]*data-preview-iframe[^>]*>/)?.[0] || "";
  assert.match(frame, /sandbox="allow-same-origin"/);
  assert.doesNotMatch(frame, /allow-scripts/, "the preview frame never runs the audited site's scripts");
  assert.equal((html.match(/data-preview-style=/g) || []).length, 13);
  assert.match(html, /data-preview-style="velvet"/);
  assert.match(html, /data-preview-style="linen"/);
  assert.match(html, /data-preview-device="phone"/);
  assert.match(html, /data-preview-device="desktop"/);
  assert.match(html, /data-preview-open/);
  assert.match(html, /data-preview-score/);
  assert.match(js, /function bindPreview/);
  assert.match(js, /contentDocument/);
  assert.match(js, /preventDefault/);
  assert.match(js, /showPreviewHint/);
  assert.match(js, /data-preview-device/);
  assert.match(js, /scrollIntoView/);
  assert.match(js, /data-menu-toggle/);
  assert.match(js, /aria-expanded/);
  assert.match(js, /is-uplift-pressed/);
  assert.match(js, /enrichPreview/);
  assert.match(js, /isThinAudit/);
});

test("the built result bundle carries the preview click and menu handling", async () => {
  const html = await readFile(path.join(docs, "result.html"), "utf8");
  const built = await readFile(path.join(docs, "assets/js/pages/result.min.js"), "utf8");
  const frame = html.match(/<iframe\b[^>]*data-preview-iframe[^>]*>/)?.[0] || "";
  assert.match(frame, /sandbox="allow-same-origin"/);
  assert.doesNotMatch(frame, /allow-scripts/);
  assert.match(built, /data-menu-toggle/);
  assert.match(built, /aria-expanded/);
  assert.match(built, /scrollIntoView/);
  assert.match(built, /data-uplift-preview-style/);
  assert.match(built, /data-uplift-demo/);
  assert.match(built, /is-uplift-pressed/);
});

test("thin audited pages get labelled example sections only in the preview", () => {
  const thin = `<html lang="en"><head><title>Example Domain</title></head><body><h1>Example Domain</h1><p>This domain is for use in illustrative examples in documents. You may use this domain in literature without prior coordination or asking for permission.</p><p><a href="https://www.iana.org/domains/example">More information...</a></p></body></html>`;
  const audit = analyzeHtml(thin, { url: "https://example.com/" });
  assert.equal(isThinAudit(audit), true);
  assert.ok(audit.metrics.words < 120);
  const report = buildUpgradeReport({ html: thin, url: "https://example.com/" });
  assert.ok(report.scoreAfter > report.scoreBefore);
  assert.equal(report.html.includes("data-uplift-demo"), false, "the real upgraded HTML stays clean");
  const enriched = enrichPreview(report.html, { thin: true, lang: "en" });
  assert.match(enriched, /data-uplift-demo="example"/);
  assert.match(enriched, /Example content/);
  assert.equal((enriched.match(/class="uplift-demo__card"/g) || []).length, 3);
  assert.match(enriched, /uplift-demo__about/);
  assert.match(enriched, /uplift-demo__facts/);
  assert.match(enriched, /Example prices/);
  assert.match(enriched, /Example opening hours/);
  assert.match(enriched, /<h1\b/);
  assert.match(enriched, /<footer\b/);
  assert.equal(enrichPreview(report.html, { thin: false, lang: "en" }), report.html);
  for (const [lang, words] of Object.entries(DEMO_WORDS)) {
    assert.ok(enrichPreview(report.html, { thin: true, lang }).includes(words.tag), `${lang} has its own demo label`);
  }
  const demoWords = JSON.stringify(DEMO_WORDS);
  assert.doesNotMatch(demoWords, /church|mosque|jesus|christ|islam|muslim|halal|ramadan|cross|kreuz|[✝✞✟☩☦†]/i);
});

test("demo filler never appears in real findings, changes or scores", async () => {
  const thin = `<html lang="en"><head><title>Example Domain</title></head><body><h1>Example Domain</h1><p>This domain is for use in illustrative examples in documents.</p><a href="https://www.iana.org/domains/example">More information...</a></body></html>`;
  const audit = analyzeHtml(thin, { url: "https://example.com/" });
  const report = buildUpgradeReport({ html: thin, url: "https://example.com/" });
  const after = analyzeHtml(report.html, { url: "https://example.com/" });
  assert.equal(report.scoreAfter, report.after.score);
  assert.equal(report.scoreBefore, audit.score);
  assert.equal(after.score, report.after.score);
  const realText = [
    JSON.stringify(audit.findings),
    JSON.stringify(after.findings),
    JSON.stringify(report.changes),
    JSON.stringify(report.kept),
    JSON.stringify(report.brand),
  ].join("\n");
  for (const marker of ["Example content", "Example service one", "Example service two", "Example service three", "Example prices", "Example opening hours", "Example footer"]) {
    assert.ok(!realText.includes(marker), `${marker} stays out of the real result words`);
  }
  assert.ok(!JSON.stringify(report.after).includes("Example content"));
  assert.ok(!JSON.stringify(report.before).includes("Example content"));
  const js = await readFile(path.join(docs, "assets/js/result.js"), "utf8");
  assert.match(js, /els\.previewIframe\.srcdoc = previewHtmlFor\(data\)/);
  assert.match(js, /function previewHtmlFor\(data\)[\s\S]{0,300}enrichPreview\(data\?\.html/);
  assert.doesNotMatch(js, /upgradeAfterFrame\.srcdoc = previewHtmlFor/);
});

test("the result page's late checks block URL points at a built file", async () => {
  const bundlePath = path.join(docs, "assets/js/pages/result.min.js");
  const bundle = await readFile(bundlePath, "utf8");
  const block = "checks-block.min.js";
  const at = bundle.indexOf(block);
  assert.ok(at > -1, "the result bundle must ask for checks-block.min.js");
  // Take the URL text the bundle gives to new URL(..., import.meta.url).
  const quote = Math.max(bundle.lastIndexOf("`", at), bundle.lastIndexOf('"', at), bundle.lastIndexOf("'", at));
  assert.ok(quote > -1, "the block URL must be a string in the bundle");
  const spec = bundle.slice(quote + 1, at + block.length);
  const bundleUrl = new URL("assets/js/pages/result.min.js", "https://uplift-nro00c.freebuff.site/");
  const blockUrl = new URL(spec, bundleUrl);
  const file = path.join(docs, decodeURIComponent(blockUrl.pathname).replace(/^\/+/, ""));
  const built = await readFile(file).catch(() => null);
  assert.ok(built && built.length > 0, `${spec} resolves to ${blockUrl.pathname}, which is not a built file`);
  const source = await readFile(path.join(docs, "assets/js/result.js"), "utf8");
  assert.match(source, /catch\s*\([^)]*\)\s*\{[\s\S]{0,240}?console\.warn\(/, "a failed block load must log a warning with the URL and error");
});

test("every page script points at a file that exists", async () => {
  const docs = path.join(root, "docs");
  const pages = [];
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "assets") continue;
        await walk(full);
      } else if (entry.name.endsWith(".html")) pages.push(full);
    }
  }
  await walk(docs);
  const problems = [];
  let checked = 0;
  for (const file of pages) {
    const html = await readFile(file, "utf8");
    const tags = [...html.matchAll(/<script\s+type="module"\s+src="([^"]+)"/g)].map((match) => match[1]);
    if (!tags.length) continue;
    if (tags.length > 1) problems.push(`${path.relative(root, file)}: ${tags.length} scripts, expected one bundle`);
    for (const src of tags) {
      const clean = src.split("?")[0];
      const target = clean.startsWith("/") ? path.join(docs, clean.slice(1)) : path.resolve(path.dirname(file), clean);
      checked += 1;
      if (!(await readFile(target).catch(() => null))) problems.push(`${path.relative(root, file)}: ${src} is not there`);
    }
  }
  assert.ok(checked >= 25, `expected the site pages, checked ${checked}`);
  assert.deepEqual(problems, []);
});
