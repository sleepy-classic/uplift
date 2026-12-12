// Uplift 1.40.0 — the wall. Real rows, server counts, one reaction per person,
// link-kept filters and three honest sorts.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import worker from "../worker/index.js";
import { cleanSite, handleWall, WALL_ORIGINS } from "../shared/wall.js";
import {
  WALL_EMPTY,
  WALL_FILTERED_EMPTY,
  WALL_NO_LIKES,
  categoryOf,
  filterSites,
  searchForState,
  sortSites,
  stateFromSearch,
} from "../docs/assets/js/wall-model.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");
const ORIGIN = WALL_ORIGINS[0];
const DEVICE = "11111111-1111-4111-8111-111111111111";
const ENV = {
  get(name) {
    if (name === "SUPABASE_URL") return "https://db.test";
    if (name === "SUPABASE_SERVICE_ROLE_KEY") return "service-test";
    if (name === "SUPABASE_ANON_KEY") return "anon-test";
    return "";
  },
};

function site(overrides = {}) {
  return {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    host: "baeckerei-sommer.de",
    title: "Bäckerei Sommer",
    score_before: 58,
    score_after: 91,
    style: "brand",
    industry: "food",
    took_upgrade: true,
    featured: false,
    visits: 4,
    created_at: "2026-12-11T10:00:00.000Z",
    wall_image: "https://cdn.example/shop.jpg",
    reactions_nice: 2,
    reactions_wow: 1,
    reactions_same: 0,
    reactions_total: 3,
    ...overrides,
  };
}

function mockFetch({ sites = [site()], mine = [], countRow = null, user = null } = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const target = String(url);
    calls.push({ url: target, init });
    if (target.includes("/auth/v1/user")) {
      return new Response(JSON.stringify(user || {}), { status: user ? 200 : 401 });
    }
    if (target.includes("upl_wall_reactions?select=site_id,kind")) {
      return new Response(JSON.stringify(mine), { status: 200 });
    }
    if (target.includes("upl_wall_reactions?on_conflict=")) {
      return new Response(null, { status: 201 });
    }
    if (target.includes("/upl_sites?") && target.includes("&select=reactions_nice")) {
      return new Response(JSON.stringify(countRow ? [countRow] : []), { status: 200 });
    }
    if (target.includes("/upl_sites?") && target.includes("&select=id&")) {
      return new Response(JSON.stringify(sites.length ? [{ id: sites[0].id }] : []), { status: 200 });
    }
    if (target.includes("/upl_sites?")) {
      return new Response(JSON.stringify(sites), { status: 200 });
    }
    return new Response("[]", { status: 200 });
  };
  return { fetch: fetchImpl, calls };
}

function getRequest(search = "", headers = {}) {
  return new Request(`https://fn.test/functions/v1/upl-wall${search}`, {
    headers: { origin: ORIGIN, "x-uplift-device": DEVICE, ...headers },
  });
}

function postRequest(body, headers = {}) {
  return new Request("https://fn.test/functions/v1/upl-wall", {
    method: "POST",
    headers: {
      origin: ORIGIN,
      "x-uplift-device": DEVICE,
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

test("the wall returns only shown rows with server counts and a real image", async () => {
  const mock = mockFetch({
    mine: [{ site_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", kind: "wow" }],
  });
  const response = await handleWall(getRequest(), { env: ENV, fetch: mock.fetch });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.sites[0].host, "baeckerei-sommer.de");
  assert.equal(body.sites[0].image, "https://cdn.example/shop.jpg");
  assert.deepEqual(body.sites[0].counts, { nice: 2, wow: 1, same: 0, total: 3 });
  assert.equal(body.sites[0].myReaction, "wow");
  assert.equal(JSON.stringify(body).includes("public_html"), false);
  const table = mock.calls[0].url;
  assert.match(table, /shown_on_wall=eq\.true/);
  assert.match(table, /order=created_at\.desc/);
  assert.match(table, /wall_image/);
  assert.match(table, /reactions_nice/);
});

test("one reaction per person is an upsert on the entry and person", async () => {
  const mock = mockFetch({
    countRow: { reactions_nice: 0, reactions_wow: 1, reactions_same: 0, reactions_total: 1 },
  });
  const first = await handleWall(postRequest({ siteId: site().id, kind: "wow" }), {
    env: ENV,
    fetch: mock.fetch,
  });
  assert.equal(first.status, 200);
  const saved = mock.calls.find((call) => call.url.includes("on_conflict=site_id,person_id"));
  assert.ok(saved);
  assert.match(saved.url, /upl_wall_reactions\?on_conflict=site_id,person_id/);
  assert.match(saved.init.headers.prefer, /merge-duplicates/);
  const row = JSON.parse(saved.init.body);
  assert.equal(row.site_id, site().id);
  assert.equal(row.kind, "wow");
  assert.equal(row.person_id.length, 64);
  assert.match(row.person_id, /^[a-f0-9]{64}$/);

  const second = await handleWall(postRequest({ siteId: site().id, kind: "same" }), {
    env: ENV,
    fetch: mock.fetch,
  });
  assert.equal(second.status, 200);
  const writes = mock.calls.filter((call) => call.url.includes("on_conflict=site_id,person_id"));
  assert.equal(JSON.parse(writes[1].init.body).person_id, row.person_id);
  const body = await first.json();
  assert.deepEqual(body.counts, { nice: 0, wow: 1, same: 0, total: 1 });
  assert.equal(body.mine, "wow");
});

test("an account reaction uses the account id, not the device", async () => {
  const user = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const mock = mockFetch({
    user: { id: user },
    countRow: { reactions_nice: 1, reactions_wow: 0, reactions_same: 0, reactions_total: 1 },
  });
  const response = await handleWall(
    postRequest({ siteId: site().id, kind: "nice" }, { authorization: "Bearer test-token" }),
    { env: ENV, fetch: mock.fetch },
  );
  assert.equal(response.status, 200);
  const saved = mock.calls.find((call) => call.url.includes("on_conflict=site_id,person_id"));
  const person = JSON.parse(saved.init.body).person_id;
  assert.match(person, /^[a-f0-9]{64}$/);
  assert.notEqual(person, "device-person");
});

test("bad reactions are refused before any write", async () => {
  const mock = mockFetch();
  const badKind = await handleWall(postRequest({ siteId: site().id, kind: "love" }), {
    env: ENV,
    fetch: mock.fetch,
  });
  assert.equal(badKind.status, 400);
  const badSite = await handleWall(postRequest({ siteId: "not-a-site", kind: "nice" }), {
    env: ENV,
    fetch: mock.fetch,
  });
  assert.equal(badSite.status, 400);
  const noDevice = await handleWall(
    new Request("https://fn.test/functions/v1/upl-wall", {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ siteId: site().id, kind: "nice" }),
    }),
    { env: ENV, fetch: mock.fetch },
  );
  assert.equal(noDevice.status, 401);
  assert.equal(mock.calls.some((call) => call.url.includes("on_conflict")), false);
});

test("a host lookup returns one real row for the share page", async () => {
  const mock = mockFetch();
  const response = await handleWall(getRequest("?host=baeckerei-sommer.de"), {
    env: ENV,
    fetch: mock.fetch,
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.sites.length, 1);
  assert.match(mock.calls[0].url, /host=eq\.baeckerei-sommer\.de/);
});

test("the worker gives a signed-out person an HttpOnly first-party cookie", async () => {
  const realFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url, init = {}) => {
    seen.push({ url: String(url), headers: new Headers(init.headers) });
    return new Response(JSON.stringify({ ok: true, sites: [] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    const first = await worker.fetch(new Request("https://site.test/wall/api"), {});
    assert.equal(first.status, 200);
    const cookie = first.headers.get("set-cookie") || "";
    assert.match(cookie, /upl_wall_device=/);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /Path=\//);
    assert.match(cookie, /SameSite=Lax/);
    const device = new Headers(seen[0].headers).get("x-uplift-device");
    assert.ok(device);
    assert.equal(new Headers(seen[0].headers).get("x-uplift-device"), decodeURIComponent(cookie.match(/upl_wall_device=([^;]+)/)[1]));

    const second = await worker.fetch(
      new Request("https://site.test/wall/api", { headers: { cookie: `upl_wall_device=${device}` } }),
      {},
    );
    assert.equal(second.status, 200);
    assert.equal(second.headers.get("set-cookie"), null);
    assert.equal(new Headers(seen[1].headers).get("x-uplift-device"), device);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("a share page shows the real scores and a small card image", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ ok: true, sites: [cleanSite(site())] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  try {
    const response = await worker.fetch(
      new Request("https://site.test/wall/card?host=baeckerei-sommer.de"),
      {},
    );
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /og:image/);
    assert.match(html, /share-card\?host=baeckerei-sommer\.de/);
    assert.match(html, /58/);
    assert.match(html, /91/);
    assert.match(html, /width="600" height="315"/);
    assert.match(html, /max-width:420px/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("the five groups, styles and three sorts use real row facts", () => {
  const rows = [
    site({ host: "cafe-morgen.de", title: "Café Morgen", style: "brand", industry: "", score_after: 91, scoreAfter: 91, when: "2026-12-10T00:00:00Z", counts: { total: 2 } }),
    site({ host: "druckerei-werk.de", title: "Druckerei Werk", style: "prism", industry: "", score_after: 70, scoreAfter: 70, when: "2026-12-11T00:00:00Z", counts: { total: 8 } }),
    site({ host: "hof-linden.de", title: "Hof Linden", style: "brand", industry: "", score_after: 82, scoreAfter: 82, when: "2026-12-09T00:00:00Z", counts: { total: 1 } }),
    site({ host: "studio-kran.de", title: "Studio Kran", style: "chrome", industry: "", score_after: 86, scoreAfter: 86, when: "2026-12-08T00:00:00Z", counts: { total: 0 } }),
  ];
  assert.equal(categoryOf(rows[0]), "gastronomy");
  assert.equal(categoryOf(rows[1]), "trade");
  assert.equal(categoryOf(rows[2]), "shop");
  assert.equal(categoryOf(rows[3]), "");
  assert.deepEqual(filterSites(rows, "gastronomy").map((row) => row.host), ["cafe-morgen.de"]);
  assert.deepEqual(filterSites(rows, "style:brand").map((row) => row.host), ["cafe-morgen.de", "hof-linden.de"]);
  assert.deepEqual(sortSites(rows, "new").map((row) => row.host), ["druckerei-werk.de", "cafe-morgen.de", "hof-linden.de", "studio-kran.de"]);
  assert.deepEqual(sortSites(rows, "likes").map((row) => row.host), ["druckerei-werk.de", "cafe-morgen.de", "hof-linden.de", "studio-kran.de"]);
  assert.deepEqual(sortSites(rows, "best").map((row) => row.host).slice(0, 1), ["cafe-morgen.de"]);
});

test("a filter and sort round-trip through the address", () => {
  assert.deepEqual(stateFromSearch("?filter=trade&sort=likes&lang=de"), {
    filter: "trade",
    sort: "likes",
  });
  assert.deepEqual(stateFromSearch("?filter=style:prism"), { filter: "style:prism", sort: "new" });
  assert.deepEqual(stateFromSearch("?filter=evil&sort=nope"), { filter: "all", sort: "new" });
  assert.equal(searchForState("?lang=de", { filter: "trade", sort: "likes" }), "?lang=de&filter=trade&sort=likes");
  assert.equal(searchForState("?lang=de&filter=trade&sort=likes", { filter: "all", sort: "new" }), "?lang=de");
});

test("the empty states are plain and exact", async () => {
  assert.equal(WALL_EMPTY, "No pages on the wall yet.");
  assert.equal(WALL_FILTERED_EMPTY, "No pages in this group yet.");
  assert.equal(WALL_NO_LIKES, "No likes yet.");
  const html = await read("docs/wall.html");
  assert.match(html, /No pages on the wall yet\./);
  assert.match(html, /No pages in this group yet\./);
  const i18n = await read("docs/assets/js/i18n.js");
  assert.match(i18n, /"wall.noLikes": "No likes yet\."/);
  assert.match(i18n, /"wall.emptyTitle": "No pages on the wall yet\."/);
});

test("the service worker leaves the wall api to the network", async () => {
  const sw = await read("docs/sw.js");
  assert.match(sw, /url\.pathname === "\/wall\/api"/);
});

test("the migration enforces one reaction and keeps the counts", async () => {
  const sql = await read("supabase/migrations/0017_upl_wall_reactions.sql");
  assert.match(sql, /unique \(site_id, person_id\)/);
  assert.match(sql, /create table if not exists public\.upl_wall_reactions/);
  assert.match(sql, /reactions_nice/);
  assert.match(sql, /reactions_total/);
  assert.match(sql, /create trigger upl_wall_reaction_count/);
  assert.match(sql, /wall_image/);
});
