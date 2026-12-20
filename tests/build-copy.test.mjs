// Uplift — plain build-page error and empty copy in five languages.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { addStrings, hasKeyIn, loadAllLanguages, tFor } from "../docs/assets/js/i18n.js";
import { BUILD_EXTRA } from "../docs/assets/js/i18n-build-extra.js";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => readFile(path.join(root, file), "utf8");
const LANGS = ["en", "de", "es", "fr", "tr"];
const FIELD_KEYS = [
  "build.statusBrief",
  "build.statusPictureType",
  "build.statusPictureBig",
  "build.statusPictureRead",
  "build.statusChangeEmpty",
  "build.statusEmail",
];
const CHANGED_KEYS = [
  ...FIELD_KEYS,
  "build.statusFailed",
  "build.statusTooMany",
  "build.statusOneFree",
  "build.statusPlanLimit",
  "build.statusCheck",
  "build.statusTooLarge",
  "build.statusSave",
  "build.statusNetwork",
  "build.statusOffline",
  "build.statusLookFail",
  "build.statusChangeFail",
  "build.statusVersionFail",
  "build.statusDownloadFail",
  "build.statusKeepFail",
  "build.statusKeepSentFail",
  "build.statusKeepRate",
  "build.statusKeepDaily",
  "build.statusKept",
  "build.statusWrite",
  "build.statusTimeout",
  "build.statusStream",
  "build.statusSession",
  "build.previewEmpty",
  "build.factsFilled",
];

await loadAllLanguages();
addStrings(BUILD_EXTRA);

test("every build error and empty key exists in all five languages with real translations", () => {
  const extraKeys = Object.keys(BUILD_EXTRA.en).filter((key) => key.startsWith("build.")).sort();
  for (const lang of LANGS) {
    const keys = Object.keys(BUILD_EXTRA[lang]).filter((key) => key.startsWith("build.")).sort();
    assert.deepEqual(keys, extraKeys, `${lang} build keys differ from English`);
    for (const key of CHANGED_KEYS) {
      assert.ok(hasKeyIn(key, lang), `${lang}:${key} is missing`);
      const text = tFor(key, lang);
      assert.ok(text.length > 20, `${lang}:${key} is too short`);
      if (lang !== "en") assert.notEqual(text, tFor(key, "en"), `${lang}:${key} is still English`);
    }
  }
});

test("field errors name the field, give one example, and carry no bare status word", () => {
  const fields = {
    "build.statusBrief": {
      field: { en: "brief", de: "Briefing", es: "descripción", fr: "brief", tr: "kısa açıklama" },
      example: { en: "a bakery in Leipzig", de: "Bäckerei in Leipzig", es: "panadería en Leipzig", fr: "boulangerie à Leipzig", tr: "Leipzig'te bir fırın" },
    },
    "build.statusPictureType": {
      field: { en: "logo or picture", de: "Logo oder Bild", es: "logo o imagen", fr: "logo ou une image", tr: "logo veya görsel" },
      example: { en: "logo.png", de: "logo.png", es: "logo.png", fr: "logo.png", tr: "logo.png" },
    },
    "build.statusPictureBig": {
      field: { en: "logo or picture", de: "Logo oder Bild", es: "logo o imagen", fr: "logo ou une image", tr: "logo veya görsel" },
      example: { en: "1 MB JPG", de: "1 MB großes JPG", es: "JPG de 1 MB", fr: "JPG de 1 Mo", tr: "1 MB'lık bir JPG" },
    },
    "build.statusPictureRead": {
      field: { en: "logo or picture", de: "Logo oder Bild", es: "logo o imagen", fr: "logo ou une image", tr: "logo veya görsel" },
      example: { en: "logo.png", de: "logo.png", es: "logo.png", fr: "logo.png", tr: "logo.png" },
    },
    "build.statusChangeEmpty": {
      field: { en: "what should change", de: "was sich ändern soll", es: "qué debe cambiar", fr: "ce qui doit changer", tr: "neyin değişmesi gerektiğini" },
      example: { en: "make the hero bolder", de: "Hauptbereich kräftiger", es: "portada más llamativa", fr: "partie principale plus marquée", tr: "ana bölümü daha güçlü" },
    },
    "build.statusEmail": {
      field: { en: "email address", de: "E-Mail-Adresse", es: "correo electrónico", fr: "adresse e-mail", tr: "E-posta adresinizi" },
      example: { en: "you@your-shop.de", de: "sie@ihr-laden.de", es: "tu@tu-tienda.es", fr: "vous@votre-boutique.fr", tr: "siz@dukkaniniz.com" },
    },
  };
  for (const [key, words] of Object.entries(fields)) {
    for (const lang of LANGS) {
      const text = tFor(key, lang);
      assert.ok(text.toLowerCase().includes(words.field[lang].toLowerCase()), `${lang}:${key} must name the field`);
      assert.ok(text.includes(words.example[lang]) || text.toLowerCase().includes(words.example[lang].toLowerCase()), `${lang}:${key} must give an example`);
      assert.doesNotMatch(text, /^(invalid|failed|error)\b/i, `${lang}:${key} has a bare status word`);
    }
  }
});

test("failed build text says what happened, keeps the brief, and gives one next step", () => {
  for (const lang of LANGS) {
    const text = tFor("build.statusFailed", lang);
    assert.match(text, /brief|Briefing|descripción|brief|kısa açıklama/i, `${lang}: failure must mention the brief`);
    assert.match(text, /still|noch|sigue|toujours|duruyor/i, `${lang}: failure must say the brief is still there`);
    assert.match(text, /try again|erneut|otra vez|réessayer|tekrar/i, `${lang}: failure must give the retry step`);
  }
});

test("changed strings have no exclamation marks and empty states carry no apology or No data", async () => {
  for (const lang of LANGS) {
    for (const key of CHANGED_KEYS) {
      const text = tFor(key, lang);
      assert.ok(!text.includes("!"), `${lang}:${key} has an exclamation mark`);
      assert.doesNotMatch(text, /no data|sorry|leider|perdón|desculpe|désolé|üzgün/i, `${lang}:${key} has forbidden empty copy`);
    }
    for (const key of ["build.factsFilled", "build.previewEmpty"]) {
      assert.match(tFor(key, lang), /ask|Bitten|Pide|Demandez|isteyin/i, `${lang}:${key} must offer the next action`);
    }
  }
  assert.match(await read("docs/build.html"), /data-builder/);
});

test("the build page keeps the typed brief after a failure and leaves the retry button usable", async () => {
  const build = await read("docs/assets/js/build.js");
  const start = build.indexOf("async function onBuild");
  const end = build.indexOf('document.addEventListener("uplift:leave"', start);
  assert.ok(start > -1 && end > start);
  const onBuild = build.slice(start, end);
  assert.match(onBuild, /const briefInput = String\(els\.brief\?\.value \|\| ""\);/);
  assert.match(onBuild, /if \(els\.brief && !els\.brief\.value\) els\.brief\.value = briefInput;/);
  assert.doesNotMatch(onBuild, /els\.brief\.value\s*=\s*["'`]/);
  assert.match(onBuild, /failureText\(error, "build\.statusFailed", BUILD_ERROR_KEYS\)/);
  assert.match(onBuild, /if \(els\.submit\) els\.submit\.disabled = false;/);
  assert.match(build, /const BUILD_ERROR_KEYS = \{/);
  assert.match(build, /ONE_FREE: "build\.statusOneFree"/);
  assert.match(build, /RATE_LIMIT: "build\.statusTooMany"/);
  assert.match(build, /CHANGE: "build\.statusChangeEmpty"/);
  assert.match(build, /EMAIL: "build\.statusEmail"/);
});
