// Uplift — keep ordinary static pages out of the Worker first path.
// Cloudflare Workers Free counts every request that runs the Worker toward the
// daily limit. An all-path run_worker_first rule would also turn an over-limit
// day into HTTP 429 for plain HTML, CSS and JS that could be served directly.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const read = (rel) => readFile(path.join(root, rel), "utf8");
const exists = async (rel) => {
  try {
    await readFile(path.join(root, rel));
    return true;
  } catch {
    return false;
  }
};

const STATIC_SAMPLES = [
  "/",
  "/index.html",
  "/germany.html",
  "/result.html",
  "/best.html",
  "/assets/css/uplift.min.css",
  "/assets/js/pages/result.min.js",
];

const WORKER_FIRST_KEYS = /^(?:run_worker_first|runWorkerFirst|worker_first|workerFirst)$/i;

function stripJsonComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function parseConfig(rel, text) {
  if (rel.endsWith(".json") || rel.endsWith(".jsonc")) {
    return JSON.parse(stripJsonComments(text));
  }
  if (rel.endsWith(".toml")) {
    const config = {};
    const match = text.match(/^\s*run_worker_first\s*=\s*(.+?)\s*$/m);
    if (match) {
      const raw = match[1];
      if (/^(true|false)$/.test(raw)) config.run_worker_first = raw === "true";
      else if (raw.startsWith("[")) config.run_worker_first = [...raw.matchAll(/"([^"]+)"|'([^']+)'/g)].map((m) => m[1] || m[2]);
      else if (/^["']/.test(raw)) config.run_worker_first = raw.replace(/^["']|["']$/g, "");
      else config.run_worker_first = raw;
    }
    return config;
  }
  return {};
}

function collectWorkerFirstEntries(value, trail = [], found = []) {
  if (!value || typeof value !== "object") return found;
  for (const [key, child] of Object.entries(value)) {
    if (WORKER_FIRST_KEYS.test(key)) found.push({ trail: [...trail, key].join("."), value: child });
    else if (Array.isArray(child)) child.forEach((item, index) => collectWorkerFirstEntries(item, [...trail, `${key}[${index}]`], found));
    else collectWorkerFirstEntries(child, [...trail, key], found);
  }
  return found;
}

function globToRegExp(glob) {
  const escaped = glob.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*");
  return new RegExp(`^${escaped}$`);
}

function coversAllPaths(pattern) {
  if (typeof pattern !== "string") return true;
  const trimmed = pattern.trim();
  if (!trimmed || trimmed === "/" || trimmed === "*" || trimmed === "**") return true;
  return STATIC_SAMPLES.some((sample) => globToRegExp(trimmed).test(sample) || globToRegExp(trimmed).test(sample.replace(/^\//, "")));
}

test("the deploy config does not run the Worker first on all static paths", async () => {
  const configs = [];
  for (const rel of ["site.manifest.json", "wrangler.json", "wrangler.jsonc", "wrangler.toml"]) {
    if (await exists(rel)) configs.push({ rel, text: await read(rel) });
  }
  assert.ok(configs.some(({ rel }) => rel === "site.manifest.json"), "site.manifest.json is the deploy config");

  const manifest = JSON.parse(await read("site.manifest.json"));
  assert.equal(manifest.entrypoint, "worker/index.js");
  assert.equal(manifest.assetsDirectory, "docs");
  assert.equal(manifest.spa, false);

  for (const { rel, text } of configs) {
    const parsed = parseConfig(rel, text);
    const entries = collectWorkerFirstEntries(parsed);
    for (const { trail, value } of entries) {
      if (value === true) assert.fail(`${rel} ${trail} is true, which runs the Worker first on every path`);
      if (Array.isArray(value)) {
        assert.ok(value.length > 0, `${rel} ${trail} must not be an empty worker-first list`);
        for (const pattern of value) {
          assert.equal(coversAllPaths(pattern), false, `${rel} ${trail} pattern ${JSON.stringify(pattern)} covers ordinary static assets`);
        }
      } else if (value !== false && value !== undefined && value !== null) {
        assert.equal(coversAllPaths(value), false, `${rel} ${trail} value ${JSON.stringify(value)} covers ordinary static assets`);
      }
    }
  }
});

test("the Worker script still hands ordinary file requests to static assets", async () => {
  const worker = await read("worker/index.js");
  assert.match(worker, /export default\s*\{[\s\S]*async fetch\(request, env\)/);
  assert.match(worker, /env\.ASSETS\.fetch\(request\)/);
  assert.doesNotMatch(worker, /run_worker_first\s*[:=]\s*true/);
});

