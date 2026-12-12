import test from "node:test";
import assert from "node:assert/strict";
import { ALL_KEYS, LANGS, hasKeyIn } from "../docs/assets/js/i18n.js";

test("every English key has a real value in all five languages", () => {
  assert.deepEqual(LANGS, ["en", "de", "es", "fr", "tr"]);
  const missing = [];
  for (const key of ALL_KEYS) {
    for (const lang of LANGS) {
      if (!hasKeyIn(key, lang)) missing.push(`${lang}:${key}`);
    }
  }
  assert.deepEqual(missing, []);
  assert.ok(ALL_KEYS.length > 700, `expected the full dictionary, found ${ALL_KEYS.length}`);
});

test("the five language names are in the dictionary", () => {
  for (const key of ["lang.en", "lang.de", "lang.es", "lang.fr", "lang.tr"]) {
    for (const lang of LANGS) assert.ok(hasKeyIn(key, lang), `${lang}:${key}`);
  }
});
