// Uplift — /search: the matching rule, filters together, the empty line and a
// link that opens the same results.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  EMPTY_LINE,
  PAGE_SIZE,
  filterSites,
  inBand,
  matchesSite,
  readSearch,
  searchParamsFor,
} from "../docs/assets/js/search-core.js";

const SITES = [
  { host: "baeckerei-sommer.de", title: "Bäckerei Sommer", score: 91, before: 58, after: 91, style: "brand", styleName: "Brand", when: "2026-12-11T08:02:01Z", tookUpgrade: true },
  { host: "elektro-meyer.de", title: "Meyer IT & Elektro", score: 88, before: 64, after: 88, style: "aurora", styleName: "Aurora", when: "2026-12-11T08:01:53Z", tookUpgrade: true },
  { host: "cafe-morgen.de", title: "Café Morgen", score: 79, before: 74, after: 79, style: "brand", styleName: "Brand", when: "2026-12-11T08:02:01Z", tookUpgrade: true },
  { host: "studio-kran.de", title: "Studio Kran", score: 86, before: 80, after: 86, style: "chrome", styleName: "Chrome", when: "2026-12-10T08:01:58Z", tookUpgrade: true },
  { host: "klein-betrieb.de", title: "Klein Betrieb", score: 41, before: 41, after: 41, style: "brand", styleName: "Brand", when: "2026-12-09T08:01:58Z", tookUpgrade: false },
];

test("a part of a word is enough, and case does not matter", () => {
  assert.equal(matchesSite(SITES[0], "baeck"), true);
  assert.equal(matchesSite(SITES[0], "BAECK"), true);
  assert.equal(matchesSite(SITES[0], "sommer"), true);
  assert.equal(matchesSite(SITES[0], "bäckerei"), true);
  assert.equal(matchesSite(SITES[0], "aurora"), false);
  assert.equal(matchesSite(SITES[1], "aurora"), true);
  assert.equal(matchesSite(SITES[0], ""), true);
});

test("the style, score band and page kind work together", () => {
  const found = filterSites(SITES, { style: "brand", band: "high", kind: "upgrade" });
  assert.deepEqual(found.map((site) => site.host), ["baeckerei-sommer.de"]);
  assert.equal(filterSites(SITES, { style: "brand", kind: "check" }).length, 1);
  assert.equal(filterSites(SITES, { band: "low" }).length, 1);
  assert.equal(inBand(80, "high"), true);
  assert.equal(inBand(79, "high"), false);
  assert.equal(inBand(50, "mid"), true);
  assert.equal(inBand(49, "mid"), false);
  assert.equal(inBand(49, "low"), true);
});

test("the empty result has one exact sentence", () => {
  assert.equal(EMPTY_LINE, "Nothing matches that yet.");
  assert.equal(filterSites(SITES, { q: "nichts-hier" }).length, 0);
});

test("a search link opens the same words and filters", () => {
  const state = readSearch("?q=baeck&style=brand&band=high&kind=upgrade");
  assert.deepEqual(state, { q: "baeck", style: "brand", band: "high", kind: "upgrade" });
  assert.equal(searchParamsFor(state), "q=baeck&style=brand&band=high&kind=upgrade");
  assert.deepEqual(readSearch(`?${searchParamsFor(state)}`), state);
  assert.deepEqual(readSearch("?band=wrong&kind=wrong"), { q: "", style: "all", band: "all", kind: "all" });
});

test("no words shows everything, newest first", () => {
  const found = filterSites(SITES, {});
  assert.equal(found.length, SITES.length);
  assert.equal(found[0].host, "baeckerei-sommer.de");
  assert.equal(found.at(-1).host, "klein-betrieb.de");
  assert.equal(PAGE_SIZE, 20);
});

test("the page carries the exact empty text and the small boxes", () => {
  const html = readFileSync(new URL("../docs/search.html", import.meta.url), "utf8");
  assert.match(html, /data-i18n="search\.empty">Nothing matches that yet\.</);
  assert.match(html, /data-search-input/);
  assert.match(html, /data-style-pills/);
  assert.match(html, /data-band-pills/);
  assert.match(html, /data-kind-pills/);
  const wall = readFileSync(new URL("../docs/wall.html", import.meta.url), "utf8");
  const best = readFileSync(new URL("../docs/best.html", import.meta.url), "utf8");
  assert.match(wall, /action="\/search"/);
  assert.match(best, /action="\/search"/);
});

test("the prebuilt index has one row per host", () => {
  const data = JSON.parse(readFileSync(new URL("../docs/search-index.json", import.meta.url), "utf8"));
  assert.ok(Array.isArray(data.sites));
  assert.ok(data.sites.length > 0);
  const hosts = new Set(data.sites.map((site) => site.host));
  assert.equal(hosts.size, data.sites.length);
  for (const site of data.sites) {
    assert.ok(site.host && site.styleName && site.when);
    assert.ok(site.score >= 0 && site.score <= 100);
  }
});
