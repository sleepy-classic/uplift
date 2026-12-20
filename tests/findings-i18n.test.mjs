import test from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, String(value)),
};
globalThis.window = {
  location: { href: "https://uplift.test/result", search: "" },
  history: { replaceState: () => {} },
};
globalThis.document = {
  documentElement: { lang: "en" },
  querySelectorAll: () => [],
  querySelector: () => null,
  dispatchEvent: () => true,
};

const { changeText, findingText, setFindingTables, setLang, severityLabels, summaryText } = await import(
  "../docs/assets/js/i18n.js"
);
// The result page loads one language of audit words. This test loads all three.
const words = {};
for (const lang of ["de", "es", "fr", "tr"]) {
  const part = await import(`../docs/assets/js/i18n-findings-${lang}.js`);
  words.findings = { ...words.findings, ...part.FINDINGS_MORE };
  words.changes = { ...words.changes, ...part.CHANGES_MORE };
  words.summaries = { ...words.summaries, ...part.SUMMARIES_MORE };
}
setFindingTables(words);

test("findings, changes and summaries speak all five languages", () => {
  const titles = { en: "Title", de: "Kein Seitentitel", es: "Falta el título", fr: "titre", tr: "başlı" };
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    setLang(lang);
    const finding = findingText({ id: "title-missing", title: "Title", why: "Why", fix: "Fix" });
    assert.ok(finding.title.toLowerCase().includes(titles[lang].toLowerCase()), `${lang}: ${finding.title}`);
    const change = changeText({ id: "title", what: "Title", why: "Why" });
    if (lang !== "en") assert.notEqual(change.what, "Title", `${lang} change`);
    const summary = summaryText({ score: 85, summary: "A strong page with small steps left." });
    assert.ok(summary.length > 20, `${lang} summary`);
    assert.equal(severityLabels()[0].key, "high");
  }
});

test("the phone tap-to-call check speaks all five languages", () => {
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    setLang(lang);
    const finding = findingText({
      id: "phone-not-linked",
      title: "The phone number is not tappable",
      why: "Most visitors see the first screen on a phone. A number in plain text makes them copy it by hand or give up.",
      fix: "Make the number a tel: link so a phone can dial it with one tap.",
    });
    assert.ok(finding.title.length > 8, `${lang}: ${finding.title}`);
    assert.match(finding.fix, /tel:/, `${lang}: ${finding.fix}`);
    if (lang !== "en") assert.notEqual(finding.title, "The phone number is not tappable", lang);
  }
});

test("the five languages keep their own date and number locale", async () => {
  const { dateLocale, numberLocale } = await import("../docs/assets/js/i18n.js");
  assert.equal(dateLocale("es"), "es-ES");
  assert.equal(dateLocale("fr"), "fr-FR");
  assert.equal(dateLocale("tr"), "tr-TR");
  assert.equal(numberLocale("tr"), "tr-TR");
});
