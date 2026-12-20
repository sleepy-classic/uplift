// Uplift — piece 91: honest privacy copy about the model that reads the brief.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createSite } from "../shared/build.js";
import { LEGAL_TEMPLATES, renderLegalDatenschutzBody } from "../shared/legal-pages.js";

const EN = "The brief is sent to Google's Gemini API to write the copy, and Google does not use it to improve its products or train models under the paid terms.";
const DE = "Das Briefing wird an Googles Gemini API geschickt, um die Texte zu schreiben, und Google nutzt es nach den bezahlten Bedingungen nicht, um seine Produkte zu verbessern oder Modelle zu trainieren.";
const BRIEFS = {
  en: "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders",
  de: "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen",
};

test("generated privacy pages carry the paid-tier sentence in both languages", () => {
  assert.equal(LEGAL_TEMPLATES.en.datenschutz.modelText, EN);
  assert.equal(LEGAL_TEMPLATES.de.datenschutz.modelText, DE);
  for (const lang of ["en", "de"]) {
    const sentence = lang === "en" ? EN : DE;
    const body = renderLegalDatenschutzBody(lang, { name: "Bakery Sommer", email: "hello@bakery.test" });
    assert.ok(body.includes(sentence), `${lang}: generated privacy body has the model sentence`);
    const site = createSite({ brief: BRIEFS[lang], style: "brand", language: lang });
    assert.ok(site.files["datenschutz.html"].includes(sentence), `${lang}: built site privacy page has the model sentence`);
    assert.match(site.files["datenschutz.html"], lang === "en" ? /operator must check it for their own business/i : /Anbieter muss sie für seinen eigenen Betrieb prüfen/, `${lang}: operator check stays`);
  }
  const allCopy = JSON.stringify([LEGAL_TEMPLATES.en.datenschutz, LEGAL_TEMPLATES.de.datenschutz]);
  assert.doesNotMatch(allCopy, /free tier|unpaid|kostenlose Stufe|unbezahlt/i, "the copy matches the paid tier, not the free tier");
});

test("our own privacy page carries the German sentence", async () => {
  const own = await readFile("docs/datenschutz.html", "utf8");
  assert.ok(own.includes(DE), "own Datenschutz page has the German sentence");
  assert.match(own, /<section lang="de">[\s\S]*?KI-Textbau[\s\S]*?<\/section>/);
});

test("the privacy tier matches the build code path and its paid price table", async () => {
  const build = await readFile("shared/build.js", "utf8");
  assert.match(build, /envValue\(env, "GEMINI_API_KEY"\)/);
  assert.match(build, /generativelanguage\.googleapis\.com\/v1beta\/models\/\$\{model\}:generateContent/);
  assert.match(build, /"x-goog-api-key": key/);
  assert.match(build, /GEMINI_PRICE_TABLE = \{[\s\S]*?tier: "paid"/);
  assert.match(EN, /under the paid terms/);
  assert.match(DE, /nach den bezahlten Bedingungen/);
});
