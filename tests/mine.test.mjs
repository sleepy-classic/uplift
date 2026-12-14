// Uplift — the device-only check list: twenty rows, newest first, forget,
// clear, blocked storage, and the five-language copy.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  MAX_CHECKS,
  MINE_KEY,
  clearChecks,
  forgetCheck,
  normalizeCheck,
  readChecks,
  saveCheck,
} from "../docs/assets/js/mine-store.js";
import { hasKeyIn } from "../docs/assets/js/i18n.js";

const root = process.cwd();

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    dump: () => map,
  };
}

function blockedStorage() {
  const fail = () => {
    throw new Error("storage blocked");
  };
  return { getItem: fail, setItem: fail, removeItem: fail };
}

// The dictionary is split per language now. These checks want all five.
{ const i18nAll = await import("../docs/assets/js/i18n.js"); if (i18nAll.loadAllLanguages) await i18nAll.loadAllLanguages(); if (i18nAll.loadAllHomeCopy) await i18nAll.loadAllHomeCopy(); }

test("a saved check keeps the host, score, style, date and address", () => {
  const storage = memoryStorage();
  const saved = saveCheck({
    host: "www.baeckerei-sommer.de",
    url: "https://www.baeckerei-sommer.de/",
    score: 91,
    style: "Brand",
    checkedAt: "2026-12-11T09:00:00.000Z",
  }, storage);
  assert.equal(saved, true);
  const list = readChecks(storage);
  assert.equal(list.length, 1);
  assert.deepEqual(list[0], {
    host: "baeckerei-sommer.de",
    url: "https://www.baeckerei-sommer.de/",
    score: 91,
    style: "Brand",
    checkedAt: "2026-12-11T09:00:00.000Z",
  });
});

test("the list keeps the last twenty, newest first", () => {
  const storage = memoryStorage();
  for (let i = 0; i < 25; i += 1) {
    saveCheck({
      host: `site-${i}.example`,
      score: i,
      style: "brand",
      checkedAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
    }, storage);
  }
  const list = readChecks(storage);
  assert.equal(MAX_CHECKS, 20);
  assert.equal(list.length, 20);
  assert.equal(list[0].host, "site-24.example");
  assert.equal(list[19].host, "site-5.example");
});

test("the list sorts by the real date, not by the write order", () => {
  const storage = memoryStorage();
  saveCheck({ host: "old.example", score: 40, checkedAt: "2026-12-01T09:00:00.000Z" }, storage);
  saveCheck({ host: "new.example", score: 80, checkedAt: "2026-12-11T09:00:00.000Z" }, storage);
  saveCheck({ host: "middle.example", score: 60, checkedAt: "2026-12-06T09:00:00.000Z" }, storage);
  assert.deepEqual(readChecks(storage).map((row) => row.host), ["new.example", "middle.example", "old.example"]);
});

test("a stored list longer than twenty is cut on read", () => {
  const rows = Array.from({ length: 30 }, (_, i) => ({
    host: `row-${i}.example`,
    score: i,
    style: "",
    checkedAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
  }));
  const storage = memoryStorage({ [MINE_KEY]: JSON.stringify(rows) });
  assert.equal(readChecks(storage).length, 20);
  assert.equal(readChecks(storage)[0].host, "row-29.example");
});

test("forget removes one row and leaves the rest", () => {
  const storage = memoryStorage();
  saveCheck({ host: "one.example", score: 70, checkedAt: "2026-12-09T09:00:00.000Z" }, storage);
  saveCheck({ host: "two.example", score: 80, checkedAt: "2026-12-10T09:00:00.000Z" }, storage);
  saveCheck({ host: "three.example", score: 90, checkedAt: "2026-12-11T09:00:00.000Z" }, storage);
  assert.equal(forgetCheck(1, storage), true);
  assert.deepEqual(readChecks(storage).map((row) => row.host), ["three.example", "one.example"]);
  assert.equal(forgetCheck(9, storage), false);
});

test("clear removes the whole list", () => {
  const storage = memoryStorage();
  saveCheck({ host: "one.example", score: 70 }, storage);
  saveCheck({ host: "two.example", score: 80 }, storage);
  assert.equal(clearChecks(storage), true);
  assert.deepEqual(readChecks(storage), []);
});

test("blocked storage never throws and never saves", () => {
  const storage = blockedStorage();
  assert.deepEqual(readChecks(storage), []);
  assert.equal(saveCheck({ host: "shop.example", score: 70 }, storage), false);
  assert.equal(forgetCheck(0, storage), false);
  assert.equal(clearChecks(storage), false);
});

test("a full storage says no without breaking the result", () => {
  const storage = memoryStorage();
  storage.setItem = () => {
    throw new Error("quota");
  };
  assert.equal(saveCheck({ host: "shop.example", score: 70 }, storage), false);
});

test("broken or invalid rows are ignored", () => {
  assert.deepEqual(readChecks(memoryStorage({ [MINE_KEY]: "not json" })), []);
  const rows = [
    null,
    { host: "", score: 50 },
    { host: "bad.example", score: null },
    { host: "good.example", score: 75, style: "Brand", checkedAt: "2026-12-11T09:00:00.000Z" },
  ];
  const list = readChecks(memoryStorage({ [MINE_KEY]: JSON.stringify(rows) }));
  assert.equal(list.length, 1);
  assert.equal(list[0].host, "good.example");
});

test("a check is normalised: www is dropped, score is clamped, style is trimmed", () => {
  const entry = normalizeCheck({
    host: "www.shop.example",
    score: 140,
    style: "  Brand   Glass  ",
    checkedAt: "not a date",
  });
  assert.equal(entry.host, "shop.example");
  assert.equal(entry.score, 100);
  assert.equal(entry.style, "Brand Glass");
  assert.ok(!Number.isNaN(Date.parse(entry.checkedAt)));
  assert.equal(normalizeCheck({ host: "", score: 50 }), null);
  assert.equal(normalizeCheck({ host: "shop.example", score: null }), null);
});

test("the store never calls the network", async () => {
  const source = await readFile(path.join(root, "docs/assets/js/mine-store.js"), "utf8");
  assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|supabase|WebSocket/);
});

test("the result page has the saved line and the link to /mine", async () => {
  const html = await readFile(path.join(root, "docs/result.html"), "utf8");
  const js = await readFile(path.join(root, "docs/assets/js/result.js"), "utf8");
  assert.match(html, /data-save-line/);
  assert.match(html, /data-save-text/);
  assert.match(html, /href="\/mine"/);
  assert.match(html, /data-i18n="result\.savedLink"/);
  assert.match(js, /saveCheck\(/);
  assert.match(js, /updateSaveLine\(/);
});

test("the mine page has the list, the empty state, the clear button and five languages", async () => {
  const html = await readFile(path.join(root, "docs/mine.html"), "utf8");
  const js = await readFile(path.join(root, "docs/assets/js/mine.js"), "utf8");
  assert.match(html, /data-mine-list/);
  assert.match(html, /data-mine-empty/);
  assert.match(html, /No checks on this device yet\./);
  assert.match(html, /data-mine-clear/);
  assert.match(html, /data-i18n="mine\.localNote"/);
  assert.equal((html.match(/data-lang-switch=/g) || []).length, 5);
  assert.match(js, /forgetCheck\(/);
  assert.match(js, /clearChecks\(/);
  assert.match(js, /window\.confirm/);
});

test("every mine key exists in all five languages", () => {
  const keys = [
    "mine.metaTitle",
    "mine.metaDescription",
    "mine.nav",
    "mine.eyebrow",
    "mine.title",
    "mine.lede",
    "mine.localNote",
    "mine.count",
    "mine.countOne",
    "mine.empty",
    "mine.emptyCta",
    "mine.result",
    "mine.card",
    "mine.again",
    "mine.forget",
    "mine.clear",
    "mine.clearConfirm",
    "mine.forgotten",
    "mine.cleared",
    "mine.saveError",
    "result.saved",
    "result.savedLink",
    "result.saveBlocked",
  ];
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    for (const key of keys) assert.equal(hasKeyIn(key, lang), true, `${lang} ${key}`);
  }
});
