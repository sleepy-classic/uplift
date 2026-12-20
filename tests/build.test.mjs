// Uplift — the builder. Pure files, real scores, one-page changes, versions,
// the signed-out key, the free plan and the zip.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { handleBuild, createSite, applyChange, scoreFiles, zipFiles, PAGE_FILES } from "../shared/build.js";

const root = path.resolve(import.meta.dirname, "..");

const BRIEFS = {
  de: "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen",
  en: "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders",
};

test("the build screen has one glass brief, eleven styles, the language switch and the gold button", async () => {
  const html = await readFile(path.join(root, "docs/build.html"), "utf8");
  const css = await readFile(path.join(root, "docs/assets/css/build.css"), "utf8");
  const js = await readFile(path.join(root, "docs/assets/js/build.js"), "utf8");
  assert.equal((html.match(/<button class="style-chip"/g) || []).length, 11);
  assert.match(html, /data-builder/);
  assert.match(html, /type="file" accept="image\/jpeg,image\/png,image\/webp"/);
  assert.match(html, /data-build-lang="en"/);
  assert.match(html, /data-build-lang="de"/);
  assert.match(html, /data-surprise/);
  assert.match(html, /data-build-submit/);
  assert.match(html, /data-keep-dialog/);
  assert.match(css, /build-submit/);
  assert.match(css, /\.preview-frame/);
  assert.match(css, /max-width: 390px/);
  assert.match(js, /querySelectorAll\("span\[data-version\]"\)/);
  assert.doesNotMatch(js, /document\.querySelectorAll\("\[data-version\]"\)/);
  assert.match(js, /querySelectorAll\("button\[data-device\]"\)/);
  assert.doesNotMatch(js, /querySelectorAll\("\[data-device\]"\)/);
  assert.doesNotMatch(html + js, /tokens|model/i);
});

test("a bakery becomes seven pages in German and English, each at 100", () => {
  for (const lang of ["de", "en"]) {
    const site = createSite({ brief: BRIEFS[lang], style: "brand", language: lang });
    assert.equal(site.language, lang);
    assert.equal(site.score, 100);
    assert.deepEqual(Object.keys(site.pages).sort(), [...PAGE_FILES].sort());
    assert.equal(PAGE_FILES.length, 7);
    for (const file of PAGE_FILES) assert.equal(site.pages[file].score, 100, `${lang} ${file} must pass`);
    assert.match(site.files["index.html"], /<html lang="(de|en)"[^>]*>/);
    assert.match(site.files["index.html"], new RegExp(lang === "de" ? "dunkles Brot" : "dark bread", "i"));
    assert.match(site.files["index.html"], /6:30|6:30/);
    assert.ok(site.files["assets/style.css"].includes("--accent:"));
    assert.ok(site.files["assets/site.js"].includes("data-year"));
    assert.ok(site.placeholders.some((item) => item.id === "address"));
    assert.ok(!site.placeholders.some((item) => item.id === "hours"), "given hours are not a placeholder");
    }
});

test("a short one-line brief still makes six full pages, not a thin page", () => {
  for (const [briefText, language] of [["a bakery in Leipzig", "en"], ["eine Bäckerei in Leipzig", "de"], ["a bakery", "en"]]) {
    const site = createSite({ brief: briefText, style: "brand", language });
    assert.equal(site.score, 100, `${briefText}: ${Object.entries(site.pages).map(([file, page]) => `${file} ${page.score}`).join(", ")}`);
  }
});

test("the chosen style, seed and palette set the page tokens", () => {
  const plain = createSite({ brief: BRIEFS.en, style: "neon", language: "en" });
  const seeded = createSite({ brief: BRIEFS.en, style: "neon", seed: "#1f6b4a", language: "en" });
  const palette = createSite({
    brief: BRIEFS.en,
    style: "aurora",
    language: "en",
    image: { name: "logo.png", type: "image/png", data: "aGVsbG8=", palette: ["#c2412d"] },
  });
  assert.match(plain.files["assets/style.css"], /--display: [^;]+;/);
  assert.match(plain.files["assets/style.css"], /--text: [^;]+;/);
  assert.ok(plain.design && plain.design.key);
  assert.match(plain.files["assets/style.css"], /--accent: #[0-9a-f]{6}/);
  assert.match(seeded.files["assets/style.css"], /--accent: #1f6b4a/);
  assert.match(palette.files["assets/style.css"], /--accent: #c2412d/);
  assert.match(palette.files["assets/style.css"], /object-fit: contain/);
});

test("a change touches only the page it needs and keeps the rest byte for byte", () => {
  const site = createSite({ brief: BRIEFS.en, style: "brand", language: "en" });
  const hero = applyChange(site.files, { ...site, language: "en" }, "make the hero bolder");
  assert.deepEqual(Object.keys(hero.files).filter((file) => hero.files[file] !== site.files[file]), ["index.html"]);
  assert.equal(scoreFiles(hero.files).score, 100);

  const prices = applyChange(site.files, { ...site, language: "en" }, "add a prices table");
  assert.deepEqual(Object.keys(prices.files).filter((file) => prices.files[file] !== site.files[file]), ["services.html"]);
  assert.match(prices.files["services.html"], /price-table/);
  assert.equal(scoreFiles(prices.files).score, 100);

  const green = applyChange(site.files, { ...site, language: "en" }, "use green");
  assert.deepEqual(Object.keys(green.files).filter((file) => green.files[file] !== site.files[file]), ["assets/style.css"]);
  assert.match(green.files["assets/style.css"], /#1f6b4a/);
});

test("the service worker never caches a published site", async () => {
  const sw = await readFile(path.join(root, "docs/sw.js"), "utf8");
  assert.ok(sw.includes('url.pathname.startsWith("/s/")'));
});

test("the worker has the builder door, the cookie and the new cache", async () => {
  const worker = await readFile(path.join(root, "worker/index.js"), "utf8");
  const sw = await readFile(path.join(root, "docs/sw.js"), "utf8");
  assert.match(worker, /url\.pathname === "\/build"/);
  assert.match(worker, /url\.pathname === "\/build\/api"/);
  assert.match(worker, /x-uplift-build/);
  assert.match(worker, /HttpOnly/);
  assert.match(worker, /delete payload\.buildKey/);
  assert.match(sw, /uplift-\$\{VERSION\}-\d+/);
  // The precache holds the offline floor only. Everything else is cached as it
  // is used, so a new worker starts at once instead of downloading the site.
  const precache = /const PRECACHE = \[([\s\S]*?)\];/.exec(sw)?.[1] ?? "";
  assert.ok(precache.split("\n").filter((line) => line.trim().startsWith("\"")).length <= 8, "the precache list stays small");
  assert.match(sw, /cache\.put\(request, copy\)/);
});

test("the zip contains the real pages and the two assets", () => {
  const site = createSite({ brief: BRIEFS.en, style: "brand", language: "en" });
  const zip = zipFiles(site.files);
  const names = [];
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  for (let at = 0; at + 30 < zip.length; at += 1) {
    if (view.getUint32(at, true) !== 0x04034b50) continue;
    const nameLength = view.getUint16(at + 26, true);
    names.push(new TextDecoder().decode(zip.slice(at + 30, at + 30 + nameLength)));
    at += 29 + nameLength + view.getUint32(at + 18, true);
  }
  assert.deepEqual(names.sort(), ["about.html", "accessibility.html", "assets/site.js", "assets/style.css", "contact.html", "datenschutz.html", "impressum.html", "index.html", "services.html"]);
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50);
});

function backend() {
  const store = { rows: [], waitlist: [] };
  let sequence = 0;
  const response = (payload, status = 200, headers = {}) => new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
  const fetch = async (url, init = {}) => {
    const target = new URL(url);
    const method = (init.method || "GET").toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;
    if (target.pathname.endsWith("/auth/v1/user")) return response({ id: "owner-1" });
    if (target.pathname.endsWith("/rest/v1/upl_settings")) return response([{ free_site_limit: 1 }]);
    if (target.pathname.endsWith("/rest/v1/upl_waitlist")) {
      if (method === "POST") store.waitlist.push(body);
      return new Response("", { status: 200 });
    }
    if (target.pathname.endsWith("/functions/v1/upl-mail")) {
      store.mail = [...(store.mail || []), body];
      return response({ ok: true });
    }
    if (target.pathname.endsWith("/rest/v1/upl_builds")) {
      if (method === "POST") {
        sequence += 1;
        const row = { id: `build-${sequence}`, created_at: new Date().toISOString(), ...body };
        store.rows.push(row);
        return response([row], 201);
      }
      if (method === "DELETE") {
        const limit = Number(target.searchParams.get("version")?.replace("lt.", ""));
        store.rows = store.rows.filter((row) => !Number.isFinite(limit) || Number(row.version) >= limit);
        return new Response("", { status: 200 });
      }
      let rows = [...store.rows];
      const owner = target.searchParams.get("owner_id")?.replace("eq.", "");
      const key = target.searchParams.get("build_key")?.replace("eq.", "");
      if (owner) rows = rows.filter((row) => row.owner_id === owner);
      if (key) rows = rows.filter((row) => row.build_key === key);
      const id = target.searchParams.get("id")?.replace("eq.", "");
      if (id) rows = rows.filter((row) => row.id === id);
      const since = target.searchParams.get("created_at")?.replace("gte.", "");
      if (since) rows = rows.filter((row) => row.created_at >= since);
      rows.sort((a, b) => Number(b.version) - Number(a.version));
      return response(rows);
    }
    return new Response("not found", { status: 404 });
  };
  return { store, fetch };
}

const ENV = { SUPABASE_URL: "https://project.test", SUPABASE_SERVICE_ROLE_KEY: "service", SUPABASE_ANON_KEY: "anon" };
const brief = BRIEFS.en;

function request(action, { method = "GET", body, key = "", auth = "" } = {}) {
  const headers = { origin: "https://uplift-nro00c.freebuff.site", "x-forwarded-for": "203.0.113.7" };
  if (key) headers["x-uplift-build"] = key;
  if (auth) headers.authorization = `Bearer ${auth}`;
  if (body) headers["content-type"] = "application/json";
  return new Request(`https://project.test/functions/v1/upl-build?action=${action}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

test("a signed-out build gets a random key, cannot make a second one, and can change", async () => {
  const db = backend();
  const first = await handleBuild(request("build", { method: "POST", body: { brief, style: "brand", language: "en" } }), { env: ENV, fetch: db.fetch });
  assert.equal(first.status, 200);
  const payload = await first.json();
  assert.equal(payload.anon, true);
  assert.match(payload.buildKey, /^[a-f0-9]{40,64}$/);
  assert.equal(payload.build.score, 100);
  assert.equal(payload.build.files["index.html"].includes("<title>"), true);

  const blocked = await handleBuild(request("build", { method: "POST", key: payload.buildKey, body: { brief, style: "brand", language: "en" } }), { env: ENV, fetch: db.fetch });
  assert.equal(blocked.status, 409);
  assert.match((await blocked.json()).error.message, /one free build/i);
  assert.equal(db.store.rows.length, 1);

  const changed = await handleBuild(request("change", {
    method: "POST",
    key: payload.buildKey,
    body: { change: "make the hero bolder", version: 1 },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(changed.status, 200);
  const next = await changed.json();
  assert.equal(next.build.version, 2);
  assert.equal(next.versions.length, 2);
  assert.equal(next.changedPage, "index.html");
  assert.equal(next.build.files["services.html"], payload.build.files["services.html"]);
});

test("the signed-out build is private to its key, expires after 24 hours, and can keep an email", async () => {
  const db = backend();
  const created = await (await handleBuild(request("build", { method: "POST", body: { brief, style: "brand", language: "en" } }), { env: ENV, fetch: db.fetch })).json();
  const key = created.buildKey;
  const privateRead = await handleBuild(request("get"), { env: ENV, fetch: db.fetch });
  assert.equal(privateRead.status, 401);
  const read = await handleBuild(request("get", { key }), { env: ENV, fetch: db.fetch });
  assert.equal(read.status, 200);
  const kept = await handleBuild(request("keep", { method: "POST", key, body: { email: "mail@shop.de" } }), { env: ENV, fetch: db.fetch });
  assert.equal(kept.status, 200);
  assert.equal(db.store.waitlist[0].source, "build");
  db.store.rows[0].expires_at = new Date(Date.now() - 1000).toISOString();
  const expired = await handleBuild(request("get", { key }), { env: ENV, fetch: db.fetch });
  assert.equal(expired.status, 404);
  const fresh = await handleBuild(request("build", { method: "POST", key, body: { brief, style: "brand", language: "en" } }), { env: ENV, fetch: db.fetch });
  assert.equal(fresh.status, 200);
  const freshPayload = await fresh.json();
  assert.notEqual(freshPayload.buildKey, key);
  assert.equal(freshPayload.build.version, 1);
});

test("an account reads only its own builds and hits the owner's free limit", async () => {
  const db = backend();
  const built = await handleBuild(request("build", { method: "POST", auth: "good", body: { brief, style: "brand", language: "en" } }), { env: ENV, fetch: db.fetch });
  assert.equal(built.status, 200);
  const body = await built.json();
  assert.equal(body.anon, false);
  assert.equal(body.buildKey, undefined);
  const list = await handleBuild(request("list", { auth: "good" }), { env: ENV, fetch: db.fetch });
  assert.equal(list.status, 200);
  const listed = await list.json();
  assert.equal(listed.builds.length, 1);
  assert.equal(listed.builds[0].score, 100);
  const anonList = await handleBuild(request("list"), { env: ENV, fetch: db.fetch });
  assert.equal(anonList.status, 401);

  const second = await handleBuild(request("build", { method: "POST", auth: "good", body: { brief, style: "brand", language: "en" } }), { env: ENV, fetch: db.fetch });
  assert.equal(second.status, 403);
  assert.match((await second.json()).error.message, /free plan/i);
});

test("five versions stay, older ones go, and the zip is a zip", async () => {
  const db = backend();
  const first = await (await handleBuild(request("build", { method: "POST", body: { brief, style: "brand", language: "en" } }), { env: ENV, fetch: db.fetch })).json();
  let key = first.buildKey;
  let payload = first;
  for (let i = 0; i < 5; i += 1) {
    const response = await handleBuild(request("change", {
      method: "POST",
      key,
      body: { change: `make the hero bolder ${i}`, version: payload.build.version },
    }), { env: ENV, fetch: db.fetch });
    assert.equal(response.status, 200, await response.clone().text());
    payload = await response.json();
    key = key || payload.buildKey;
  }
  assert.equal(payload.versions.length, 5);
  assert.ok(db.store.rows.every((row) => Number(row.version) >= 2));
  const zip = await handleBuild(request("zip", { key, query: "&version=" + payload.build.version }), { env: ENV, fetch: db.fetch });
  assert.equal(zip.status, 200);
  assert.equal(zip.headers.get("content-type"), "application/zip");
  const bytes = new Uint8Array(await zip.arrayBuffer());
  const text = new TextDecoder().decode(bytes);
  assert.match(text, /index\.html/);
  assert.match(text, /assets\/style\.css/);
  assert.doesNotMatch(text, /lorem ipsum/i);
});

test("legal details are stored with the build and stay through a change", async () => {
  const db = backend();
  const legal = {
    name: "Bäckerei Sommer e.K.",
    street: "Hauptstraße 12",
    postcode: "04109",
    city: "Leipzig",
    email: "hallo@baeckerei-sommer.de",
    vatId: "DE123456789",
  };
  const built = await handleBuild(request("build", { method: "POST", body: { brief, style: "brand", language: "en", legal } }), { env: ENV, fetch: db.fetch });
  assert.equal(built.status, 200);
  const payload = await built.json();
  assert.deepEqual(payload.build.legal, legal);
  assert.deepEqual(db.store.rows[0].legal, legal);
  assert.ok(payload.build.files["impressum.html"].includes("Hauptstraße 12"));
  assert.ok(payload.build.files["datenschutz.html"].includes("hallo@baeckerei-sommer.de"));

  const read = await handleBuild(request("get", { key: payload.buildKey }), { env: ENV, fetch: db.fetch });
  assert.equal(read.status, 200);
  assert.deepEqual((await read.json()).build.legal, legal);

  const changed = await handleBuild(request("change", {
    method: "POST",
    key: payload.buildKey,
    body: { change: "make the hero bolder", version: 1 },
  }), { env: ENV, fetch: db.fetch });
  assert.equal(changed.status, 200);
  const next = await changed.json();
  assert.deepEqual(next.build.legal, legal);
  assert.ok(next.build.files["impressum.html"].includes("Bäckerei Sommer e.K."));
});
