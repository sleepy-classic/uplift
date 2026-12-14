// Uplift — the free kept page and its private edit key. The key is checked on
// the server, bad colours keep the old value, and a taken name says so.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  EDIT_KEY_MESSAGE,
  HEADLINE_MAX,
  KEEP_FREE_LINE,
  KEEP_TAKEN_MESSAGE,
  LINE_MAX,
  cleanColors,
  colorRule,
  editFromHtml,
  editKeyRule,
  editPage,
  handlePublish,
  slugRule,
  slugify,
} from "../shared/publish.js";
import { hasKeyIn } from "../docs/assets/js/i18n.js";

const root = process.cwd();
const ENV = {
  SUPABASE_URL: "https://project.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  PUBLIC_ORIGIN: "https://uplift.test",
};
const KEY = "a".repeat(48);
const OTHER_KEY = "b".repeat(48);
const PAGE = `<!doctype html>
<html lang="en"><head><title>Test shop</title><meta name="description" content="A test shop.">
<style>:root{--bg:#fbf7ef;--ink:#18130e;--accent:#9a6828}</style></head>
<body><main><h1 id="hero-title">Old headline</h1><p class="hero-lede">Old short line</p></main></body></html>`;

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function makeBackend() {
  const store = { rows: [], posts: 0 };
  const backend = async (target, init = {}) => {
    const url = new URL(String(target));
    const method = String(init.method || "GET").toUpperCase();
    if (url.pathname === "/rest/v1/upl_published") {
      if (method === "GET") {
        let rows = [...store.rows];
        const slug = url.searchParams.get("slug")?.replace("eq.", "");
        const key = url.searchParams.get("edit_key_hash")?.replace("eq.", "");
        if (slug) rows = rows.filter((row) => row.slug === slug);
        if (key) rows = rows.filter((row) => row.edit_key_hash === key);
        return json(rows);
      }
      if (method === "POST") {
        store.posts += 1;
        const body = JSON.parse(String(init.body || "{}"));
        if (store.rows.some((row) => row.slug === body.slug)) return json({ error: "duplicate" }, 409);
        const row = { id: `row-${store.rows.length + 1}`, views: 0, created_at: new Date().toISOString(), ...body };
        store.rows.push(row);
        return json([row], 201);
      }
      if (method === "PATCH") {
        const body = JSON.parse(String(init.body || "{}"));
        const slug = url.searchParams.get("slug")?.replace("eq.", "");
        const id = url.searchParams.get("id")?.replace("eq.", "");
        const row = store.rows.find((entry) => (slug ? entry.slug === slug : entry.id === id));
        if (!row) return json({ error: "missing" }, 404);
        Object.assign(row, body);
        return json([row]);
      }
    }
    if (url.pathname === "/rest/v1/rpc/upl_publish_view") return json({ ok: true, views: 1 });
    return json({ error: "not found" }, 404);
  };
  return { store, backend };
}

async function call(backend, action, body, method = "POST", query = "") {
  const init = { method, headers: { accept: "application/json" } };
  if (method !== "GET") {
    init.headers["content-type"] = "application/json";
    init.body = JSON.stringify(body || {});
  }
  const request = new Request(`https://function.test/upl-publish?action=${action}${query}`, init);
  const response = await handlePublish(request, { env: ENV, fetch: backend });
  if (action === "serve") return { status: response.status, payload: null, response };
  return { status: response.status, payload: await response.json().catch(() => null), response };
}

// The dictionary is split per language now. These checks want all five.
{ const i18nAll = await import("../docs/assets/js/i18n.js"); if (i18nAll.loadAllLanguages) await i18nAll.loadAllLanguages(); if (i18nAll.loadAllHomeCopy) await i18nAll.loadAllHomeCopy(); }

test("the three wordings are exact", () => {
  assert.equal(KEEP_TAKEN_MESSAGE, "That name is taken. Try another.");
  assert.equal(EDIT_KEY_MESSAGE, "This key does not open a page.");
  assert.equal(KEEP_FREE_LINE, "Your page is free. It stays free.");
});

test("a name is lower case letters, numbers and dashes", () => {
  assert.equal(slugify("Bäckerei Sommer!"), "baeckerei-sommer");
  assert.equal(slugify("My  Page"), "my-page");
  assert.deepEqual(slugRule("ab"), {
    ok: false,
    slug: "ab",
    reason: "short",
    message: "Use at least 3 letters or numbers.",
  });
  const good = slugRule("My Shop 2026");
  assert.equal(good.ok, true);
  assert.equal(good.slug, "my-shop-2026");
});

test("a key is long, random hex, and only its hash is stored", async () => {
  assert.equal(editKeyRule(KEY).ok, true);
  assert.equal(editKeyRule("short").ok, false);
  assert.equal(editKeyRule("z".repeat(48)).ok, false);
  assert.equal(editKeyRule(KEY).message, "");
});

test("a bad colour falls back, a good colour lands", () => {
  assert.equal(colorRule("#ABC"), "#aabbcc");
  assert.equal(colorRule("red"), "");
  assert.deepEqual(
    cleanColors({ bg: "red", ink: "#123456", accent: "nope" }, { bg: "#fbf7ef", ink: "#18130e", accent: "#9a6828" }),
    { bg: "#fbf7ef", ink: "#123456", accent: "#9a6828" },
  );
});

test("the edit changes the words and keeps the one h1", () => {
  const next = editPage(PAGE, {
    headline: "New headline",
    line: "New short line",
    colors: { bg: "bad", ink: "#123abc", accent: "#ffcc00" },
  });
  assert.match(next, /<h1 id="hero-title">New headline<\/h1>/);
  assert.match(next, /<p class="hero-lede">New short line<\/p>/);
  assert.doesNotMatch(next, /Old headline/);
  assert.match(next, /<style id="uplift-edit">/);
  assert.match(next, /--bg:#fbf7ef !important/);
  assert.match(next, /--ink:#123abc !important/);
  assert.match(next, /--accent:#ffcc00 !important/);
  const again = editPage(next, { headline: "Third", line: "", colors: {} });
  assert.equal((again.match(/<style id="uplift-edit">/g) || []).length, 1);
});

test("the page starts with its own words and colours", () => {
  const edit = editFromHtml(PAGE);
  assert.equal(edit.headline, "Old headline");
  assert.equal(edit.line, "Old short line");
  assert.deepEqual(edit.colors, { bg: "#fbf7ef", ink: "#18130e", accent: "#9a6828" });
});

test("keep stores a free page, a hashed key and the footer line", async () => {
  const { store, backend } = makeBackend();
  const saved = await call(backend, "keep", { slug: "test-page", html: PAGE, key: KEY });
  assert.equal(saved.status, 200);
  assert.equal(saved.payload.ok, true);
  assert.equal(saved.payload.site.address, "https://uplift.test/s/test-page");
  assert.equal(saved.payload.freeLine, KEEP_FREE_LINE);
  assert.equal(store.rows.length, 1);
  const row = store.rows[0];
  assert.equal(row.expires_at, null);
  assert.match(row.edit_key_hash, /^[a-f0-9]{64}$/);
  assert.notEqual(row.edit_key_hash, KEY);
  assert.match(row.files["index.html"], /Made with Uplift/);
  assert.match(row.files["index.html"], /href="https:\/\/uplift.test"/);
  assert.equal(row.edit.headline, "Old headline");
  assert.equal(row.edit.colors.bg, "#fbf7ef");
});

test("a taken name says the exact line", async () => {
  const { backend } = makeBackend();
  assert.equal((await call(backend, "keep", { slug: "test-page", html: PAGE, key: KEY })).status, 200);
  const taken = await call(backend, "keep", { slug: "test-page", html: PAGE, key: OTHER_KEY });
  assert.equal(taken.status, 409);
  assert.equal(taken.payload.error.message, "That name is taken. Try another.");
});

test("an unknown key says the exact line and nothing else", async () => {
  const { backend } = makeBackend();
  await call(backend, "keep", { slug: "test-page", html: PAGE, key: KEY });
  const unknown = await call(backend, "edit-load", { key: OTHER_KEY });
  assert.equal(unknown.status, 404);
  assert.equal(unknown.payload.error.code, "KEY");
  assert.equal(unknown.payload.error.message, "This key does not open a page.");
  assert.deepEqual(Object.keys(unknown.payload), ["ok", "error"]);
});

test("the right key loads the page", async () => {
  const { backend } = makeBackend();
  await call(backend, "keep", { slug: "test-page", html: PAGE, key: KEY });
  const loaded = await call(backend, "edit-load", { key: KEY });
  assert.equal(loaded.status, 200);
  assert.equal(loaded.payload.ok, true);
  assert.equal(loaded.payload.site.address, "https://uplift.test/s/test-page");
  assert.equal(loaded.payload.edit.headline, "Old headline");
});

test("a save changes the live page and falls back on a bad colour", async () => {
  const { backend } = makeBackend();
  await call(backend, "keep", { slug: "test-page", html: PAGE, key: KEY });
  const saved = await call(backend, "edit-save", {
    key: KEY,
    headline: "Fresh headline",
    line: "Fresh short line",
    colors: { bg: "not-a-colour", ink: "#123abc", accent: "#ffcc00" },
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.payload.edit.headline, "Fresh headline");
  assert.equal(saved.payload.edit.colors.bg, "#fbf7ef");
  assert.equal(saved.payload.edit.colors.ink, "#123abc");
  const live = await call(backend, "serve", null, "GET", "&slug=test-page&file=index.html");
  assert.equal(live.status, 200);
  const html = await live.response.text();
  assert.match(html, /Fresh headline/);
  assert.match(html, /Fresh short line/);
  assert.match(html, /--ink:#123abc !important/);
  assert.match(html, /Made with Uplift/);
});

test("the headline and line limits are in the server and on the page", async () => {
  assert.equal(HEADLINE_MAX, 64);
  assert.equal(LINE_MAX, 140);
  const { backend } = makeBackend();
  await call(backend, "keep", { slug: "test-page", html: PAGE, key: KEY });
  const saved = await call(backend, "edit-save", { key: KEY, headline: "x".repeat(120), line: "y".repeat(300), colors: {} });
  assert.equal(saved.payload.edit.headline.length, 64);
  assert.equal(saved.payload.edit.line.length, 140);
  const html = await readFile(path.join(root, "docs/edit.html"), "utf8");
  assert.match(html, /id="edit-headline"[^>]*maxlength="64"/);
  assert.match(html, /id="edit-line"[^>]*maxlength="140"/);
  assert.match(html, /id="edit-headline-hint"[^>]*data-i18n="edit.headlineHint"/);
  assert.match(html, /id="edit-line-hint"[^>]*data-i18n="edit.lineHint"/);
});

test("the keep flow starts at the result and lands on the private page", async () => {
  const resultHtml = await readFile(path.join(root, "docs/result.html"), "utf8");
  const resultJs = await readFile(path.join(root, "docs/assets/js/result.js"), "utf8");
  const keepHtml = await readFile(path.join(root, "docs/keep.html"), "utf8");
  const keepJs = await readFile(path.join(root, "docs/assets/js/keep.js"), "utf8");
  const editHtml = await readFile(path.join(root, "docs/edit.html"), "utf8");
  const worker = await readFile(path.join(root, "worker/index.js"), "utf8");
  assert.match(resultHtml, /data-keep-upgrade[^>]*data-i18n="upgrade\.freeKeep"/);
  assert.match(resultJs, /uplift:keep:html/);
  assert.match(resultJs, /"\/keep"/);
  assert.match(keepHtml, /data-keep-form/);
  assert.match(keepHtml, /data-i18n="freeKeep\.free"/);
  assert.match(keepJs, /action=keep/);
  assert.match(keepJs, /\/edit\/\$\{key\}/);
  assert.match(editHtml, /data-edit-copy/);
  assert.match(editHtml, /data-i18n="edit\.copy"/);
  assert.match(editHtml, /data-i18n="edit\.free"/);
  assert.match(worker, /url\.pathname === "\/keep"/);
  assert.ok(worker.includes("/^\\/edit\\/"));
});

test("the new lines exist in all five languages", () => {
  const keys = [
    "upgrade.freeKeep",
    "freeKeep.metaTitle", "freeKeep.eyebrow", "freeKeep.title", "freeKeep.lede", "freeKeep.label",
    "freeKeep.rules", "freeKeep.cta", "freeKeep.taken", "freeKeep.working", "freeKeep.error",
    "freeKeep.empty", "freeKeep.back", "freeKeep.free", "freeKeep.note",
    "edit.metaTitle", "edit.eyebrow", "edit.title", "edit.keyNote", "edit.live", "edit.copy",
    "edit.copied", "edit.copyError", "edit.headline", "edit.headlineHint", "edit.line",
    "edit.lineHint", "edit.colors", "edit.bg", "edit.ink", "edit.accent", "edit.save",
    "edit.saving", "edit.saved", "edit.error", "edit.unknown", "edit.free", "edit.open", "edit.loading",
  ];
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    for (const key of keys) assert.ok(hasKeyIn(key, lang), `${key} in ${lang}`);
  }
  for (const lang of ["de", "es", "fr", "tr"]) {
    assert.notEqual(hasKeyIn("edit.unknown", lang), false);
  }
});
