// Uplift — faster builds: parallel model calls, shared caches, parallel
// stylesheet reads and streamed progress. Every speedup keeps the old API.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { upgradeWithAi, clearUpgradeCache } from "../shared/ai.js";
import { buildUpgradeReport, clearStyleCache, inlinePageStyles } from "../shared/upgrade.js";
import { handleBuild, createSite } from "../shared/build.js";

const HTML = `<!doctype html><html lang="en"><head><title>Bakery on the Water — fresh bread in Leipzig</title><meta name="description" content="Fresh bread, rolls and cake from our bakery in Leipzig. Open Monday to Saturday with warm service."></head><body><header><h1>Bakery on the Water</h1><nav><a href="/services">Bread</a><a href="/contact">Contact</a></nav></header><main><h2>Our bread</h2><p>We bake sourdough, rolls and cake every morning from regional flour in Leipzig.</p><p>Sourdough loaf 4.50 €</p><p>Rolls 0.80 €</p><h2>Opening hours</h2><p>Mon–Fri 06:30–18:00</p><p>Sat 07:00–13:00</p><h2>Find us</h2><p>Lindenstraße 14, 04105 Leipzig</p><p>Call us on +49 341 555 1234 or write to hello@bakery.example.</p><img src="/bread.jpg" alt="Fresh bread" width="800" height="600"><a href="tel:+493415551234">+49 341 555 1234</a><a href="mailto:hello@bakery.example">hello@bakery.example</a></main></body></html>`;
const URL_BASE = "https://bakery.example/";
const WRITE_PAGE = buildUpgradeReport({ html: HTML, url: URL_BASE }).html;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("sections and the page write run at the same time", async () => {
  clearUpgradeCache();
  let active = 0;
  let maxActive = 0;
  const kinds = [];
  const result = await upgradeWithAi({
    html: HTML,
    url: `${URL_BASE}?parallel=1`,
    finalUrl: `${URL_BASE}?parallel=1`,
    callModel: async (_prompt, meta) => {
      kinds.push(meta.kind);
      active += 1;
      maxActive = Math.max(maxActive, active);
      try {
        if (meta.kind === "sections") {
          await sleep(80);
          return JSON.stringify({ sections: [] });
        }
        await sleep(25);
        return WRITE_PAGE;
      } finally {
        active -= 1;
      }
    },
  });
  assert.equal(maxActive, 2, "both model calls are in flight together");
  assert.deepEqual(kinds.sort(), ["sections", "write"]);
  assert.equal(result.mode, "ai");
  assert.equal(result.repairs, 0);
  assert.equal(result.calls, 1, "the reported write calls stay the same");
});

test("progress events report the real stages", async () => {
  const events = [];
  const result = await upgradeWithAi({
    html: HTML,
    url: `${URL_BASE}?progress=1`,
    callModel: async (_prompt, meta) => (meta.kind === "sections" ? JSON.stringify({ sections: [] }) : WRITE_PAGE),
    onProgress: (event) => events.push(`${event.stage}:${event.status}`),
  });
  assert.equal(result.mode, "ai");
  assert.ok(events.includes("prepare:start"));
  assert.ok(events.includes("write:start"));
  assert.ok(events.includes("write:done"));
  assert.ok(events.includes("done:done"));
});

test("the prepared page cache stays correct for a different page", async () => {
  clearUpgradeCache();
  const callModel = async (_prompt, meta) => (meta.kind === "sections" ? JSON.stringify({ sections: [] }) : WRITE_PAGE);
  const first = await upgradeWithAi({ html: HTML, url: URL_BASE, callModel });
  const second = await upgradeWithAi({ html: HTML, url: URL_BASE, callModel });
  assert.equal(second.scoreBefore, first.scoreBefore);
  assert.equal(second.scoreAfter, first.scoreAfter);

  const other = HTML.replace(/Bakery on the Water/g, "Stonehouse Bakery").replace(/04105 Leipzig/, "04109 Dresden");
  const third = await upgradeWithAi({ html: other, url: URL_BASE, callModel });
  assert.match(third.html, /Stonehouse Bakery/);
  assert.doesNotMatch(third.html, /04105 Leipzig/);
});

test("stylesheets load in parallel, keep tag order and stay cached", async () => {
  clearStyleCache();
  let fetches = 0;
  const server = http.createServer((req, res) => {
    fetches += 1;
    setTimeout(() => {
      res.writeHead(200, { "content-type": "text/css" });
      res.end(`/* ${req.url} */ .${String(req.url).replace(/\W/g, "")}{color:#111}`);
    }, 110);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const html = `<!doctype html><html><head><link rel="stylesheet" href="/a.css"><link rel="stylesheet" href="/b.css"><link rel="stylesheet" href="/c.css"><link rel="stylesheet" href="https://other.example/x.css"></head><body></body></html>`;
  try {
    const started = performance.now();
    const out = await inlinePageStyles(html, `${origin}/`, fetch, { cache: true, timeoutMs: 2000 });
    const elapsed = performance.now() - started;
    assert.ok(elapsed < 320, `three 110 ms sheets must overlap, took ${Math.round(elapsed)} ms`);
    assert.equal(fetches, 3, "only the three same-origin sheets are fetched");
    assert.ok(out.includes("/* /a.css */"));
    assert.ok(out.includes("/* /b.css */"));
    assert.ok(out.includes("/* /c.css */"));
    assert.ok(out.indexOf("/* /a.css */") < out.indexOf("/* /b.css */"));
    assert.ok(out.indexOf("/* /b.css */") < out.indexOf("/* /c.css */"));
    const styleBlock = out.match(/<style data-uplift-source>([\s\S]*?)<\/style>/)?.[1] || "";
    assert.doesNotMatch(styleBlock, /other\.example/);

    const cached = await inlinePageStyles(html, `${origin}/`, fetch, { cache: true, timeoutMs: 2000 });
    assert.equal(fetches, 3, "the second call uses the cached CSS");
    assert.equal(cached, out);

    clearStyleCache();
    await inlinePageStyles(html, `${origin}/`, fetch, { cache: false, timeoutMs: 2000 });
    assert.equal(fetches, 6, "cache:false reads fresh sheets");
  } finally {
    server.close();
  }
});

function buildBackend() {
  const store = { rows: [] };
  let sequence = 0;
  const json = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(String(input));
    const method = (init.method || "GET").toUpperCase();
    if (url.pathname.endsWith("/auth/v1/user")) return json({ id: "owner-1" });
    if (url.pathname.endsWith("/rest/v1/upl_settings")) return json([{ free_site_limit: 5 }]);
    if (url.pathname.endsWith("/rest/v1/upl_builds")) {
      if (method === "POST") {
        sequence += 1;
        const row = { id: `build-${sequence}`, created_at: new Date().toISOString(), ...JSON.parse(init.body || "{}") };
        store.rows.push(row);
        return json([row], 201);
      }
      if (method === "DELETE") return new Response("", { status: 200 });
      return json(store.rows);
    }
    return new Response("not found", { status: 404 });
  };
  return { store, fetchImpl };
}

test("the builder streams real progress and still returns the same build", async () => {
  const db = buildBackend();
  const ENV = { SUPABASE_URL: "https://project.test", SUPABASE_SERVICE_ROLE_KEY: "service", SUPABASE_ANON_KEY: "anon" };
  const request = new Request("https://project.test/functions/v1/upl-build?action=build", {
    method: "POST",
    headers: { origin: "https://uplift-nro00c.freebuff.site", "x-forwarded-for": "203.0.113.7", "content-type": "application/json" },
    body: JSON.stringify({ brief: "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders", style: "brand", language: "en", stream: true }),
  });
  const response = await handleBuild(request, { env: ENV, fetch: db.fetchImpl });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") || "", /application\/x-ndjson/);
  const lines = (await response.text()).trim().split("\n").map((line) => JSON.parse(line));
  assert.ok(lines.some((line) => line.type === "progress" && line.stage === "copy" && line.status === "start"));
  assert.ok(lines.some((line) => line.type === "progress" && line.stage === "render" && line.status === "done"));
  assert.ok(lines.some((line) => line.type === "progress" && line.stage === "save" && line.status === "done"));
  const done = lines.find((line) => line.type === "done");
  assert.ok(done?.payload?.ok);
  assert.equal(done.payload.build.score, 100);
  assert.match(done.payload.build.files["index.html"], /<title>/);
  assert.ok(done.payload.buildKey, "a signed-out build still gets its key");
  assert.equal(db.store.rows.length, 1);
});

test("the JSON build path and its failures stay unchanged", async () => {
  const db = buildBackend();
  const ENV = { SUPABASE_URL: "https://project.test", SUPABASE_SERVICE_ROLE_KEY: "service", SUPABASE_ANON_KEY: "anon" };
  const request = (body) => new Request("https://project.test/functions/v1/upl-build?action=build", {
    method: "POST",
    headers: { origin: "https://uplift-nro00c.freebuff.site", "x-forwarded-for": "203.0.113.8", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const ok = await handleBuild(request({ brief: "a bakery in Leipzig, dark bread, open 6:30 to 18:00", style: "brand", language: "en" }), { env: ENV, fetch: db.fetchImpl });
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get("content-type") || "", /application\/json/);
  assert.equal((await ok.json()).ok, true);
  const bad = await handleBuild(request({ brief: "short", style: "brand", language: "en" }), { env: ENV, fetch: db.fetchImpl });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, "BRIEF");
});

test("the streaming build and upgrade handlers exist and the job view has progress", async () => {
  const upgrade = await readFile(path.resolve("supabase/functions/upl-upgrade/handler.ts"), "utf8");
  assert.match(upgrade, /return streamUpgrade\(body\)/);
  assert.match(upgrade, /type: "progress"/);
  assert.match(upgrade, /inlinePageStyles\(html, base, fetch, \{ cache: true \}\)/);
  assert.match(upgrade, /beforeAnalysis: before/);

  const build = await readFile(path.resolve("shared/build.js"), "utf8");
  assert.match(build, /function streamBuild\(/);
  assert.match(build, /application\/x-ndjson/);
  assert.match(build, /performBuild\(context\)/);

  const source = await readFile(new URL("../supabase/functions/upl-upgrade-job/index.ts", import.meta.url), "utf8");
  assert.equal(/^\s*import\s/m.test(source), false, "the job function still deploys alone");
  const dir = await mkdtemp(path.join(tmpdir(), "upl-job-speed-"));
  const copy = path.join(dir, "job.mjs");
  await writeFile(copy, source);
  const job = await import(copy);
  const view = job.jobView({ id: "a", status: "running", steps: { read: "done", write: "pending" } });
  assert.equal(view.progress.percent, 45);
  assert.equal(view.progress.stage, "write");
  assert.equal(job.jobView({ id: "a", status: "done", steps: { read: "done", write: "done" } }).progress.percent, 100);
});

test("a generated site is still complete after the build refactor", () => {
  const site = createSite({ brief: "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders", style: "brand", language: "en" });
  assert.equal(site.score, 100);
  assert.equal(Object.keys(site.pages).length, 7);
});
