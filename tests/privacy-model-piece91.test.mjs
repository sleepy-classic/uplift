// Uplift — piece 91: honest privacy copy about the model that reads the brief.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createSite } from "../shared/build.js";
import { LEGAL_TEMPLATES, renderLegalDatenschutzBody } from "../shared/legal-pages.js";

const EN = "To write the copy, we send your brief to Google's Gemini API. We use the paid API, where Google does not use prompts to improve its products; if that ever changes, we say so on this page first.";
const DE = "Um die Texte zu schreiben, senden wir Ihr Briefing an Googles Gemini API. Wir nutzen die bezahlte API, bei der Google Eingaben nicht zur Verbesserung seiner Produkte verwendet; wenn sich das ändert, teilen wir es zuerst auf dieser Seite mit.";
const BRIEFS = {
  en: "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders",
  de: "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen",
};

test("generated privacy pages carry the model sentence in both languages", () => {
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
  assert.doesNotMatch(allCopy, /free tier|unpaid|kostenlose Stufe|unbezahlt/i, "the copy states the paid path without an unconditional guarantee");
});

test("our own privacy page carries the sentence in English and German and README warns on a free-tier swap", async () => {
  const own = await readFile("docs/datenschutz.html", "utf8");
  assert.ok(own.includes(EN), "own Datenschutz page has the English sentence");
  assert.ok(own.includes(DE), "own Datenschutz page has the German sentence");
  assert.match(own, /AI copywriting \/ KI-Textbau[\s\S]*?<p lang="de">/);
  const readme = await readFile("README.md", "utf8");
  assert.ok(readme.includes("If `GEMINI_API_KEY` is ever moved to a free-tier Google Cloud project, either change the privacy page first or stop sending customer briefs through it, because the free tier may use prompts to improve Google's products."), "README warns about a free-tier key swap");
});

test("the privacy tier matches the build code path and its paid price table", async () => {
  const build = await readFile("shared/build.js", "utf8");
  assert.match(build, /envValue\(env, "GEMINI_API_KEY"\)/);
  assert.match(build, /generativelanguage\.googleapis\.com\/v1beta\/models\/\$\{model\}:generateContent/);
  assert.match(build, /"x-goog-api-key": key/);
  assert.match(build, /GEMINI_PRICE_TABLE = \{[\s\S]*?tier: "paid"/);
  assert.match(EN, /We use the paid API/);
  assert.match(EN, /if that ever changes, we say so on this page first/);
  assert.match(DE, /Wir nutzen die bezahlte API/);
  assert.match(DE, /wenn sich das ändert, teilen wir es zuerst auf dieser Seite mit/);
  assert.equal(EN.split(/(?<=\.)\s+/).length, 2, "English sentence is two sentences");
  assert.equal(DE.split(/(?<=\.)\s+/).length, 2, "German sentence is two sentences");
});
