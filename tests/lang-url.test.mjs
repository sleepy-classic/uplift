import test from "node:test";
import assert from "node:assert/strict";

const store = new Map();
let replaced = "";
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, String(value)),
};
globalThis.window = {
  location: { href: "https://uplift.test/result?u=shop.de", search: "?u=shop.de" },
  history: { replaceState: (_state, _title, url) => { replaced = String(url); } },
};
globalThis.document = {
  documentElement: { lang: "en" },
  querySelectorAll: () => [],
  querySelector: () => null,
  dispatchEvent: () => true,
};

const { initLanguage, langFromLocation, setLang } = await import("../docs/assets/js/i18n.js");

test("a language in the address wins and is remembered", () => {
  window.location.search = "?lang=tr";
  assert.equal(langFromLocation(), "tr");
  window.location.search = "";
  localStorage.setItem("uplift:lang", "fr");
  assert.equal(langFromLocation(), "fr");
});

test("a pick updates the address, the store and html lang", async () => {
  window.location.search = "?u=shop.de";
  // A new language arrives on demand, so the pick is a promise.
  const next = await setLang("es");
  assert.equal(next, "es");
  assert.match(replaced, /lang=es/);
  assert.equal(localStorage.getItem("uplift:lang"), "es");
  assert.equal(document.documentElement.lang, "es");
});

test("initLanguage reads the address before the stored pick", () => {
  window.location.search = "?lang=de";
  localStorage.setItem("uplift:lang", "tr");
  assert.equal(initLanguage(), "de");
  assert.equal(document.documentElement.lang, "de");
});
