// Uplift — piece 94: the bot's ?details=1 answer from build, publish and upgrade.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { handleBuild } from "../shared/build.js";
import { handlePublish } from "../shared/publish.js";
import { siteDetails, wantsDetails } from "../shared/site-details.js";

const ORIGIN = "https://uplift-nro00c.freebuff.site";
const ENV = {
  SUPABASE_URL: "https://project.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  SUPABASE_ANON_KEY: "anon-key",
  PUBLIC_ORIGIN: "https://uplift.test",
};
const BRIEF_DE = "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen";
const BRIEF_EN = "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders";

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
}

function makeBackend() {
  const store = { builds: [], published: [], sequence: 0, publishedSequence: 0 };
  const fetch = async (target, init = {}) => {
    const url = new URL(String(target));
    const method = String(init.method || "GET").toUpperCase();
    if (url.pathname === "/auth/v1/user") return json({ error: "bad" }, 401);
    if (url.pathname === "/rest/v1/upl_settings") return json([{ free_site_limit: 5 }]);
    if (url.pathname === "/rest/v1/upl_profiles") return json([]);
    if (url.pathname === "/rest/v1/upl_free_sites") return json([]);
    if (url.pathname === "/rest/v1/upl_builds") {
      if (method === "POST") {
        const body = JSON.parse(String(init.body || "{}"));
        store.sequence += 1;
        const row = { id: `build-${store.sequence}`, created_at: new Date().toISOString(), ...body };
        store.builds.push(row);
        return json([row], 201);
      }
      if (method === "DELETE") return new Response("", { status: 200 });
      let rows = [...store.builds];
      const id = url.searchParams.get("id")?.replace("eq.", "");
      const key = url.searchParams.get("build_key")?.replace("eq.", "");
      const owner = url.searchParams.get("owner_id")?.replace("eq.", "");
      const version = Number(url.searchParams.get("version")?.replace("eq.", ""));
      if (id) rows = rows.filter((row) => row.id === id);
      if (key) rows = rows.filter((row) => row.build_key === key);
      if (owner) rows = rows.filter((row) => row.owner_id === owner);
      if (version) rows = rows.filter((row) => Number(row.version) === version);
      return json(rows);
    }
    if (url.pathname === "/rest/v1/upl_published") {
      if (method === "GET") {
        let rows = [...store.published];
        const slug = url.searchParams.get("slug")?.replace("eq.", "");
        if (slug) rows = rows.filter((row) => row.slug === slug);
        return json(rows);
      }
      if (method === "POST") {
        const body = JSON.parse(String(init.body || "{}"));
        if (store.published.some((row) => row.slug === body.slug)) return json({ error: "duplicate" }, 409);
        store.publishedSequence += 1;
        const row = { id: `published-${store.publishedSequence}`, views: 0, live: true, created_at: new Date().toISOString(), ...body };
        store.published.push(row);
        return json([row], 201);
      }
      if (method === "PATCH") {
        const slug = url.searchParams.get("slug")?.replace("eq.", "");
        const row = store.published.find((entry) => entry.slug === slug);
        if (!row) return json({ error: "missing" }, 404);
        Object.assign(row, JSON.parse(String(init.body || "{}")));
        return json([row]);
      }
    }
    return json({ error: "not found" }, 404);
  };
  return { store, fetch };
}

function buildRequest(query = "", body = {}) {
  return new Request(`https://fn.test/functions/v1/upl-build?action=build${query}`, {
    method: "POST",
    headers: { origin: ORIGIN, "x-forwarded-for": "203.0.113.9", "content-type": "application/json" },
    body: JSON.stringify({ brief: BRIEF_DE, style: "brand", language: "de", ...body }),
  });
}

function publishRequest(query, key, body) {
  return new Request(`https://fn.test/functions/v1/upl-publish?action=publish${query}`, {
    method: "POST",
    headers: { origin: ORIGIN, "x-forwarded-for": "203.0.113.9", "x-uplift-build": key, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("the detail switch reads only a present truthy parameter", () => {
  assert.equal(wantsDetails(new URL("https://x.test/?details=1")), true);
  assert.equal(wantsDetails(new URL("https://x.test/?details=0")), false);
  assert.equal(wantsDetails(new URL("https://x.test/?details=false")), false);
  assert.equal(wantsDetails(new URL("https://x.test/?action=build")), false);
});

test("build answers with details only when ?details=1 is present and never leaks private fields", async () => {
  const db = makeBackend();
  const legal = {
    name: "Bäckerei Sommer e.K.",
    street: "Geheimweg 1",
    postcode: "04109",
    city: "Leipzig",
    email: "secret@example.test",
    vatId: "DE999999999",
  };
  const normalRes = await handleBuild(buildRequest("", { legal }), { env: ENV, fetch: db.fetch });
  const normal = await normalRes.json();
  assert.equal(normalRes.status, 200, JSON.stringify(normal));
  assert.equal(Object.hasOwn(normal, "details"), false);

  const detailRes = await handleBuild(buildRequest("&details=1", { legal }), { env: ENV, fetch: db.fetch });
  const detail = await detailRes.json();
  assert.equal(detailRes.status, 200, JSON.stringify(detail));
  assert.deepEqual(Object.keys(detail).sort(), [...Object.keys(normal), "details"].sort());
  assert.deepEqual(Object.keys(detail.details).sort(), ["legalPages", "rhythmPhrase", "searchPack", "thirdPartyReplaced"]);
  assert.equal(detail.details.rhythmPhrase, detail.build.rhythm.report.de);
  assert.ok(detail.details.rhythmPhrase.includes("Akzent"));
  assert.equal(detail.details.legalPages, true);
  assert.equal(detail.details.searchPack, false);
  assert.equal(detail.details.thirdPartyReplaced, false);

  const text = JSON.stringify(detail.details);
  assert.ok(!text.includes(BRIEF_DE));
  assert.ok(!text.includes("Geheimweg"));
  assert.ok(!text.includes("secret@example.test"));
  assert.ok(!text.includes("DE999999999"));
  assert.ok(!text.includes(detail.buildKey));
  assert.doesNotMatch(text, /"(?:brief|legal|key|buildKey|legalDetails)"/);
});

test("build marks thirdPartyReplaced only when the guard replaced or removed something", async () => {
  const db = makeBackend();
  const mapBrief = "A bakery in Leipzig with dark bread, open 6:30 to 18:00, show a map to Lindenstraße 14, 04105 Leipzig.";
  const mappedRes = await handleBuild(buildRequest("&details=1", { brief: mapBrief, language: "en" }), { env: ENV, fetch: db.fetch });
  const mapped = await mappedRes.json();
  assert.equal(mappedRes.status, 200, JSON.stringify(mapped));
  assert.equal(mapped.details.thirdPartyReplaced, true);

  const cleanRes = await handleBuild(buildRequest("&details=1", { brief: BRIEF_EN, language: "en" }), { env: ENV, fetch: db.fetch });
  const clean = await cleanRes.json();
  assert.equal(cleanRes.status, 200, JSON.stringify(clean));
  assert.equal(clean.details.thirdPartyReplaced, false);
});

test("legal pages are false when the built site is missing impressum or datenschutz", () => {
  const files = { "index.html": "<html><body>Hello</body></html>", "impressum.html": "<html>Impressum</html>" };
  assert.equal(siteDetails({ files }).legalPages, false);
  assert.equal(siteDetails({ files: { ...files, "datenschutz.html": "<html>Datenschutz</html>" } }).legalPages, true);
  assert.equal(siteDetails({ html: '<a href="impressum.html">Impressum</a><a href="datenschutz.html">Datenschutz</a>' }).legalPages, true);
  assert.equal(siteDetails({ html: '<a href="impressum.html">Impressum</a>' }).legalPages, false);
});

test("publish carries searchPack true and safe details after the search pack is written", async () => {
  const db = makeBackend();
  const buildRes = await handleBuild(buildRequest("", { brief: BRIEF_EN, language: "en" }), { env: ENV, fetch: db.fetch });
  const built = await buildRes.json();
  assert.equal(buildRes.status, 200, JSON.stringify(built));

  const key = built.buildKey;
  const body = { slug: "detail-bakery", buildId: built.build.id, version: 1 };
  const out = await handlePublish(publishRequest("&details=1", key, body), { env: ENV, fetch: db.fetch });
  const payload = await out.json();
  assert.equal(out.status, 200, JSON.stringify(payload));
  assert.equal(payload.searchPack, true);
  assert.deepEqual(Object.keys(payload.details).sort(), ["legalPages", "rhythmPhrase", "searchPack", "thirdPartyReplaced"]);
  assert.equal(payload.details.searchPack, true);
  assert.equal(payload.details.legalPages, true);
  assert.equal(payload.details.rhythmPhrase, built.build.rhythm.report.en);
  assert.equal(payload.details.thirdPartyReplaced, false);
  assert.ok(db.store.published[0].files["sitemap.xml"]);

  const text = JSON.stringify(payload.details);
  assert.ok(!text.includes(BRIEF_EN));
  assert.ok(!text.includes(key));
  assert.doesNotMatch(text, /"(?:brief|legal|key|buildKey)"/);
});

async function loadUpgrade() {
  if (!globalThis.Deno) {
    globalThis.Deno = {
      serve(fn) {
        globalThis.__upliftUpgradeServe = fn;
      },
      env: { get: () => "" },
    };
    await import(`../supabase/functions/upl-upgrade/index.ts?piece94=1`);
  }
  return globalThis.__upliftUpgradeServe;
}

function upgradeRequest(query, html) {
  return new Request(`https://fn.test/functions/v1/upl-upgrade${query}`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify({ html, style: "brand" }),
  });
}

test("upgrade answers with the same safe detail object only when ?details=1 is present", async () => {
  const upgrade = await loadUpgrade();
  const html = '<!doctype html><html lang="en"><head><title>Bakery Sommer</title><meta name="description" content="A bakery in Leipzig."></head><body><h1>Bakery Sommer</h1><p>Open 6:30 to 18:00. Bread from 4 EUR.</p><p>Call <a href="tel:+4934123456">0341 123456</a>.</p><a href="impressum.html">Impressum</a><a href="datenschutz.html">Datenschutz</a></body></html>';

  const normalRes = await upgrade(upgradeRequest("", html));
  const normal = await normalRes.json();
  assert.equal(normalRes.status, 200, JSON.stringify(normal));
  assert.equal(Object.hasOwn(normal, "details"), false);

  const detailRes = await upgrade(upgradeRequest("?details=1", html));
  const detail = await detailRes.json();
  assert.equal(detailRes.status, 200, JSON.stringify(detail));
  assert.deepEqual(Object.keys(detail).sort(), [...Object.keys(normal), "details"].sort());
  assert.deepEqual(Object.keys(detail.details).sort(), ["legalPages", "rhythmPhrase", "searchPack", "thirdPartyReplaced"]);
  assert.equal(typeof detail.details.rhythmPhrase, "string");
  assert.equal(detail.details.legalPages, false);
  assert.equal(detail.details.searchPack, false);
  assert.equal(detail.details.thirdPartyReplaced, false);
  assert.doesNotMatch(JSON.stringify(detail.details), /Bakery Sommer|<h1|html/);

  const handler = await readFile(new URL("../supabase/functions/upl-upgrade/handler.ts", import.meta.url), "utf8");
  assert.match(handler, /wantsDetails/);
  assert.match(handler, /detailsWanted/);
});
