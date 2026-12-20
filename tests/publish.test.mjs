// Uplift 1.15.0 — publishing, one address, QR, offline and the surfaces.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createSite } from "../shared/build.js";
import { handlePublish, slugify, slugRule, shareLines } from "../shared/publish.js";

const root = process.cwd();
const ORIGIN = "https://uplift-nro00c.freebuff.site";
const ENV = {
  SUPABASE_URL: "https://project.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  PUBLIC_ORIGIN: "https://uplift.test",
};
const BRIEF = "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders";

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function makeBackend() {
  const site = createSite({ brief: BRIEF, style: "brand", language: "en" });
  const store = {
    builds: [
      {
        id: "build-1",
        build_key: "a".repeat(40),
        owner_id: null,
        brief: BRIEF,
        language: "en",
        style: "brand",
        seed: "",
        version: 1,
        files: site.files,
        score: 100,
        placeholders: site.placeholders,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 864e5).toISOString(),
      },
      {
        id: "build-2",
        build_key: "a".repeat(40),
        owner_id: null,
        brief: BRIEF,
        language: "en",
        style: "brand",
        seed: "",
        version: 2,
        files: { ...site.files, "index.html": site.files["index.html"].replace("Bäckerei", "Bäckerei Sommer") },
        score: 100,
        placeholders: site.placeholders,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 864e5).toISOString(),
      },
      {
        id: "build-owned",
        build_key: "b".repeat(40),
        owner_id: "user-1",
        brief: BRIEF,
        language: "en",
        style: "brand",
        seed: "",
        version: 1,
        files: site.files,
        score: 100,
        placeholders: site.placeholders,
        created_at: new Date().toISOString(),
        expires_at: null,
      },
    ],
    published: [],
    freeSites: [],
    events: [],
    sequence: 0,
  };

  const fetch = async (target, init = {}) => {
    const url = new URL(String(target));
    const method = String(init.method || "GET").toUpperCase();
    if (url.pathname === "/auth/v1/user") {
      const token = String(init.headers?.authorization || "").replace(/^Bearer\s+/i, "");
      if (token === "good-token") return json({ id: "user-1" });
      return json({ error: "bad" }, 401);
    }
    if (url.pathname === "/rest/v1/upl_builds") {
      let rows = [...store.builds];
      const id = url.searchParams.get("id")?.replace("eq.", "");
      const key = url.searchParams.get("build_key")?.replace("eq.", "");
      const version = Number(url.searchParams.get("version")?.replace("eq.", ""));
      if (id) rows = rows.filter((row) => row.id === id);
      if (key) rows = rows.filter((row) => row.build_key === key);
      if (version) rows = rows.filter((row) => row.version === version);
      return json(rows);
    }
    if (url.pathname === "/rest/v1/upl_profiles") return json([]);
    if (url.pathname === "/rest/v1/upl_free_sites") {
      if (method === "GET") {
        const owner = url.searchParams.get("owner_id")?.replace("eq.", "");
        return json(store.freeSites.filter((row) => !owner || row.owner_id === owner));
      }
      if (method === "POST") {
        const body = JSON.parse(String(init.body || "{}"));
        if (store.freeSites.some((row) => row.owner_id === body.owner_id)) return json({ error: "duplicate" }, 409);
        const row = { id: `free-${store.freeSites.length + 1}`, granted_at: new Date().toISOString(), used_at: null, site_id: null, site_slug: null, ...body };
        store.freeSites.push(row);
        return json([row], 201);
      }
      if (method === "PATCH") {
        const owner = url.searchParams.get("owner_id")?.replace("eq.", "");
        const row = store.freeSites.find((entry) => entry.owner_id === owner);
        if (!row) return json({ error: "missing" }, 404);
        Object.assign(row, JSON.parse(String(init.body || "{}")));
        return json([row]);
      }
    }
    if (url.pathname === "/rest/v1/upl_published") {
      if (method === "GET") {
        let rows = [...store.published];
        const slug = url.searchParams.get("slug")?.replace("eq.", "");
        const owner = url.searchParams.get("owner_id")?.replace("eq.", "");
        if (slug) rows = rows.filter((row) => row.slug === slug);
        if (owner) rows = rows.filter((row) => row.owner_id === owner);
        return json(rows);
      }
      if (method === "POST") {
        const body = JSON.parse(String(init.body || "{}"));
        if (store.published.some((row) => row.slug === body.slug)) return json({ error: "duplicate" }, 409);
        store.sequence += 1;
        const row = {
          id: `published-${store.sequence}`,
          views: 0,
          live: true,
          created_at: new Date().toISOString(),
          ...body,
        };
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
      if (method === "DELETE") {
        const slug = url.searchParams.get("slug")?.replace("eq.", "");
        store.published = store.published.filter((entry) => entry.slug !== slug);
        return json([], 204);
      }
    }
    if (url.pathname === "/rest/v1/rpc/upl_publish_view") {
      const body = JSON.parse(String(init.body || "{}"));
      const row = store.published.find((entry) => entry.slug === body.p_slug);
      if (!row) return json({ ok: false });
      row.views = (row.views || 0) + 1;
      store.events.push({ kind: "page_view", host: body.p_host, hash: body.p_hash });
      return json({ ok: true, views: row.views });
    }
    return json({ error: "not found" }, 404);
  };

  return { store, fetch };
}

function request(action, { method = "GET", body, key = "", token = "", query = "", ip = "203.0.113.7" } = {}) {
  const headers = {
    origin: ORIGIN,
    "x-forwarded-for": ip,
    accept: "application/json",
  };
  if (body) headers["content-type"] = "application/json";
  if (key) headers["x-uplift-build"] = key;
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request(`https://fn.test/functions/v1/upl-publish?action=${action}${query}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

function readPngSize(dataUrl) {
  const bytes = Buffer.from(String(dataUrl).split(",")[1], "base64");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), signature: bytes.subarray(0, 8).toString("hex") };
}

test("slug rules are plain, safe and reserved names stay closed", () => {
  assert.equal(slugify("Bäckerei Sommer"), "baeckerei-sommer");
  assert.equal(slugRule("Bäckerei Sommer").ok, true);
  assert.equal(slugRule("ab").reason, "short");
  assert.equal(slugRule("fuck-shop").reason, "rude");
  assert.equal(slugRule("nazi-bakery").reason, "rude");
  assert.equal(slugRule("admin").reason, "reserved");
  assert.equal(slugRule("my shop!!").slug, "my-shop");
});

test("a signed-out build publishes, gets real files and a 24-hour claim", async () => {
  const db = makeBackend();
  const out = await handlePublish(request("publish", {
    method: "POST",
    key: "a".repeat(40),
    body: { slug: "baeckerei-sommer", buildId: "build-1", version: 1 },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(out.status, 200);
  const payload = await out.json();
  assert.equal(payload.ok, true);
  assert.equal(payload.site.address, "https://uplift.test/s/baeckerei-sommer");
  assert.equal(payload.site.version, 1);
  assert.equal(payload.anon, true);
  assert.match(payload.claimKey, /^[a-f0-9]{40,64}$/);
  assert.equal(payload.searchPack, true);
  assert.ok(payload.lines.whatsapp.includes(payload.site.address));
  assert.equal(db.store.published.length, 1);
  const row = db.store.published[0];
  assert.ok(row.files["index.html"].includes("Made with Uplift"));
  assert.ok(row.files["index.html"].includes(`<base href="https://uplift.test/s/baeckerei-sommer/">`));
  assert.ok(row.files["index.html"].includes('property="og:image"'));
  assert.ok(row.files["index.html"].includes("twitter:card"));
  const home = row.files["index.html"];
  assert.match(home, /<link rel="canonical" href="https:\/\/uplift\.test\/s\/baeckerei-sommer\/">/);
  assert.match(home, /<meta property="og:url" content="https:\/\/uplift\.test\/s\/baeckerei-sommer\/">/);
  assert.match(home, /<meta property="og:site_name" content="[^"]+">/);
  assert.match(home, /<meta name="twitter:card" content="summary">/);
  for (const key of ["canonical", "og:title", "og:description", "og:type", "og:site_name", "og:url", "twitter:card", "twitter:title", "twitter:description"]) {
    const pattern = key === "canonical" ? /rel="canonical"/g : new RegExp(`${key.replace(":", "\\:")}"`, "g");
    assert.equal((home.match(pattern) || []).length, 1, `published home has one ${key}`);
  }
  assert.ok(row.files["sitemap.xml"].includes("/s/baeckerei-sommer/services.html"));
  assert.match(row.files["sitemap.xml"], /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  assert.ok(!row.files["sitemap.xml"].includes("404.html"));
  assert.match(row.files["robots.txt"], /Sitemap: https:\/\/uplift\.test\/s\/baeckerei-sommer\/sitemap\.xml/);
  assert.ok(row.files["404.html"].includes("This page is not here"));
  assert.ok(row.files["404.html"].includes("https://uplift.test/s/baeckerei-sommer/404.html"));
  for (const name of Object.keys(row.files).filter((file) => file.endsWith(".html"))) {
    const html = row.files[name];
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1, `${name}: one canonical`);
    const desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] || "";
    assert.ok(desc.length >= 120 && desc.length <= 155, `${name}: description ${desc.length}`);
  }
  assert.match(row.files["qr.png"], /^data:image\/png;base64,/);
  assert.match(row.files["share.png"], /^data:image\/png;base64,/);
  const qr = readPngSize(row.files["qr.png"]);
  const card = readPngSize(row.files["share.png"]);
  assert.equal(qr.width, 512);
  assert.equal(qr.signature, "89504e470d0a1a0a");
  assert.equal(card.width, 1200);
  assert.equal(card.height, 630);
  assert.ok(row.expires_at);
});

test("the same build replaces one address and keeps one row", async () => {
  const db = makeBackend();
  const first = await (await handlePublish(request("publish", {
    method: "POST",
    key: "a".repeat(40),
    body: { slug: "baeckerei-sommer", buildId: "build-1", version: 1 },
  }), { env: ENV, fetch: db.fetch })).json();
  const second = await handlePublish(request("publish", {
    method: "POST",
    key: "a".repeat(40),
    body: { slug: "baeckerei-sommer", buildId: "build-2", version: 2 },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(second.status, 200);
  const payload = await second.json();
  assert.equal(payload.site.version, 2);
  assert.equal(db.store.published.length, 1);
  assert.equal(db.store.published[0].build_version, 2);
  assert.ok(first.claimKey.length >= 40);
});

test("a second person cannot claim or edit the address", async () => {
  const db = makeBackend();
  await handlePublish(request("publish", {
    method: "POST",
    key: "a".repeat(40),
    body: { slug: "baeckerei-sommer", buildId: "build-1", version: 1 },
  }), { env: ENV, fetch: db.fetch });
  const blocked = await handlePublish(request("publish", {
    method: "POST",
    key: "c".repeat(40),
    body: { slug: "baeckerei-sommer", html: "<html><body>Mine now</body></html>" },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(blocked.status, 409);
  assert.match((await blocked.json()).error.message, /taken/i);
  const edit = await handlePublish(request("offline", {
    method: "POST",
    key: "c".repeat(40),
    body: { slug: "baeckerei-sommer" },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(edit.status, 403);
});

test("offline shows the quiet page and frees the name only later", async () => {
  const db = makeBackend();
  const created = await (await handlePublish(request("publish", {
    method: "POST",
    key: "a".repeat(40),
    body: { slug: "baeckerei-sommer", buildId: "build-1", version: 1 },
  }), { env: ENV, fetch: db.fetch })).json();
  const off = await handlePublish(request("offline", {
    method: "POST",
    key: "a".repeat(40),
    body: { slug: "baeckerei-sommer" },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(off.status, 200);
  const page = await handlePublish(request("serve", { query: "&slug=baeckerei-sommer&file=" }), { env: ENV, fetch: db.fetch });
  assert.equal(page.status, 200);
  assert.match(await page.text(), /This site is offline/);
  const check = await handlePublish(request("check", { query: "&slug=baeckerei-sommer" }), { env: ENV, fetch: db.fetch });
  assert.equal((await check.json()).reason, "taken");
  assert.ok(created.site);
});

test("a live page is served as HTML, counts one view and has the real asset", async () => {
  const db = makeBackend();
  await handlePublish(request("publish", {
    method: "POST",
    key: "a".repeat(40),
    body: { slug: "baeckerei-sommer", buildId: "build-1", version: 1 },
  }), { env: ENV, fetch: db.fetch });
  const page = await handlePublish(request("serve", { query: "&slug=baeckerei-sommer&file=" }), { env: ENV, fetch: db.fetch });
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type"), /text\/html/);
  const pageCsp = page.headers.get("content-security-policy");
  assert.ok(!pageCsp.includes("sandbox"));
  assert.equal(
    pageCsp,
    "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' https://project.test; base-uri 'self'; form-action 'self'",
  );
  assert.match(await page.text(), /Made with Uplift/);
  assert.equal(db.store.published[0].views, 1);
  assert.equal(db.store.events[0].host, "uplift.test/s/baeckerei-sommer");
  const css = await handlePublish(request("serve", { query: "&slug=baeckerei-sommer&file=assets/style.css" }), { env: ENV, fetch: db.fetch });
  assert.match(css.headers.get("content-type"), /text\/css/);
  const qr = await handlePublish(request("serve", { query: "&slug=baeckerei-sommer&file=qr.png" }), { env: ENV, fetch: db.fetch });
  assert.equal(qr.headers.get("content-type"), "image/png");
  assert.equal((await qr.arrayBuffer()).byteLength > 1000, true);
});

test("a signed-in owner lists and publishes a single upgrade page", async () => {
  const db = makeBackend();
  const html = "<!doctype html><html><head><title>My Shop</title><meta name=\"description\" content=\"A shop in Leipzig.\"></head><body><h1>My Shop</h1><p>Open today.</p></body></html>";
  const out = await handlePublish(request("publish", {
    method: "POST",
    token: "good-token",
    body: { slug: "my-shop", html },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(out.status, 200);
  const payload = await out.json();
  assert.equal(payload.anon, false);
  assert.equal(db.store.published[0].owner_id, "user-1");
  assert.ok(db.store.published[0].files["index.html"].includes("Made with Uplift"));
  const list = await handlePublish(request("list", { token: "good-token" }), { env: ENV, fetch: db.fetch });
  assert.equal(list.status, 200);
  assert.equal((await list.json()).sites.length, 1);
});

test("a made-up or unsafe path answers 404 with the site 404 page, never the home page", async () => {
  const db = makeBackend();
  await handlePublish(request("publish", {
    method: "POST",
    key: "a".repeat(40),
    body: { slug: "baeckerei-sommer", buildId: "build-1", version: 1 },
  }), { env: ENV, fetch: db.fetch });
  for (const file of ["made-up", "made-up/", "..%2Fsecret", "nope.html"]) {
    const page = await handlePublish(request("serve", { query: `&slug=baeckerei-sommer&file=${file}` }), { env: ENV, fetch: db.fetch });
    assert.equal(page.status, 404, `${file}: status 404`);
    const html = await page.text();
    assert.ok(html.includes("This page is not here"), `${file}: real 404 page`);
    assert.ok(html.includes('href="index.html"'), `${file}: link home`);
    assert.ok(!html.includes("Bakery from Leipzig."), `${file}: never the home page`);
  }
  const xml = await handlePublish(request("serve", { query: "&slug=baeckerei-sommer&file=sitemap.xml" }), { env: ENV, fetch: db.fetch });
  assert.equal(xml.status, 200);
  assert.match(xml.headers.get("content-type"), /xml/);
  assert.match(await xml.text(), /<urlset/);
  const robots = await handlePublish(request("serve", { query: "&slug=baeckerei-sommer&file=robots.txt" }), { env: ENV, fetch: db.fetch });
  assert.equal(robots.status, 200);
  assert.match(await robots.text(), /Sitemap: https:\/\/uplift\.test\/s\/baeckerei-sommer\/sitemap\.xml/);
});

test("published sitemap lists only pages the build really made", async () => {
  const db = makeBackend();
  delete db.store.builds[0].files["services.html"];
  delete db.store.builds[0].files["about.html"];
  const out = await handlePublish(request("publish", {
    method: "POST",
    key: "a".repeat(40),
    body: { slug: "baeckerei-sommer", buildId: "build-1", version: 1 },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(out.status, 200);
  assert.equal((await out.json()).searchPack, true);
  const sitemap = db.store.published[0].files["sitemap.xml"];
  assert.ok(sitemap.includes("/s/baeckerei-sommer/contact.html"));
  assert.ok(!sitemap.includes("/s/baeckerei-sommer/services.html"));
  assert.ok(!sitemap.includes("/s/baeckerei-sommer/about.html"));
  assert.ok(!sitemap.includes("404.html"));
});

test("the published CSP allows the project Supabase API origin and stays narrow", async () => {
  const worker = await readFile(path.join(root, "worker/index.js"), "utf8");
  const publish = await readFile(path.join(root, "shared/publish.js"), "utf8");
  const fn = await readFile(path.join(root, "supabase/functions/upl-publish/index.ts"), "utf8");
  assert.match(worker, /const SUPABASE = "https:\/\/lwxtgbleoysggleccprd\.supabase\.co";/);
  assert.match(worker, /connect-src 'self' \$\{SUPABASE\}/);
  assert.match(publish, /connect-src \$\{connect\}/);
  assert.match(publish, /const api = pubEnv\(env, "SUPABASE_URL"\)\.replace\(\/\\\/\+\$\/, ""\)/);
  assert.match(fn, /connect-src \$\{connect\}/);
  for (const [name, source] of [["worker", worker], ["publish", publish], ["upl-publish", fn]]) {
    const lines = source.split(/\r?\n/).filter((line) => line.includes("connect-src"));
    assert.ok(lines.length > 0, `${name} has a connect-src directive`);
    for (const line of lines) {
      assert.doesNotMatch(line, /connect-src[^;]*\*/, `${name} connect-src uses no wildcard`);
      assert.doesNotMatch(line, /unsafe-eval/, `${name} CSP uses no unsafe-eval`);
    }
  }
});

test("the publish surfaces, manifest, offline page and cache are wired", async () => {
  const build = await readFile(path.join(root, "docs/build.html"), "utf8");
  const result = await readFile(path.join(root, "docs/result.html"), "utf8");
  const account = await readFile(path.join(root, "docs/account.html"), "utf8");
  const owner = await readFile(path.join(root, "docs/owner.html"), "utf8");
  const sw = await readFile(path.join(root, "docs/sw.js"), "utf8");
  const worker = await readFile(path.join(root, "worker/index.js"), "utf8");
  const manifest = await readFile(path.join(root, "docs/manifest.webmanifest"), "utf8");
  const offline = await readFile(path.join(root, "docs/offline.html"), "utf8");
  assert.match(build, /data-publish/);
  assert.match(result, /data-publish-upgrade/);
  assert.match(account, /data-published-list/);
  assert.match(owner, /data-tab="published"/);
  assert.match(worker, /url\.pathname === "\/publish\/api"/);
  assert.match(worker, /url\.pathname\.startsWith\("\/s\/"\)/);
  assert.match(sw, /uplift-\$\{VERSION\}-\d+/);
  assert.match(sw, /offline\.html/);
  assert.match(manifest, /maskable/);
  assert.match(manifest, /#08090b/);
  assert.match(offline, /No network/);
  assert.match(offline, /uplift:last-check/);
  assert.equal(shareLines(ENV, "my-shop", "My Shop").short, "My Shop: https://uplift.test/s/my-shop");
});


test("a fresh account gets one free site, and the second new site is refused", async () => {
  const db = makeBackend();
  const before = await handlePublish(request("free-site", { token: "good-token" }), { env: ENV, fetch: db.fetch });
  assert.equal(before.status, 200);
  const beforeBody = await before.json();
  assert.equal(beforeBody.freeSite.available, true);
  assert.equal(beforeBody.freeSite.usedAt, null);
  assert.equal(beforeBody.freeSite.price, "19 €");

  const first = await handlePublish(request("publish", {
    method: "POST",
    token: "good-token",
    body: { slug: "baeckerei-sommer", buildId: "build-owned", version: 1 },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(first.status, 200);
  const firstBody = await first.json();
  assert.equal(firstBody.ok, true);
  assert.equal(firstBody.freeSite.available, false);
  assert.equal(db.store.freeSites.length, 1);
  assert.ok(db.store.freeSites[0].used_at);
  assert.equal(db.store.freeSites[0].site_slug, "baeckerei-sommer");
  assert.ok(db.store.freeSites[0].site_id);

  const second = await handlePublish(request("publish", {
    method: "POST",
    token: "good-token",
    body: { slug: "baeckerei-zwei", buildId: "build-owned", version: 1 },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(second.status, 402);
  const secondBody = await second.json();
  assert.equal(secondBody.ok, false);
  assert.equal(secondBody.error.code, "FREE_USED");
  assert.equal(secondBody.error.message, "Your free site is used. Another published site costs 19 €.");
  assert.equal(db.store.published.length, 1, "the second site is not saved");

  const again = await handlePublish(request("publish", {
    method: "POST",
    token: "good-token",
    body: { slug: "baeckerei-sommer", buildId: "build-owned", version: 1 },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(again.status, 200, "updating the same address stays free");

  const after = await handlePublish(request("free-site", { token: "good-token" }), { env: ENV, fetch: db.fetch });
  const afterBody = await after.json();
  assert.equal(afterBody.freeSite.available, false);
  assert.equal(afterBody.freeSite.site.slug, "baeckerei-sommer");
});

test("a signed-out publish is unchanged and needs no free site", async () => {
  const db = makeBackend();
  const out = await handlePublish(request("publish", {
    method: "POST",
    key: "a".repeat(40),
    body: { slug: "ohne-konto", buildId: "build-1", version: 1 },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(out.status, 200);
  const payload = await out.json();
  assert.equal(payload.anon, true);
  assert.equal(payload.freeSite, null);
  assert.equal(db.store.freeSites.length, 0);
});

test("the free site is read only with a session", async () => {
  const db = makeBackend();
  const out = await handlePublish(request("free-site"), { env: ENV, fetch: db.fetch });
  assert.equal(out.status, 401);
});
