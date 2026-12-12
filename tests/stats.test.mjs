// Uplift — the public numbers. Exact shape, a real 60 second cache, CORS only
// for the Uplift origins, and no email or raw IP in any response.
import test from "node:test";
import assert from "node:assert/strict";
import { clearStatsCache, handleStats, STATS_CACHE_SECONDS, STATS_ORIGINS } from "../shared/stats.js";

const ORIGIN = STATS_ORIGINS[0];
const NOW = Date.UTC(2026, 11, 10, 12, 0, 0);
const HASH = "a".repeat(64);
const SUMMARY = {
  visitors: { today: 3, week: 8, total: 21 },
  checks: { today: 2, total: 9 },
  upgrades: { today: 1, total: 4 },
  wall: 8,
  published: 3,
  days: [
    { date: "2026-12-04", checks: 1 },
    { date: "2026-12-05", checks: 0 },
    { date: "2026-12-06", checks: 2 },
    { date: "2026-12-07", checks: 1 },
    { date: "2026-12-08", checks: 0 },
    { date: "2026-12-09", checks: 3 },
    { date: "2026-12-10", checks: 2 },
  ],
  newest: { host: "shop.example", title: "Shop", slug: "shop-example", when: "2026-12-10T11:00:00.000Z" },
  lastCheck: { host: "shop.example", score: 50, when: "2026-12-10T11:30:00.000Z" },
  shares: 2,
  downloads: 1,
  waitlist: 6,
  avgScoreBefore: 54.5,
  avgScoreAfter: 88.1,
  sites: [
    {
      host: "shop.example",
      title: "Shop",
      scoreBefore: 50,
      scoreAfter: 90,
      style: "brand",
      tookUpgrade: true,
      when: "2026-12-10T11:00:00.000Z",
      visits: 12,
      extra: "never returned",
    },
  ],
};

function deps(overrides = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    const target = String(url);
    calls.push({ url: target, init });
    if (overrides.fetch) return overrides.fetch(target, init);
    if (target.includes("rpc/upl_stats_summary")) {
      return new Response(JSON.stringify(SUMMARY), { status: 200 });
    }
    if (target.includes("rpc/upl_record_event")) {
      return new Response(JSON.stringify({ ok: true, id: 7 }), { status: 200 });
    }
    if (target.includes("upl_sites?select=host,public_html")) {
      return new Response(JSON.stringify([{ host: "shop.example", public_html: "<!doctype html><html><body>Kept page</body></html>" }]), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 201 });
  };
  return {
    calls,
    deps: {
      env: {
        get(name) {
          if (name === "SUPABASE_URL") return "https://db.test";
          if (name === "SUPABASE_SERVICE_ROLE_KEY") return "service-test";
          return "";
        },
      },
      fetch,
      hashIp: async () => HASH,
      now: NOW,
      ...overrides.deps,
    },
  };
}

function getRequest(query = "", headers = { origin: ORIGIN }) {
  return new Request(`https://fn.test/functions/v1/upl-stats${query}`, { headers });
}

function postRequest(body, headers = { origin: ORIGIN, "content-type": "application/json" }) {
  return new Request("https://fn.test/functions/v1/upl-stats", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

async function payload(response) {
  return JSON.parse(await response.text());
}

test("GET returns exactly the documented shape and no extra fields", async () => {
  clearStatsCache();
  const { deps: d } = deps();
  const response = await handleStats(getRequest(), d);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), ORIGIN);
  assert.match(response.headers.get("cache-control"), /max-age=60/);
  const body = await payload(response);
  assert.deepEqual(Object.keys(body).sort(), [
    "avgScoreAfter",
    "avgScoreBefore",
    "checks",
    "days",
    "downloads",
    "lastCheck",
    "newest",
    "published",
    "shares",
    "sites",
    "updatedAt",
    "upgrades",
    "visitors",
    "waitlist",
    "wall",
  ]);
  assert.deepEqual(body.visitors, { today: 3, week: 8, total: 21 });
  assert.deepEqual(body.checks, { today: 2, total: 9 });
  assert.deepEqual(body.upgrades, { today: 1, total: 4 });
  assert.equal(body.wall, 8);
  assert.equal(body.published, 3);
  assert.deepEqual(body.days.at(-1), { date: "2026-12-10", checks: 2 });
  assert.deepEqual(body.newest, { host: "shop.example", title: "Shop", slug: "shop-example", when: "2026-12-10T11:00:00.000Z" });
  assert.deepEqual(body.lastCheck, { host: "shop.example", score: 50, when: "2026-12-10T11:30:00.000Z" });
  assert.deepEqual(Object.keys(body.sites[0]).sort(), [
    "firstPaintAfter",
    "firstPaintBefore",
    "host",
    "scoreAfter",
    "scoreBefore",
    "style",
    "title",
    "tookUpgrade",
    "visits",
    "when",
  ]);
  assert.equal(body.sites[0].extra, undefined);
  assert.equal(body.updatedAt, new Date(NOW).toISOString());
});

test("the second GET inside 60 seconds is served from the server cache", async () => {
  clearStatsCache();
  const { deps: d, calls } = deps();
  const first = await handleStats(getRequest(), d);
  const second = await handleStats(getRequest(), d);
  assert.equal(first.headers.get("x-uplift-cache"), "miss");
  assert.equal(second.headers.get("x-uplift-cache"), "hit");
  assert.equal(calls.filter((call) => call.url.includes("upl_stats_summary")).length, 1);
  clearStatsCache();
  const third = await handleStats(getRequest(), { ...d, now: NOW + STATS_CACHE_SECONDS * 1000 + 1 });
  assert.equal(third.headers.get("x-uplift-cache"), "miss");
  clearStatsCache();
});

test("a page view is hashed before the database and never returns the IP", async () => {
  clearStatsCache();
  const { deps: d, calls } = deps();
  const response = await handleStats(
    postRequest({ kind: "page_view", host: "https://www.shop.example/path" }, {
      origin: ORIGIN,
      "content-type": "application/json",
      "x-forwarded-for": "203.0.113.9",
    }),
    d,
  );
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.ok(!body.includes("203.0.113.9"));
  const rpc = calls.find((call) => call.url.includes("upl_record_event"));
  const sent = JSON.parse(rpc.init.body);
  assert.equal(sent.p_hash, HASH);
  assert.equal(sent.p_host, "shop.example");
  assert.ok(!JSON.stringify(sent).includes("203.0.113.9"));
});

test("an upgrade becomes a wall row with its HTML, score and title", async () => {
  clearStatsCache();
  const html = '<!doctype html><html><body><h1>Better shop</h1><img src="https://cdn.example/shop.jpg" alt=""></body></html>';
  const { deps: d, calls } = deps();
  const response = await handleStats(
    postRequest({
      kind: "upgrade_shown",
      host: "shop.example",
      title: "Shop",
      scoreBefore: 50,
      scoreAfter: 90,
      style: "brand",
      html,
    }),
    d,
  );
  assert.equal(response.status, 200);
  const insert = calls.find((call) => /\/rest\/v1\/upl_sites$/.test(call.url));
  assert.ok(insert);
  const row = JSON.parse(insert.init.body);
  assert.equal(row.public_html, html);
  assert.equal(row.wall_image, "https://cdn.example/shop.jpg");
  assert.equal(row.score_after, 90);
  assert.equal(row.host, "shop.example");
});

test("the public HTML route returns a real page and a clean 404", async () => {
  clearStatsCache();
  const { deps: d } = deps();
  const response = await handleStats(getRequest("?site=shop.example"), d);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^text\/html/);
  assert.match(await response.text(), /Kept page/);

  const miss = await handleStats(
    getRequest("?site=missing.example"),
    {
      ...d,
      fetch: async (url) => {
        if (String(url).includes("upl_sites?select")) return new Response("[]", { status: 200 });
        return new Response("[]", { status: 200 });
      },
    },
  );
  assert.equal(miss.status, 404);
});

test("only the Uplift origins may call the endpoint", async () => {
  const { deps: d } = deps();
  const response = await handleStats(getRequest("", { origin: "https://evil.example" }), d);
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("access-control-allow-origin"), null);
  const options = await handleStats(
    new Request("https://fn.test/functions/v1/upl-stats", { method: "OPTIONS", headers: { origin: ORIGIN } }),
    d,
  );
  assert.equal(options.status, 204);
  assert.equal(options.headers.get("access-control-allow-origin"), ORIGIN);
});

test("a failed daily cap is 429 and never an email leak", async () => {
  clearStatsCache();
  const { deps: d } = deps({
    fetch: async (url) => {
      if (String(url).includes("upl_record_event")) {
        return new Response(JSON.stringify({ ok: false, reason: "cap" }), { status: 200 });
      }
      return new Response("[]", { status: 201 });
    },
  });
  const response = await handleStats(postRequest({ kind: "check", host: "shop.example" }), d);
  assert.equal(response.status, 429);
  const body = await response.text();
  assert.ok(!/@|203\.0\.113/.test(body));
});
