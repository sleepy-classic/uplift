// Uplift — real browser performance check on a slow phone profile.
// Usage: node perf/measure.mjs --out perf/before/frontend.json --runs 3
// Measures home, pricing, build and result at 390x844 with 4x CPU throttling:
// first contentful paint, total blocking time and frame times during a scroll.
import http from "node:http";
import path from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { analyzeHtml } from "../shared/audit.js";

const ROOT = process.cwd();
const DOCS = path.join(ROOT, "docs");
const FIX = path.join(ROOT, ".tmp/phone-pass");
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const OUT = arg("out", "perf/before/frontend.json");
const RUNS = Number(arg("runs", "3"));
const CPU = Number(arg("cpu", "4"));
const PAGES = arg("pages", "home,pricing,build,result").split(",").map((name) => name.trim()).filter(Boolean);

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webp": "image/webp",
  ".avif": "image/avif", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".ico": "image/x-icon",
};
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z1n0AAAAASUVORK5CYII=", "base64");
const rawAnalyze = JSON.parse(await readFile(path.join(FIX, "analyze-bakery.json"), "utf8"));
const fresh = await analyzeHtml(rawAnalyze.html, rawAnalyze.finalUrl || rawAnalyze.url);
const ANALYZE_FIXTURE = {
  ...rawAnalyze,
  ...fresh,
  ok: true,
  html: rawAnalyze.html,
  styles: rawAnalyze.styles,
  features: rawAnalyze.features,
  cached: false,
};

const server = http.createServer(async (req, res) => {
  try {
    const raw = new URL(req.url || "/", "http://127.0.0.1");
    let p = decodeURIComponent(raw.pathname);
    if (p.startsWith("/build/api")) {
      res.writeHead(401, { "content-type": "application/json" });
      return res.end(JSON.stringify({ ok: false, error: { code: "BUILD", message: "This browser has no saved build." } }));
    }
    if (p.startsWith("/publish/api")) {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ ok: true, sites: [] }));
    }
    if (p === "/pricing") p = "/pricing.html";
    if (p === "/build") p = "/build.html";
    if (p === "/result") p = "/result.html";
    if (p === "/account") p = "/account.html";
    if (p === "/wall") p = "/wall.html";
    if (p === "/numbers") p = "/numbers.html";
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(DOCS, p);
    if (!file.startsWith(DOCS)) throw new Error("bad path");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const PORT = server.address().port;
const ORIGIN = `http://127.0.0.1:${PORT}`;

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

async function mockSupabase(context) {
  await context.route("https://lwxtgbleoysggleccprd.supabase.co/**", async (route) => {
    const url = new URL(route.request().url());
    const json = (body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (url.pathname.endsWith("/functions/v1/upl-analyze")) return json(ANALYZE_FIXTURE);
    if (url.pathname.endsWith("/functions/v1/upl-config")) return json({ ok: true, config: {} });
    if (url.pathname.endsWith("/functions/v1/upl-stats")) {
      return json({ ok: true, checks: { total: 128 }, upgrades: { total: 74 }, published: { total: 12 }, avgScoreBefore: 58, avgScoreAfter: 93, updatedAt: "2026-12-16T09:30:00Z" });
    }
    if (url.pathname.endsWith("/functions/v1/upl-wall")) return json({ ok: true, sites: [] });
    if (url.pathname.endsWith("/auth/v1/settings")) return json({ external: { email: true, github: false } });
    if (url.pathname.includes("/auth/v1/")) return json({ ok: false }, 401);
    if (url.pathname.includes("/rest/v1/")) return json([]);
    return json({ ok: true });
  });
}

const PAGE_PATHS = {
  home: "/",
  pricing: "/pricing?lang=en",
  build: "/build?lang=en",
  result: "/result?lang=en#u=https%3A%2F%2Fbakeryonthewater.co.uk%2F",
};

async function measurePage(name, run) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "en-GB",
    serviceWorkers: "block",
  });
  await mockSupabase(context);
  await context.addInitScript(() => {
    const perf = { longtasks: [], frames: [], recording: false, last: 0 };
    window.__perf = perf;
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) perf.longtasks.push({ start: entry.startTime, duration: entry.duration });
      }).observe({ type: "longtask", buffered: true });
    } catch {}
    const frame = (now) => {
      if (perf.recording) {
        if (perf.last) perf.frames.push(now - perf.last);
        perf.last = now;
        requestAnimationFrame(frame);
      }
    };
    perf.startFrames = () => {
      perf.frames = [];
      perf.last = 0;
      perf.recording = true;
      requestAnimationFrame(frame);
    };
    perf.stopFrames = () => {
      perf.recording = false;
    };
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });

  const started = Date.now();
  await page.goto(`${ORIGIN}${PAGE_PATHS[name]}`, { waitUntil: "load", timeout: 60000 });
  if (name === "result") {
    await page.waitForSelector("[data-result]:not([hidden])", { timeout: 25000 }).catch(() => {});
  }
  await page.waitForTimeout(2600);

  // Scroll the whole page twice with real wheel input while frames are recorded.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    window.__perf.startFrames();
  });
  const height = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
  const maxY = Math.max(0, height - 844);
  const steps = Math.min(90, Math.max(48, Math.ceil(maxY / 90)));
  const delta = Math.max(70, Math.ceil(maxY / steps));
  for (let i = 0; i < steps; i += 1) {
    await page.mouse.wheel(0, delta);
    await page.waitForTimeout(12);
  }
  await page.waitForTimeout(500);
  const result = await page.evaluate(({ maxY }) => {
    window.__perf.stopFrames();
    const paint = performance.getEntriesByType("paint");
    const fcp = paint.find((entry) => entry.name === "first-contentful-paint")?.startTime ?? null;
    const now = performance.now();
    const tasks = window.__perf.longtasks || [];
    const blocking = tasks.filter((task) => fcp === null || task.start >= fcp);
    const tbt = blocking.reduce((sum, task) => sum + Math.max(0, task.duration - 50), 0);
    const frames = window.__perf.frames.slice().sort((a, b) => a - b);
    const avg = frames.length ? frames.reduce((sum, value) => sum + value, 0) / frames.length : 0;
    const p95 = frames.length ? frames[Math.floor(frames.length * 0.95)] : 0;
    const jank = frames.filter((value) => value > 50).length;
    return {
      fcpMs: fcp === null ? null : Math.round(fcp),
      tbtMs: Math.round(tbt),
      longTasks: blocking.length,
      maxLongTaskMs: Math.round(Math.max(0, ...blocking.map((task) => task.duration))),
      scroll: {
        frames: frames.length,
        avgFrameMs: Number(avg.toFixed(1)),
        p95FrameMs: Number(p95.toFixed(1)),
        maxFrameMs: Number(Math.max(0, ...frames).toFixed(1)),
        fps: avg ? Number((1000 / avg).toFixed(1)) : 0,
        jankFrames: jank,
        scrollHeight: Math.round(maxY + 844),
      },
      loadMs: Math.round(now),
    };
  }, { maxY });
  await context.close();
  return { page: name, run, ...result, wallMs: Date.now() - started };
}

let previous = { runs: [] };
try { previous = JSON.parse(await readFile(path.join(ROOT, OUT), "utf8")); } catch {}
const results = (previous.runs || []).filter((row) => !PAGES.includes(row.page));
for (const name of PAGES) {
  for (let run = 1; run <= RUNS; run += 1) {
    const row = await measurePage(name, run);
    results.push(row);
    console.log(`${name} run ${run}: FCP ${row.fcpMs} ms · TBT ${row.tbtMs} ms · avg frame ${row.scroll.avgFrameMs} ms · p95 ${row.scroll.p95FrameMs} ms · jank ${row.scroll.jankFrames}`);
  }
}

const median = (values) => {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (!sorted.length) return null;
  return sorted[Math.floor(sorted.length / 2)];
};
const summary = {};
for (const name of Object.keys(PAGE_PATHS)) {
  if (!PAGES.includes(name)) continue;
  const rows = results.filter((row) => row.page === name);
  if (!rows.length) continue;
  summary[name] = {
    fcpMs: median(rows.map((row) => row.fcpMs)),
    tbtMs: median(rows.map((row) => row.tbtMs)),
    maxLongTaskMs: median(rows.map((row) => row.maxLongTaskMs)),
    avgFrameMs: median(rows.map((row) => row.scroll.avgFrameMs)),
    p95FrameMs: median(rows.map((row) => row.scroll.p95FrameMs)),
    fps: median(rows.map((row) => row.scroll.fps)),
    jankFrames: median(rows.map((row) => row.scroll.jankFrames)),
    scrollHeight: median(rows.map((row) => row.scroll.scrollHeight)),
  };
}
const mergedSummary = { ...(previous.summary || {}), ...summary };
const payload = {
  capturedAt: new Date().toISOString(),
  profile: { viewport: "390x844", deviceScaleFactor: 2, cpuThrottle: `${CPU}x`, browser: "Chromium headless shell", runs: RUNS },
  summary: mergedSummary,
  runs: results.sort((a, b) => Object.keys(PAGE_PATHS).indexOf(a.page) - Object.keys(PAGE_PATHS).indexOf(b.page) || a.run - b.run),
};
await mkdir(path.dirname(path.join(ROOT, OUT)), { recursive: true });
await writeFile(path.join(ROOT, OUT), JSON.stringify(payload, null, 2));
console.log(`\nSaved ${OUT}`);
for (const [name, row] of Object.entries(mergedSummary)) {
  console.log(`${name}: FCP ${row.fcpMs} ms · TBT ${row.tbtMs} ms · avg frame ${row.avgFrameMs} ms · p95 ${row.p95FrameMs} ms · ${row.fps} fps · jank ${row.jankFrames}`);
}
await browser.close();
server.close();
