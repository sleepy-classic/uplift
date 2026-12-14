import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const html = readFileSync(join(root, "docs/index.html"), "utf8");
const i18n = await import(join(root, "docs/assets/js/i18n.js"));
const { CARD_TEXT } = await import(join(root, "docs/assets/js/tour.js"));

function homeKeys() {
  const keys = new Set([...html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)].map((match) => match[1]));
  for (const match of html.matchAll(/data-i18n-attr="([^"]+)"/g)) {
    for (const pair of match[1].split(";")) keys.add(pair.split(":")[1].trim());
  }
  // Strings that the home scripts add after load.
  for (const key of [
    "hero.empty",
    "theme.light",
    "theme.dark",
    "theme.lightTitle",
    "theme.darkTitle",
    "wait.saving",
    "wait.bad",
    "wait.failed",
    "wait.offline",
    "compare.value",
    "tour.link",
    "tour.label",
    "tour.next",
    "tour.skip",
    "meta.description",
    "home.signin",
    "home.signinNote",
    "home.mySites",
    "home.installCopy",
    "home.install",
    "best.eyebrow",
    "best.title",
    "best.lede",
    "best.openLive",
    "best.openCopy",
    "best.card",
    "best.more",
    "best.visits",
    "best.visit",
    "style.brand",
    "style.aurora",
    "style.solar",
    "style.neon",
    "style.prism",
    "style.chrome",
    "price.freePlan",
    "price.savedSites",
    "price.checksPerDay",
    "support.noscript",
    "lang.homeOnly",
    "lang.es",
    "lang.fr",
    "lang.tr",
  ]) {
    keys.add(key);
  }
  return [...keys].sort();
}

// The dictionary is split per language now. These checks want all five.
{ const i18nAll = await import(join(root, "docs/assets/js/i18n.js")); if (i18nAll.loadAllLanguages) await i18nAll.loadAllLanguages(); if (i18nAll.loadAllHomeCopy) await i18nAll.loadAllHomeCopy(); }

test("every visible home string exists in all five languages", () => {
  const missing = [];
  for (const lang of i18n.HOME_LANGS) {
    for (const key of homeKeys()) {
      if (!i18n.hasKeyIn(key, lang)) missing.push(`${lang}:${key}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("the price line keeps 19 EUR in every language", () => {
  for (const lang of i18n.HOME_LANGS) {
    assert.match(i18n.tFor("price.line", lang), /19 EUR/);
  }
});

test("the tour cards say the same three things in every language", () => {
  for (const lang of i18n.HOME_LANGS) {
    const card = CARD_TEXT[lang];
    assert.ok(card, `missing tour cards for ${lang}`);
    for (const key of ["address", "style", "price"]) {
      assert.ok(card[key] && card[key].length > 10, `${lang}:${key}`);
    }
    assert.match(card.price, /19 EUR/);
  }
});

test("unknown language codes fall back to English", () => {
  assert.equal(i18n.normalizeLang("es", true), "es");
  assert.equal(i18n.normalizeLang("fr", true), "fr");
  assert.equal(i18n.normalizeLang("tr", true), "tr");
  assert.equal(i18n.normalizeLang("es", false), "es");
  assert.equal(i18n.normalizeLang("xx", true), "en");
  assert.equal(i18n.normalizeLang("", true), "en");
});

test("the home switch has five languages and the small note", () => {
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    assert.match(html, new RegExp(`data-lang-switch="${lang}"`));
  }
  assert.match(html, /id="lang-note"/);
  assert.match(html, /data-i18n="lang.homeOnly"/);
});
