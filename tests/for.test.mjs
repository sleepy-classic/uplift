// Uplift — the five kinds of business: real pages, real wall examples, an
// honest empty line, the chips and the five languages.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  CATEGORIES,
  CATEGORY_SLUGS,
  categoryForSite,
  categoryFromSearch,
  categoryStyle,
  examplesFor,
  rememberCategory,
  storedCategory,
  withCategory,
} from "../docs/assets/js/categories.js";
import { hasKeyIn } from "../docs/assets/js/i18n.js";

const root = process.cwd();
const LANGS = ["en", "de", "es", "fr", "tr"];

const WALL = [
  { host: "baeckerei-sommer.de", title: "Bäckerei Sommer", scoreBefore: 58, scoreAfter: 91, when: "2026-12-11T08:01:51Z" },
  { host: "cafe-morgen.de", title: "Café Morgen", scoreBefore: 74, scoreAfter: 79, when: "2026-12-11T08:02:01Z" },
  { host: "elektro-meyer.de", title: "Elektro Meyer", scoreBefore: 64, scoreAfter: 88, when: "2026-12-11T08:01:53Z" },
  { host: "dachdecker-innung.de", title: "Dachdecker-Innung", scoreBefore: 93, scoreAfter: 100, when: "2026-12-11T08:01:55Z" },
  { host: "druckerei-werk.de", title: "Druckerei Werk", scoreBefore: 62, scoreAfter: 70, when: "2026-12-11T08:01:59Z" },
  { host: "hof-linden.de", title: "Hof Linde", scoreBefore: 55, scoreAfter: 74, when: "2026-12-11T08:01:57Z" },
  { host: "studio-kran.de", title: "Studio Kran", scoreBefore: 80, scoreAfter: 86, when: "2026-12-11T08:01:58Z" },
  { host: "elektro-meyer.de", title: "Elektro Meyer", scoreBefore: 64, scoreAfter: 88, when: "2026-12-10T08:00:00Z" },
];

// The dictionary is split per language now. These checks want all five.
{ const i18nAll = await import("../docs/assets/js/i18n.js"); if (i18nAll.loadAllLanguages) await i18nAll.loadAllLanguages(); if (i18nAll.loadAllHomeCopy) await i18nAll.loadAllHomeCopy(); }

test("the five slugs are exact", () => {
  assert.deepEqual(CATEGORY_SLUGS, ["gastronomie", "handwerk", "friseur", "praxis", "shop"]);
  assert.equal(CATEGORIES.length, 5);
});

test("each slug has a real page at its clean address", async () => {
  for (const slug of CATEGORY_SLUGS) {
    const html = await readFile(path.join(root, `docs/for/${slug}/index.html`), "utf8");
    assert.match(html, new RegExp(`data-for="${slug}"`), `${slug} names its kind`);
    assert.match(html, new RegExp(`data-i18n-html="for\\.${slug}\\.title"`), `${slug} has a headline`);
    assert.match(html, new RegExp(`href="/\\?for=${slug}#top"`), `${slug} sends the button to the home address box`);
    assert.match(html, /data-i18n="for\.cta"/);
    assert.match(html, /data-for-examples/);
    assert.match(html, /data-for-empty/);
    assert.match(html, /data-i18n="for\.empty"/);
    assert.equal((html.match(/class="for-line"/g) || []).length, 3, `${slug} has three lines`);
  }
});

test("the worker serves every category at a clean address", async () => {
  const worker = await readFile(path.join(root, "worker/index.js"), "utf8");
  for (const slug of CATEGORY_SLUGS) {
    assert.match(worker, new RegExp(`"${slug}"`), `${slug} is in the route list`);
  }
  assert.match(worker, /\/\^\\\/for\\\/\(\[a-z-\]\+\)\\\/\?\$\//);
  assert.match(worker, /`\/for\/\$\{forMatch\[1\]\}\/index\.html`/);
});

test("a wall page belongs to one kind only when its words say so", () => {
  assert.equal(categoryForSite({ host: "cafe-morgen.de" }), "gastronomie");
  assert.equal(categoryForSite({ host: "baeckerei-sommer.de" }), "gastronomie");
  assert.equal(categoryForSite({ host: "elektro-meyer.de" }), "handwerk");
  assert.equal(categoryForSite({ host: "druckerei-werk.de" }), "handwerk");
  assert.equal(categoryForSite({ host: "hof-linden.de" }), "shop");
  assert.equal(categoryForSite({ host: "studio-kran.de" }), "");
});

test("the wall gives three real examples, newest first and once per host", () => {
  const trades = examplesFor(WALL, "handwerk");
  assert.deepEqual(trades.map((site) => site.host), ["druckerei-werk.de", "dachdecker-innung.de", "elektro-meyer.de"]);
  assert.equal(examplesFor(WALL, "handwerk").length, 3);
  assert.equal(examplesFor(WALL, "handwerk", 1).length, 1);
  assert.deepEqual(examplesFor(WALL, "gastronomie").map((site) => site.host), ["cafe-morgen.de", "baeckerei-sommer.de"]);
  assert.deepEqual(examplesFor(WALL, "shop").map((site) => site.host), ["hof-linden.de"]);
});

test("a kind with no wall page says so and shows no card", () => {
  assert.deepEqual(examplesFor(WALL, "friseur"), []);
  assert.deepEqual(examplesFor(WALL, "praxis"), []);
  assert.deepEqual(examplesFor(WALL, "garten"), []);
});

test("the empty line exists in every language", () => {
  for (const lang of LANGS) {
    assert.ok(hasKeyIn("for.empty", lang), `for.empty in ${lang}`);
    assert.ok(hasKeyIn("for.error", lang), `for.error in ${lang}`);
  }
});

test("the home page carries five chips to the five pages", async () => {
  const html = await readFile(path.join(root, "docs/index.html"), "utf8");
  const row = html.match(/<nav class="for-row"[\s\S]*?<\/nav>/)?.[0] || "";
  assert.ok(row, "the chip row is under the numbers");
  for (const slug of CATEGORY_SLUGS) {
    assert.match(row, new RegExp(`href="/for/${slug}"`), `${slug} chip`);
    assert.match(row, new RegExp(`data-i18n="for\\.chip\\.${slug}"`), `${slug} chip label`);
  }
  assert.equal((row.match(/class="for-chip"/g) || []).length, 5);
});

test("the headlines, three lines and chips exist in all five languages", () => {
  const shared = [
    "for.eyebrow",
    "for.wrongTitle",
    "for.wrongLede",
    "for.examplesTitle",
    "for.examplesLede",
    "for.cta",
    "for.note",
    "for.card",
    "for.chipLabel",
    "for.empty",
    "for.noscript",
  ];
  for (const lang of LANGS) {
    for (const key of shared) assert.ok(hasKeyIn(key, lang), `${key} in ${lang}`);
    for (const slug of CATEGORY_SLUGS) {
      for (const key of [`for.${slug}.title`, `for.${slug}.lede`, `for.${slug}.wrong1`, `for.${slug}.wrong2`, `for.${slug}.wrong3`, `for.chip.${slug}`]) {
        assert.ok(hasKeyIn(key, lang), `${key} in ${lang}`);
      }
    }
  }
});

test("the address box carries the category to the result", () => {
  assert.equal(withCategory("u=example.com", "gastronomie"), "u=example.com&for=gastronomie");
  assert.equal(withCategory("#u=example.com", "shop"), "u=example.com&for=shop");
  assert.equal(withCategory("u=example.com", "garten"), "u=example.com");
  assert.equal(categoryFromSearch("?for=handwerk"), "handwerk");
  assert.equal(categoryFromSearch("?for=garten"), "");
  assert.equal(categoryFromSearch("?other=1"), "");
});

test("the remembered category is one of the five, or nothing", () => {
  const memory = new Map();
  const storage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  };
  assert.equal(storedCategory(storage), "");
  assert.equal(rememberCategory("praxis", storage), "praxis");
  assert.equal(storedCategory(storage), "praxis");
  assert.equal(rememberCategory("garten", storage), "");
  assert.equal(storedCategory(storage), "praxis");
});

test("each kind starts the check with a real example look", async () => {
  const result = await readFile(path.join(root, "docs/result.html"), "utf8");
  for (const category of CATEGORIES) {
    assert.ok(category.style, `${category.slug} has a look`);
    assert.match(result, new RegExp(`data-preview-style="${category.style}"`), `${category.slug} maps to a real look`);
    assert.equal(categoryStyle(category.slug), category.style);
  }
  assert.equal(categoryStyle("garten"), "");
});
