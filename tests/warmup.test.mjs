// Uplift — the build page warms the build function after first paint.
// One small health GET sends no user data and runs at most once per visitor
// per 10 minutes. The health route itself reads no database row.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { handleBuild, BUILD_VERSION } from "../shared/build.js";
import {
  WARM_INTERVAL_MS,
  WARM_LAST_KEY,
  WARM_SESSION_KEY,
  WARM_TIMEOUT_MS,
  resetWarmupForTests,
  shouldWarmBuild,
  warmBuild,
} from "../docs/assets/js/build-warmup.js";

const root = path.resolve(import.meta.dirname, "..");
const run = promisify(execFile);

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

function okResponse() {
  return new Response("", { status: 200, headers: { "content-type": "application/json" } });
}

test("the build health route answers 200 with a version and no database work", async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    throw new Error("the health route must not reach the network");
  };
  const response = await handleBuild(
    new Request("https://fn.test/functions/v1/upl-build?action=health"),
    { env: {}, fetch: fetchImpl },
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, version: BUILD_VERSION });
  assert.match(BUILD_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(calls, 0, "health must not touch the database or any fetch");
  assert.match(response.headers.get("content-type") || "", /application\/json/);
});

test("the warm-up fires once per page load and sends no user data", async () => {
  resetWarmupForTests();
  assert.equal(WARM_TIMEOUT_MS, 2000);
  const session = memoryStorage();
  const local = memoryStorage();
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return okResponse();
  };
  const first = await warmBuild({ fetchImpl, session, local, now: () => 1_700_000_000_000 });
  const second = await warmBuild({ fetchImpl, session, local, now: () => 1_700_000_000_000 });
  assert.equal(first.fired, true);
  assert.equal(second.fired, false);
  assert.equal(calls.length, 1, "one page load means one ping");
  assert.equal(calls[0].url, "/build/api?action=health");
  assert.equal(calls[0].init.method, "GET");
  assert.equal(calls[0].init.credentials, "omit");
  assert.equal(calls[0].init.cache, "no-store");
  assert.equal(calls[0].init.referrerPolicy, "no-referrer");
  assert.equal(calls[0].init.body, undefined);
  assert.equal(calls[0].init.headers, undefined);
  assert.doesNotMatch(calls[0].url, /brief|email|token|key|@|name=|user=/i);
  assert.equal(session.getItem(WARM_SESSION_KEY), "1");
  assert.equal(local.getItem(WARM_LAST_KEY), "1700000000000");
});

test("five page loads do not mean five pings and the 10 minute cap holds", async () => {
  resetWarmupForTests();
  const session = memoryStorage();
  const local = memoryStorage();
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return okResponse();
  };
  const base = 1_700_000_000_000;
  const first = await warmBuild({ fetchImpl, session, local, now: () => base });
  assert.equal(first.fired, true);
  assert.equal(calls, 1);

  for (let load = 1; load <= 4; load += 1) {
    resetWarmupForTests();
    const result = await warmBuild({ fetchImpl, session, local, now: () => base + load * 60_000 });
    assert.equal(result.fired, false, `page load ${load + 1} stays quiet`);
  }
  assert.equal(calls, 1, "five page loads in one session send one ping");

  // A new session shares the visitor cache entry and is still inside 10 minutes.
  resetWarmupForTests();
  let freshSession = memoryStorage();
  let result = await warmBuild({ fetchImpl, session: freshSession, local, now: () => base + 9 * 60_000 });
  assert.equal(result.fired, false);
  assert.equal(calls, 1);
  assert.equal(shouldWarmBuild({ session, local: memoryStorage(), now: base + 19 * 60_000 }), false, "the session flag still holds");

  // After 10 minutes a new session may ping once again.
  resetWarmupForTests();
  freshSession = memoryStorage();
  result = await warmBuild({ fetchImpl, session: freshSession, local, now: () => base + WARM_INTERVAL_MS });
  assert.equal(result.fired, true);
  assert.equal(calls, 2);
  assert.equal(local.getItem(WARM_LAST_KEY), String(base + WARM_INTERVAL_MS));

  // A session flag alone skips, even with no cache entry.
  resetWarmupForTests();
  calls = 0;
  const flagged = memoryStorage({ [WARM_SESSION_KEY]: "1" });
  result = await warmBuild({ fetchImpl, session: flagged, local: memoryStorage(), now: () => base + 20 * 60_000 });
  assert.equal(result.fired, false);
  assert.equal(calls, 0);
});

test("a slow or failed warm-up aborts or stays silent and never rejects", async () => {
  resetWarmupForTests();
  const slow = (url, init) => new Promise((resolve, reject) => {
    init.signal.addEventListener("abort", () => {
      const error = new Error("aborted");
      error.name = "AbortError";
      reject(error);
    });
  });
  const began = Date.now();
  const timedOut = await warmBuild({
    fetchImpl: slow,
    session: memoryStorage(),
    local: memoryStorage(),
    now: () => Date.now(),
    timeoutMs: 20,
  });
  assert.equal(timedOut.fired, true);
  assert.equal(timedOut.ok, false);
  assert.equal(timedOut.status, 0);
  assert.ok(Date.now() - began < 500, "the abort timer stops a slow warm-up");

  resetWarmupForTests();
  const offline = await warmBuild({
    fetchImpl: async () => {
      throw new Error("offline");
    },
    session: memoryStorage(),
    local: memoryStorage(),
    now: () => Date.now(),
  });
  assert.equal(offline.fired, true);
  assert.equal(offline.ok, false);
  assert.equal(offline.status, 0);
});

test("the build page starts the warm-up after paint and only from one place", async () => {
  const build = await readFile(path.join(root, "docs/assets/js/build.js"), "utf8");
  const warm = await readFile(path.join(root, "docs/assets/js/build-warmup.js"), "utf8");
  const config = await readFile(path.join(root, "docs/assets/js/config.js"), "utf8");
  assert.match(build, /import \{ startBuildWarmup \} from "\.\/build-warmup\.js\?v=\d+\.\d+\.\d+"/);
  assert.equal((build.match(/startBuildWarmup\(/g) || []).length, 1);
  assert.match(warm, /afterFirstPaint/);
  assert.match(warm, /credentials: "omit"/);
  assert.match(warm, /referrerPolicy: "no-referrer"/);
  assert.match(warm, /export const WARM_TIMEOUT_MS = 2000;/);
  assert.match(warm, /export const WARM_INTERVAL_MS = 10 \* 60 \* 1000;/);
  assert.match(warm, /let done = false;/);
  assert.match(config, /BUILD_HEALTH_ENDPOINT = `\$\{BUILD_ENDPOINT\}\?action=health`/);
  assert.doesNotMatch(build, /fetch\([^)]*action=health/, "the warm-up lives in its own module");
});

test("the outside keep-alive script calls the build health route", async () => {
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push({ method: req.method, url: req.url, cookie: req.headers.cookie || "", referer: req.headers.referer || "" });
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, version: BUILD_VERSION }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  try {
    const { stdout } = await run(process.execPath, ["scripts/keep-alive.mjs"], {
      cwd: root,
      env: { ...process.env, UPLIFT_KEEPALIVE_URL: `http://127.0.0.1:${port}/functions/v1/upl-build?action=health` },
    });
    assert.match(stdout, /keep-alive ok: HTTP 200/);
    assert.match(stdout, new RegExp(BUILD_VERSION.replace(/\./g, "\\.")));
    assert.equal(seen.length, 1);
    assert.equal(seen[0].method, "GET");
    assert.equal(seen[0].url, "/functions/v1/upl-build?action=health");
    assert.equal(seen[0].cookie, "");
    assert.equal(seen[0].referer, "");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("no function has a network, env or client call at module top level", async () => {
  const names = ["upl-build", "upl-upgrade", "upl-publish", "upl-mail", "upl-card", "upl-assistant"];
  for (const name of names) {
    const source = await readFile(path.join(root, `supabase/functions/${name}/index.ts`), "utf8");
    const topLevel = source
      .split("\n")
      .filter((line) => line && !/^\s/.test(line) && !/^\/\//.test(line))
      .join("\n");
    assert.doesNotMatch(topLevel, /\bfetch\s*\(/, `${name} has a top-level fetch`);
    assert.doesNotMatch(topLevel, /\bDeno\.env\b/, `${name} reads config at the top level`);
    assert.doesNotMatch(topLevel, /\bcreateClient\s*\(/, `${name} builds a client at the top level`);
    assert.doesNotMatch(topLevel, /\bnew\s+[A-Za-z_$][\w$]*Client\b/, `${name} constructs a client at the top level`);
    assert.doesNotMatch(topLevel, /\bawait\b/, `${name} awaits at the top level`);
    assert.doesNotMatch(topLevel, /\bXMLHttpRequest\b|\bWebSocket\b/, `${name} opens a socket at the top level`);
    assert.match(source, /Deno\.serve\(/, `${name} registers its handler`);
  }
});
