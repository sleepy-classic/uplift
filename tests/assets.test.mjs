// Uplift — every local .css and .js must carry ?v=<version>, and the service
// worker must use the same version.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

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
  for (const name of ["upl-analyze", "upl-upgrade"]) {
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
  const { hasKey } = await import(path.join(docs, "assets/js/i18n.js"));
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
  const budget = 260 * 1024;
  const assets = [
    "assets/css/uplift.css",
    "assets/css/result.css",
    "assets/js/config.js",
    "assets/js/ui.js",
    "assets/js/slider.js",
    "assets/js/i18n.js",
    "assets/js/design.js",
    "assets/js/app.js",
    "assets/js/result.js",
    "demos/demos.css",
    "demos/demos.js",
  ];
  let total = 0;
  for (const asset of assets) total += (await readFile(path.join(docs, asset))).byteLength;
  assert.ok(total < budget, `raw assets are ${Math.round(total / 1024)} KB, budget ${budget / 1024} KB`);
});
