// Uplift — asset version guard. Every docs HTML page, the visible footer mark,
// the service worker cache and asset cache headers must use package.json's
// version. A forgotten ?v= bump would mix old and new CSS/JS after a deploy.
import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { versionedAsset } from "../worker/index.js";
import { handleBuild, BUILD_VERSION } from "../shared/build.js";
import { UPLIFT_VERSION } from "../shared/version.js";

const root = process.cwd();
const docs = path.join(root, "docs");
const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
const version = pkg.version;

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

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

const docsFiles = await walk(docs);
const htmlFiles = docsFiles.filter((file) => file.endsWith(".html")).sort();
const jsFiles = docsFiles.filter((file) => file.endsWith(".js")).sort();

test("every docs HTML asset ?v= token matches package.json and each asset family", async () => {
  const mismatches = [];
  const familyTokens = new Map();
  let checked = 0;

  for (const file of htmlFiles) {
    const html = await readFile(file, "utf8");
    const relFile = path.relative(root, file).split(path.sep).join("/");
    // Quoted local URLs cover attributes, data-* previews and inline imports.
    for (const match of html.matchAll(/["']([^"']*[?&]v=[^"']+)["']/g)) {
      const ref = match[1];
      if (/^(?:https?:)?\/\//i.test(ref) || /^data:/i.test(ref)) continue;
      const token = /[?&]v=([^&#"'\s]+)/.exec(ref)?.[1];
      if (!token) continue;
      checked += 1;

      const pathname = ref.split(/[?#]/, 1)[0];
      const family = pathname.startsWith("/")
        ? path.posix.normalize(pathname.replace(/^\/+/, ""))
        : path.posix.normalize(path.posix.join(path.posix.dirname(relFile).replace(/^docs\//, ""), pathname));
      if (!familyTokens.has(family)) familyTokens.set(family, new Map());
      const tokens = familyTokens.get(family);
      if (!tokens.has(token)) tokens.set(token, []);
      tokens.get(token).push(relFile);

      if (token !== version) {
        mismatches.push(`${relFile} → ${ref} (token ${token}, package.json ${version})`);
      }
    }
  }

  assert.ok(checked > 0, "no docs HTML asset references with ?v= found to check");
  assert.deepEqual(
    mismatches,
    [],
    `docs HTML asset ?v= token must match package.json ${version}:\n${mismatches.join("\n")}`,
  );

  const conflicts = [];
  for (const [family, tokens] of familyTokens) {
    if (tokens.size > 1) {
      const detail = [...tokens].map(([token, files]) => `${token} (${files.join(", ")})`).join(" / ");
      conflicts.push(`${family}: ${detail}`);
    }
  }
  assert.deepEqual(
    conflicts,
    [],
    `docs pages use different ?v= tokens for the same asset family:\n${conflicts.join("\n")}`,
  );
});

test("the visible footer version mark matches package.json", async () => {
  const problems = [];
  const seen = [];
  for (const file of htmlFiles) {
    const html = await readFile(file, "utf8");
    const relFile = path.relative(root, file).split(path.sep).join("/");
    for (const match of html.matchAll(/<([a-z][a-z0-9-]*)([^>]*)>([^<]*)</gi)) {
      const tag = match[1].toLowerCase();
      const attrs = match[2];
      if (!/(?:^|\s)data-version(?=\s|=|$)/.test(attrs)) continue;
      if (tag === "select" || tag === "option") continue;
      const text = match[3].trim();
      if (!text) continue;
      seen.push(relFile);
      if (text !== version) problems.push(`${relFile}: footer shows "${text}", package.json is "${version}"`);
    }
  }
  assert.ok(seen.length > 0, "no visible footer version mark found");
  assert.deepEqual(
    problems,
    [],
    `visible footer version must match package.json ${version}:\n${problems.join("\n")}`,
  );
});

test("a build health answer and the page footer report the same version", async () => {
  const html = await readFile(path.join(docs, "index.html"), "utf8");
  const footerVersion = /<span\b[^>]*\bdata-version\b[^>]*>\s*([^<]+?)\s*<\/span>/i.exec(html)?.[1]?.trim();
  assert.ok(footerVersion, "no visible footer version mark found in docs/index.html");
  const response = await handleBuild(new Request("https://live.test/build/api?action=health"), {
    env: {},
    fetch: async () => {
      throw new Error("health must not use the network");
    },
  });
  assert.equal(response.status, 200);
  const health = await response.json();
  assert.equal(health.ok, true);
  assert.equal(health.version, footerVersion);
  assert.equal(health.version, BUILD_VERSION);
  assert.equal(health.version, UPLIFT_VERSION);
  assert.equal(health.version, version);
});

test("config, service worker and cache names embed the package.json version", async () => {
  const config = await readFile(path.join(docs, "assets/js/config.js"), "utf8");
  const sw = await readFile(path.join(docs, "sw.js"), "utf8");
  const configVersion = /export const VERSION = "([^"]+)"/.exec(config)?.[1];
  const swVersion = /const VERSION = "([^"]+)"/.exec(sw)?.[1];
  assert.equal(configVersion, version, "docs/assets/js/config.js VERSION must match package.json");
  assert.equal(swVersion, version, "docs/sw.js VERSION must match package.json");

  const cacheExpr = /const CACHE = (.+?);/.exec(sw)?.[1]?.trim();
  assert.ok(cacheExpr, "docs/sw.js needs a CACHE name");
  const prefix = /const CACHE_PREFIX = "([^"]+)"/.exec(sw)?.[1] || "";
  const cacheName = cacheExpr
    .replace(/^[`"']|[`"']$/g, "")
    .replace(/\$\{VERSION\}/g, swVersion || "")
    .replace(/\$\{CACHE_PREFIX\}/g, prefix);
  assert.ok(
    cacheName.startsWith(`uplift-${version}-`),
    `docs/sw.js CACHE "${cacheName}" must embed package.json version ${version}`,
  );

  const literalCaches = [];
  for (const file of [path.join(docs, "sw.js"), ...jsFiles]) {
    const source = await readFile(file, "utf8");
    for (const match of source.matchAll(/caches\.open\(\s*["']([^"']+)["']\s*\)/g)) {
      const name = match[1];
      if (/\d+\.\d+\.\d+/.test(name) && !name.includes(version)) {
        literalCaches.push(`${path.relative(root, file)}: ${name}`);
      }
    }
  }
  assert.deepEqual(
    literalCaches,
    [],
    `cache names must embed package.json version ${version}:\n${literalCaches.join("\n")}`,
  );
});

test("versioned assets never get immutable or long max-age cache headers", async () => {
  const upstreamCache = "public, max-age=0, must-revalidate";
  for (const pathname of ["/assets/css/uplift.min.css", "/assets/js/app.js"]) {
    const request = new Request(`https://example.test${pathname}?v=${version}`);
    const upstream = new Response("body", {
      headers: { "content-type": "text/plain", "cache-control": upstreamCache, etag: '"abc"' },
    });
    const response = versionedAsset(request, upstream);
    const cache = response.headers.get("cache-control") || "";
    assert.doesNotMatch(
      cache,
      /immutable/i,
      `worker/index.js must not add immutable to ?v= assets (${pathname}); keep ETag revalidation`,
    );
    for (const match of cache.matchAll(/(?:^|[,\s])(?:s-)?max-age\s*=\s*(\d+)/gi)) {
      assert.ok(
        Number(match[1]) <= 0,
        `worker/index.js must not add max-age=${match[1]} to ?v= assets (${pathname}); keep max-age=0`,
      );
    }
    assert.equal(response.headers.get("etag"), '"abc"', "versioned asset must keep its ETag");
  }

  const worker = await readFile(path.join(root, "worker/index.js"), "utf8");
  const assetFn = /export function versionedAsset[\s\S]*?\n}/.exec(worker)?.[0];
  assert.ok(assetFn, "worker/index.js must keep versionedAsset");
  assert.doesNotMatch(
    assetFn,
    /immutable/i,
    "worker/index.js versionedAsset must not set immutable on ?v= assets",
  );
  for (const match of assetFn.matchAll(/(?:s-)?max-age\s*=\s*(\d+)/gi)) {
    assert.ok(
      Number(match[1]) <= 0,
      `worker/index.js versionedAsset must not set max-age=${match[1]} on ?v= assets`,
    );
  }

  // Catch a new cache header added near any /assets/ or ?v= asset branch.
  const lines = worker.split("\n");
  const assetCacheProblems = [];
  for (let index = 0; index < lines.length; index += 1) {
    const window = lines.slice(Math.max(0, index - 3), index + 4).join("\n");
    if (!/\/assets\/|searchParams\.get\("v"\)/.test(window)) continue;
    if (/immutable/i.test(window)) assetCacheProblems.push(`worker/index.js near line ${index + 1}: immutable`);
    for (const match of window.matchAll(/(?:s-)?max-age\s*=\s*(\d+)/gi)) {
      if (Number(match[1]) > 0) {
        assetCacheProblems.push(`worker/index.js near line ${index + 1}: max-age=${match[1]}`);
      }
    }
  }
  assert.deepEqual(
    assetCacheProblems,
    [],
    `worker/index.js must not set immutable or max-age above 0 for ?v= assets:\n${assetCacheProblems.join("\n")}`,
  );

  const deployConfigs = [
    "vercel.json",
    "_headers",
    "docs/_headers",
    "netlify.toml",
    "wrangler.toml",
    "static.json",
  ];
  const deployProblems = [];
  for (const rel of deployConfigs) {
    const file = path.join(root, rel);
    if (!(await exists(file))) continue;
    const text = await readFile(file, "utf8");
    const rows = text.split("\n");
    for (let index = 0; index < rows.length; index += 1) {
      if (!/assets/i.test(rows[index])) continue;
      const block = rows.slice(index, index + 8).join("\n");
      if (/immutable/i.test(block)) deployProblems.push(`${rel} near line ${index + 1}: immutable`);
      for (const match of block.matchAll(/(?:s-)?max-age\s*=\s*(\d+)/gi)) {
        if (Number(match[1]) > 0) {
          deployProblems.push(`${rel} near line ${index + 1}: max-age=${match[1]}`);
        }
      }
      if (/[?&]v=/.test(block) && /(?:immutable|max-age\s*=\s*[1-9])/i.test(block)) {
        deployProblems.push(`${rel} near line ${index + 1}: long cache on ?v= asset`);
      }
    }
  }
  assert.deepEqual(
    deployProblems,
    [],
    `deploy config must not give ?v= assets immutable or max-age above 0:\n${deployProblems.join("\n")}`,
  );
});
