// Uplift — deterministic server-side build benchmark.
// Same fixture, same simulated model latency, before and after.
// Usage: node perf/build-bench.mjs --out perf/before/build.json
import http from "node:http";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { upgradeWithAi } from "../shared/ai.js";
import { buildUpgradeReport } from "../shared/upgrade.js";
import * as upgradeModule from "../shared/upgrade.js";
import { handleBuild } from "../shared/build.js";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const OUT = arg("out", "perf/before/build.json");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const HTML = `<!doctype html><html lang="en"><head><title>Bakery on the Water — fresh bread in Leipzig</title><meta name="description" content="Fresh bread, rolls and cake from our bakery in Leipzig. Open Monday to Saturday with warm service."></head><body><header><h1>Bakery on the Water</h1><nav><a href="/services">Bread</a><a href="/contact">Contact</a></nav></header><main><h2>Our bread</h2><p>We bake sourdough, rolls and cake every morning from regional flour in Leipzig.</p><p>Sourdough loaf 4.50 €</p><p>Rolls 0.80 €</p><h2>Opening hours</h2><p>Mon–Fri 06:30–18:00</p><p>Sat 07:00–13:00</p><h2>Find us</h2><p>Lindenstraße 14, 04105 Leipzig</p><p>Call us on +49 341 555 1234 or write to hello@bakery.example.</p><img src="/bread.jpg" alt="Fresh bread" width="800" height="600"><a href="tel:+493415551234">+49 341 555 1234</a><a href="mailto:hello@bakery.example">hello@bakery.example</a></main></body></html>`;
const URL_BASE = "https://bakery.example/";
const RULES_PAGE = buildUpgradeReport({ html: HTML, url: URL_BASE }).html;

function mockModel({ sectionsMs = 600, writeMs = 900 } = {}) {
  const stats = { calls: 0, kinds: { sections: 0, write: 0, repair: 0 }, active: 0, maxActive: 0 };
  const callModel = async (_prompt, meta) => {
    stats.calls += 1;
    stats.kinds[meta.kind] = (stats.kinds[meta.kind] || 0) + 1;
    stats.active += 1;
    stats.maxActive = Math.max(stats.maxActive, stats.active);
    try {
      if (meta.kind === "sections") {
        await sleep(sectionsMs);
        return JSON.stringify({ sections: [] });
      }
      if (meta.kind === "write") {
        await sleep(writeMs);
        return RULES_PAGE;
      }
      await sleep(50);
      return JSON.stringify({ html: "<p>No change.</p>" });
    } finally {
      stats.active -= 1;
    }
  };
  return { callModel, stats };
}

async function measureUpgrade() {
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    const model = mockModel();
    const url = `${URL_BASE}?run=${i + 1}`;
    const started = performance.now();
    const result = await upgradeWithAi({ html: HTML, url, finalUrl: url, style: "brand", callModel: model.callModel });
    const ms = performance.now() - started;
    runs.push({
      ms: Math.round(ms),
      mode: result.mode,
      repairs: result.repairs,
      reportedCalls: result.calls,
      modelCalls: model.stats.calls,
      modelKinds: model.stats.kinds,
      maxParallelModelCalls: model.stats.maxActive,
    });
  }
  return runs;
}

async function measureCpuReuse() {
  const url = `${URL_BASE}?reuse=1`;
  const model = mockModel({ sectionsMs: 0, writeMs: 0 });
  const times = [];
  for (let i = 0; i < 6; i += 1) {
    const started = performance.now();
    await upgradeWithAi({ html: HTML, url, finalUrl: url, style: "brand", callModel: model.callModel });
    times.push(Number((performance.now() - started).toFixed(2)));
  }
  return { firstMs: times[0], warmMedianMs: [...times.slice(1)].sort((a, b) => a - b)[2], times, modelCalls: model.stats.calls };
}

// Baseline replica of the old sequential stylesheet fetch in upl-upgrade handler.
async function sequentialStyles(html, base, fetchImpl = fetch) {
  let css = "";
  let count = 0;
  const origin = new URL(base).origin;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const href = /href\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (!href || !/stylesheet/i.test(tag)) continue;
    let url;
    try {
      url = new URL(href, base);
    } catch {
      continue;
    }
    if (url.origin !== origin) continue;
    count += 1;
    if (count > 3) break;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetchImpl(url.toString(), { signal: controller.signal });
      if (response.ok) css += `\n${(await response.text()).slice(0, 300_000)}`;
    } catch {
      /* silent */
    } finally {
      clearTimeout(timer);
    }
  }
  return css;
}

async function measureStyles() {
  const server = http.createServer((req, res) => {
    setTimeout(() => {
      res.writeHead(200, { "content-type": "text/css" });
      res.end(`/* ${req.url} */ body{color:#111}`);
    }, 200);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const html = `<!doctype html><html><head><link rel="stylesheet" href="/a.css"><link rel="stylesheet" href="/b.css"><link rel="stylesheet" href="/c.css"></head><body></body></html>`;
  const base = `${origin}/`;
  const actual = typeof upgradeModule.inlinePageStyles === "function" ? upgradeModule.inlinePageStyles : null;
  const run = async (fn, cache) => {
    const started = performance.now();
    const out = await fn(html, base, fetch, cache ? { cache: true } : {});
    return { ms: Math.round(performance.now() - started), cssLength: String(out || "").length };
  };
  const seq = await run(sequentialStyles);
  const first = actual ? await run(actual, false) : null;
  const cached = actual ? await run(actual, false) : null;
  server.close();
  return { sequentialMs: seq.ms, parallelMs: first?.ms ?? null, cachedRepeatMs: cached?.ms ?? null, cssLength: first?.cssLength ?? seq.cssLength };
}

async function measureBuild() {
  const store = { rows: [], waitlist: [] };
  let sequence = 0;
  const json = (payload, status = 200, headers = {}) => new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json", ...headers } });
  let dbCalls = 0;
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(String(input));
    const method = (init.method || "GET").toUpperCase();
    if (url.hostname.includes("generativelanguage.googleapis.com")) {
      await sleep(500);
      return json({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ headline: "Fresh bread in Leipzig", lede: "A warm bakery in Leipzig with dark bread every morning, open 6:30 to 18:00 and ready for your pre-order." }) }] } }],
      });
    }
    dbCalls += 1;
    await sleep(60);
    if (url.pathname.endsWith("/auth/v1/user")) return json({ id: "owner-1" });
    if (url.pathname.endsWith("/rest/v1/upl_settings")) return json([{ free_site_limit: 5 }]);
    if (url.pathname.endsWith("/rest/v1/upl_stats_events") || url.pathname.includes("/rest/v1/")) {
      if (url.pathname.endsWith("/rest/v1/upl_builds")) {
        if (method === "POST") {
          const body = init.body ? JSON.parse(init.body) : {};
          sequence += 1;
          const row = { id: `build-${sequence}`, created_at: new Date().toISOString(), ...body };
          store.rows.push(row);
          return json([row], 201);
        }
        if (method === "DELETE") return new Response("", { status: 200 });
        return json([]);
      }
      return json([]);
    }
    return new Response("not found", { status: 404 });
  };
  const ENV = { SUPABASE_URL: "https://project.test", SUPABASE_SERVICE_ROLE_KEY: "service", SUPABASE_ANON_KEY: "anon", GEMINI_API_KEY: "test-key", GEMINI_MODEL: "gemini-3.5-flash-lite" };
  const request = new Request("https://project.test/functions/v1/upl-build?action=build", {
    method: "POST",
    headers: { origin: "https://uplift-nro00c.freebuff.site", "x-forwarded-for": "203.0.113.7", "content-type": "application/json" },
    body: JSON.stringify({ brief: "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders", style: "brand", language: "en" }),
  });
  const started = performance.now();
  const response = await handleBuild(request, { env: ENV, fetch: fetchImpl });
  const ms = Math.round(performance.now() - started);
  const payload = await response.json().catch(() => null);
  return { ms, status: response.status, ok: Boolean(payload?.ok), dbCalls, score: payload?.build?.score ?? null };
}

const result = {
  capturedAt: new Date().toISOString(),
  fixture: { url: URL_BASE, htmlBytes: Buffer.byteLength(HTML), modelLatencyMs: { sections: 600, write: 900, buildCopy: 500 }, dbLatencyMs: 60 },
  upgradeWithAi: await measureUpgrade(),
  cpuReuse: await measureCpuReuse(),
  styles: await measureStyles(),
  build: await measureBuild(),
};
await mkdir(path.dirname(path.join(ROOT, OUT)), { recursive: true });
await writeFile(path.join(ROOT, OUT), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
console.log(`Saved ${OUT}`);
