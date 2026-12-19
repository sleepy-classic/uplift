// Uplift — plain error copy on the upgrade and result pages in five languages.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { hasKeyIn, loadAllLanguages, tFor } from "../docs/assets/js/i18n.js";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => readFile(path.join(root, file), "utf8");
const LANGS = ["en", "de", "es", "fr", "tr"];
const ADDRESS_KEYS = ["hero.empty", "error.noUrl"];
const FAILED_UPGRADE_KEYS = [
  "upgrade.error",
  "upgrade.step.write.failed",
  "upgrade.step.write.tooLong",
  "upgrade.job.tooLarge",
];
const RESULT_ERROR_KEYS = ["error.message", "error.hint", "error.network", "error.slow"];
const CHANGED_KEYS = [
  ...ADDRESS_KEYS,
  ...FAILED_UPGRADE_KEYS,
  ...RESULT_ERROR_KEYS,
  "error.noUrlHint",
];

await loadAllLanguages();

test("every changed key exists in all five languages with real translations", () => {
  for (const key of CHANGED_KEYS) {
    assert.ok(hasKeyIn(key, "en"), `en:${key} is missing`);
    for (const lang of LANGS) {
      assert.ok(hasKeyIn(key, lang), `${lang}:${key} is missing`);
      const text = tFor(key, lang);
      assert.ok(text.length > 20, `${lang}:${key} is too short`);
      if (lang !== "en") assert.notEqual(text, tFor(key, "en"), `${lang}:${key} is still English`);
    }
  }
});

test("address field errors name the address and give one full web example", () => {
  const field = {
    en: /web address/i,
    de: /Adresse/i,
    es: /dirección/i,
    fr: /adresse/i,
    tr: /adres/i,
  };
  for (const key of ADDRESS_KEYS) {
    for (const lang of LANGS) {
      const text = tFor(key, lang);
      assert.match(text, field[lang], `${lang}:${key} must name the address field`);
      assert.match(text, /https:\/\/[a-z0-9-]+\.[a-z]{2,}/i, `${lang}:${key} must give one full web address`);
      assert.doesNotMatch(text, /^(invalid|failed|error)\b/i, `${lang}:${key} has a bare status word`);
      assert.ok(!text.includes("!"), `${lang}:${key} has an exclamation mark`);
    }
  }
});

test("failed upgrade copy says what happened, the address is kept, and gives the next step", () => {
  const words = {
    en: { address: /address/i, still: /still/i, next: /try again/i },
    de: { address: /Adresse/i, still: /noch/i, next: /erneut/i },
    es: { address: /dirección/i, still: /sigue/i, next: /otra vez/i },
    fr: { address: /adresse/i, still: /toujours/i, next: /réessayez/i },
    tr: { address: /adres/i, still: /hâlâ/i, next: /tekrar/i },
  };
  for (const key of FAILED_UPGRADE_KEYS) {
    for (const lang of LANGS) {
      const text = tFor(key, lang);
      assert.match(text, words[lang].address, `${lang}:${key} must name the address`);
      assert.match(text, words[lang].still, `${lang}:${key} must say the address is still there`);
      assert.match(text, words[lang].next, `${lang}:${key} must give the retry step`);
      assert.ok(text.length > 30, `${lang}:${key} needs a plain sentence about what happened`);
    }
  }
  for (const key of ["error.message", "error.network", "error.slow"]) {
    for (const lang of LANGS) {
      const text = tFor(key, lang);
      assert.match(text, words[lang].address, `${lang}:${key} must name the address`);
      assert.match(text, words[lang].still, `${lang}:${key} must say the address is still there`);
    }
  }
  for (const lang of LANGS) {
    assert.match(tFor("error.hint", lang), words[lang].next, `${lang}:error.hint must give the retry step`);
  }
});

test("changed strings have no exclamation marks, apologies or blame", () => {
  for (const lang of LANGS) {
    for (const key of CHANGED_KEYS) {
      const text = tFor(key, lang);
      assert.ok(!text.includes("!"), `${lang}:${key} has an exclamation mark`);
      assert.doesNotMatch(text, /sorry|leider|perdón|desculpe|désolé|üzgün|our fault|your fault|invalid|error code/i, `${lang}:${key} has forbidden copy`);
    }
  }
});

test("the result page keeps the typed address and the retry button after a failure", async () => {
  const js = await read("docs/assets/js/result.js");
  const html = await read("docs/result.html");
  const app = await read("docs/assets/js/app.js");
  assert.match(html, /id="error-url" name="url"/);
  assert.match(html, /data-retry/);
  assert.match(html, /data-upgrade-retry/);
  assert.match(js, /els\.errorForm\.elements\.url\.value = url/);
  assert.match(js, /els\.retry\.hidden = els\.retry\.disabled = false/);
  assert.match(js, /els\.upRetry\.hidden = els\.upRetry\.disabled = false/);
  assert.doesNotMatch(js, /showError\(payload\?\.error\?\.message/);
  assert.doesNotMatch(js, /job\?\.error\?\.message/);
  assert.match(app, /function hasAddress\(value\)/);
  assert.match(app, /if \(!hasAddress\(value\)\)/);
  assert.match(app, /message\.textContent = t\("hero\.empty"\)/);
});
