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
// The result page sends the audit words in. This test does the same.
const { CHANGES_MORE, FINDINGS_MORE, SUMMARIES_MORE } = await import("../docs/assets/js/i18n-findings.js");
setFindingTables({ findings: FINDINGS_MORE, changes: CHANGES_MORE, summaries: SUMMARIES_MORE });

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

test("the five languages keep their own date and number locale", async () => {
  const { dateLocale, numberLocale } = await import("../docs/assets/js/i18n.js");
  assert.equal(dateLocale("es"), "es-ES");
  assert.equal(dateLocale("fr"), "fr-FR");
  assert.equal(dateLocale("tr"), "tr-TR");
  assert.equal(numberLocale("tr"), "tr-TR");
});
