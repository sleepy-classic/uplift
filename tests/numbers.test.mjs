// Uplift 1.48.6 — the public numbers. Real counts, a two-minute worker cache,
// a quiet hidden state and five language labels.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import worker, { clearNumbersCache, NUMBERS_CACHE_SECONDS } from "../worker/index.js";
import { countAt, visibleNumbers, weekSeries } from "../docs/assets/js/numbers.js";
import { HOME_LANGS, hasKeyIn } from "../docs/assets/js/i18n.js";

const root = process.cwd();
const html = readFileSync(join(root, "docs/numbers.html"), "utf8");
const home = readFileSync(join(root, "docs/index.html"), "utf8");

// The dictionary is split per language now. These checks want all five.
{ const i18nAll = await import("../docs/assets/js/i18n.js"); if (i18nAll.loadAllLanguages) await i18nAll.loadAllLanguages(); if (i18nAll.loadAllHomeCopy) await i18nAll.loadAllHomeCopy(); }

test("the count-up ends exactly on the real number", () => {
  assert.equal(countAt(0, 0), 0);
  assert.equal(countAt(1234, 0), 0);
  assert.equal(countAt(1234, 1), 1234);
  assert.equal(countAt(1234, 0.5), 1080);
  assert.equal(countAt(7, 2), 7);
});

test("all zero numbers hide the strip, one real number shows it", () => {
  assert.equal(visibleNumbers({ checks: { total: 0 }, upgrades: { total: 0 }, published: 0 }), null);
  assert.equal(visibleNumbers(null), null);
  assert.deepEqual(
    visibleNumbers({ checks: { total: 2 }, upgrades: { total: 0 }, published: 0 }),
    { checks: 2, upgrades: 0, published: 0 },
  );
  assert.deepEqual(
    visibleNumbers({ checks: { total: 2 }, upgrades: { total: 3 }, published: 4 }),
    { checks: 2, upgrades: 3, published: 4 },
  );
});

test("the week keeps seven days and the newest last", () => {
  const days = Array.from({ length: 9 }, (_, i) => ({ date: `2026-12-0${i + 1}`, checks: i }));
  assert.equal(weekSeries({ days }).length, 7);
  assert.equal(weekSeries({ days }).at(-1).date, "2026-12-09");
  assert.deepEqual(weekSeries({}), []);
});

test("the worker caches the numbers for two minutes", async () => {
  clearNumbersCache();
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({
      checks: { total: 5 },
      upgrades: { total: 2 },
      published: 1,
      days: [],
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const first = await worker.fetch(new Request("https://site.test/numbers/api"), {});
    const second = await worker.fetch(new Request("https://site.test/numbers/api"), {});
    assert.equal(first.status, 200);
    assert.equal(first.headers.get("x-uplift-cache"), "miss");
    assert.equal(second.headers.get("x-uplift-cache"), "hit");
    assert.equal(calls, 1);
    assert.equal(NUMBERS_CACHE_SECONDS, 120);
    assert.match(first.headers.get("cache-control"), /max-age=120/);
  } finally {
    clearNumbersCache();
    globalThis.fetch = realFetch;
  }
});

test("the strip and the numbers page carry all five languages", () => {
  const keys = [
    "numbers.checks",
    "numbers.upgrades",
    "numbers.published",
    "numbers.loading",
    "numbers.more",
    "numbers.metaTitle",
    "numbers.metaDescription",
    "numbers.eyebrow",
    "numbers.title",
    "numbers.lede",
    "numbers.summaryLabel",
    "numbers.weekTitle",
    "numbers.weekLede",
    "numbers.newestTitle",
    "numbers.lastCheckTitle",
    "numbers.noNewest",
    "numbers.noCheck",
    "numbers.empty",
    "numbers.updated",
    "numbers.score",
    "numbers.back",
    "numbers.day",
    "numbers.weekEmpty",
  ];
  for (const lang of HOME_LANGS) {
    for (const key of keys) assert.ok(hasKeyIn(key, lang), `${lang}:${key}`);
  }
  assert.match(home, /data-live-numbers/);
  assert.match(html, /data-numbers-page/);
  assert.match(html, /data-extra-langs/);
});
