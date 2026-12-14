// Uplift — the status page: four words, the three second rule, the Unknown
// path, six rows and the five-language copy.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  SLOW_MS,
  STATUS_WORDS,
  botWriteTime,
  checkBot,
  checkNumbers,
  checkUpgrade,
  statusFor,
} from "../docs/assets/js/status-check.js";
import { hasKeyIn } from "../docs/assets/js/i18n.js";

const root = process.cwd();

function response(body, status = 200, type = "application/json") {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => type },
    json: async () => body,
  };
}

// The dictionary is split per language now. These checks want all five.
{ const i18nAll = await import("../docs/assets/js/i18n.js"); if (i18nAll.loadAllLanguages) await i18nAll.loadAllLanguages(); if (i18nAll.loadAllHomeCopy) await i18nAll.loadAllHomeCopy(); }

test("the four words are exact and short", () => {
  assert.deepEqual(STATUS_WORDS, ["working", "slow", "down", "unknown"]);
  assert.equal(SLOW_MS, 3000);
});

test("over three seconds is Slow, not Down", () => {
  assert.equal(statusFor(true, 0), "working");
  assert.equal(statusFor(true, 2999), "working");
  assert.equal(statusFor(true, 3000), "working");
  assert.equal(statusFor(true, 3001), "slow");
  assert.equal(statusFor(false, 100), "down");
  assert.equal(statusFor(false, 9000), "down");
});

test("a check that cannot say is Unknown", () => {
  assert.equal(statusFor(true, 100, true), "unknown");
  assert.equal(statusFor(false, 100, true), "unknown");
});

test("the upgrade health action is Unknown when the action is missing", async () => {
  const missing = await checkUpgrade(async () => response({}, 405), "https://example.test/upgrade");
  assert.equal(missing.state, "unknown");
  const down = await checkUpgrade(async () => response({}, 500), "https://example.test/upgrade");
  assert.equal(down.state, "down");
  const working = await checkUpgrade(async () => response({ ok: true }), "https://example.test/upgrade");
  assert.equal(working.state, "working");
});

test("the numbers answer is Unknown when the shape is not there", async () => {
  const unknown = await checkNumbers(async () => response({ ok: true }), "https://example.test/stats");
  assert.equal(unknown.state, "unknown");
  const working = await checkNumbers(
    async () => response({ visitors: {}, checks: {} }),
    "https://example.test/stats",
  );
  assert.equal(working.state, "working");
});

test("the bot row reads a write time, or says Unknown", () => {
  assert.equal(botWriteTime({}), "");
  assert.equal(botWriteTime({ botLastWrite: "not a date" }), "");
  assert.equal(botWriteTime({ botLastWrite: "2026-12-11T09:00:00.000Z" }), "2026-12-11T09:00:00.000Z");
  assert.equal(checkBot({ state: "working", payload: {} }).state, "unknown");
  assert.equal(checkBot({ state: "down", payload: {} }).state, "unknown");
  assert.equal(
    checkBot({ state: "working", payload: { botLastWrite: new Date().toISOString() } }).state,
    "working",
  );
  assert.equal(
    checkBot({ state: "working", payload: { botLastWrite: "2020-01-01T00:00:00.000Z" } }).state,
    "unknown",
  );
});

test("the status page has six rows, one button and the exact note", async () => {
  const html = await readFile(path.join(root, "docs/status.html"), "utf8");
  const js = await readFile(path.join(root, "docs/assets/js/status.js"), "utf8");
  assert.match(html, /data-status-list/);
  assert.match(html, /data-status-again/);
  assert.match(html, /data-status-unknown/);
  assert.match(html, /This page tests Uplift from your browser\. It does not test your own site\./);
  assert.equal((html.match(/data-lang-switch=/g) || []).length, 5);
  assert.equal((js.match(/status\.row\./g) || []).length, 6);
  assert.match(js, /runChecks\(/);
});

test("the footer has the small status link", async () => {
  const html = await readFile(path.join(root, "docs/index.html"), "utf8");
  assert.match(html, /class="foot-status" href="\/status"/);
  assert.match(html, /data-i18n="foot\.statusLink"/);
});

test("the worker serves the clean status route", async () => {
  const worker = await readFile(path.join(root, "worker/index.js"), "utf8");
  assert.match(worker, /url\.pathname === "\/status\/"/);
  assert.match(worker, /url\.pathname === "\/status"/);
  assert.match(worker, /"\/status\.html"/);
});

test("every status key exists in all five languages", () => {
  const keys = [
    "status.metaTitle",
    "status.metaDescription",
    "status.eyebrow",
    "status.title",
    "status.lede",
    "status.promise",
    "status.again",
    "status.checking",
    "status.loading",
    "status.lastTry",
    "status.notTried",
    "status.unknownNote",
    "status.unknownPage",
    "status.pageNote",
    "status.noscript",
    "status.back",
    "status.done",
    "status.row.site",
    "status.row.check",
    "status.row.upgrade",
    "status.row.publish",
    "status.row.numbers",
    "status.row.bot",
    "status.working",
    "status.slow",
    "status.down",
    "status.unknown",
    "foot.statusLink",
  ];
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    for (const key of keys) assert.equal(hasKeyIn(key, lang), true, `${lang} ${key}`);
  }
});
