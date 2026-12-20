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

const { actionSummaryText, actionText, changeText, findingText, setFindingTables, setLang, severityLabels, summaryText } = await import(
  "../docs/assets/js/i18n.js"
);
// The result page loads one language of audit words. This test loads all three.
const words = {};
for (const lang of ["de", "es", "fr", "tr"]) {
  const part = await import(`../docs/assets/js/i18n-findings-${lang}.js`);
  words.findings = { ...words.findings, ...part.FINDINGS_MORE };
  words.changes = { ...words.changes, ...part.CHANGES_MORE };
  words.summaries = { ...words.summaries, ...part.SUMMARIES_MORE };
  words.actions = { ...words.actions, ...part.ACTIONS_MORE };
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

test("the three action findings and their summary speak all five languages", () => {
  const rawFindings = [
    { id: "action-price", status: "fail", title: "A price on the page", why: "No price is named on the page, so a customer has to ask what it costs.", fix: "Name a price with a currency, or a clear from price." },
    { id: "action-book", status: "pass", title: "Book, order or ask for a quote", why: "A customer can book, order or ask for a quote here without calling." },
    { id: "action-phone", status: "fail", title: "A phone number to tap", why: "The phone number is plain text or missing, so a phone cannot dial it with one tap.", fix: "Make the phone number a link a phone can tap." },
  ];
  const rawActions = { mask: 1, summary: "A customer can do one of these three things here. The price and a way to book, order or ask for a quote are missing." };
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    setLang(lang);
    for (const raw of rawFindings) {
      const finding = actionText(raw);
      assert.ok(finding.title.length > 5, `${lang}: ${raw.id} title`);
      assert.ok(finding.why.length > 20, `${lang}: ${raw.id} why`);
      if (raw.status === "fail") {
        assert.ok(finding.fix.length > 10, `${lang}: ${raw.id} fix`);
        assert.doesNotMatch(finding.fix, /tel:/i, `${lang}: no code in copy`);
      } else {
        assert.equal(finding.fix, undefined, `${lang}: a passing finding has no fix`);
      }
      if (lang !== "en") assert.notEqual(finding.title, raw.title, `${lang}: ${raw.id} is translated`);
    }
    for (let mask = 0; mask <= 7; mask += 1) {
      const summary = actionSummaryText({ ...rawActions, mask });
      assert.ok(summary.length > 20, `${lang}: summary mask ${mask}`);
      if (lang !== "en") assert.notEqual(summary, rawActions.summary, `${lang}: summary mask ${mask} is translated`);
    }
  }
});

test("the five languages keep their own date and number locale", async () => {
  const { dateLocale, numberLocale } = await import("../docs/assets/js/i18n.js");
  assert.equal(dateLocale("es"), "es-ES");
  assert.equal(dateLocale("fr"), "fr-FR");
  assert.equal(dateLocale("tr"), "tr-TR");
  assert.equal(numberLocale("tr"), "tr-TR");
});
