// Uplift — piece 61: generated customer sites include a short, plain
// accessibility statement page in the site language, linked in every footer.
import test from "node:test";
import assert from "node:assert/strict";
import { createSite, PAGE_FILES } from "../shared/build.js";
import { buildUpgradeReport } from "../shared/upgrade.js";

const BRIEFS = {
  en: "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders",
  de: "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen",
};
const CONTACT_BRIEF = {
  en: "a bakery in Leipzig, Lindenstraße 14, 04105 Leipzig, call +49 341 555 1234, email hallo@baecker.example",
  de: "eine Bäckerei in Leipzig, Lindenstraße 14, 04105 Leipzig, Telefon +49 341 555 1234, E-Mail hallo@baecker.example",
};
const TODAY = new Date().toISOString().slice(0, 10);
const LABEL = { en: "Accessibility", de: "Barrierefreiheit" };

const accessibilityHtml = (lang, brief = BRIEFS[lang], extra = {}) => createSite({
  brief,
  style: "brand",
  language: lang,
  ...extra,
}).files["accessibility.html"];

test("the accessibility statement exists and every generated page links it in the footer", () => {
  for (const lang of ["en", "de"]) {
    const site = createSite({ brief: BRIEFS[lang], style: "brand", language: lang });
    assert.ok(PAGE_FILES.includes("accessibility.html"));
    assert.ok(site.files["accessibility.html"], `${lang}: statement page exists`);
    assert.equal(site.pages["accessibility.html"].score, 100);
    for (const file of PAGE_FILES) {
      const footer = site.files[file].match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0] || "";
      assert.match(footer, new RegExp(`<a href="impressum\\.html">[^<]+</a><a href="datenschutz\\.html">[^<]+</a><a href="accessibility\\.html">${LABEL[lang]}</a>`), `${lang} ${file}: footer link next to legal links`);
    }
  }
});

test("the statement page is static HTML on the site stylesheet, needs no JS and adds no fonts or colours", () => {
  for (const lang of ["en", "de"]) {
    const html = accessibilityHtml(lang);
    assert.match(html, /<link rel="stylesheet" href="assets\/style\.css">/);
    assert.doesNotMatch(html, /<script\b/i, "no script tag");
    assert.doesNotMatch(html, /<style\b/i, "no inline style block");
    assert.doesNotMatch(html, /\sstyle="/i, "no inline style attribute");
    assert.doesNotMatch(html, /@font-face|fonts\.googleapis|fonts\.gstatic/i, "no new fonts");
    const theme = html.match(/<meta name="theme-color" content="([^"]+)">/)?.[1];
    assert.ok(theme, "uses the site's own theme colour");
    assert.doesNotMatch(html, /--[a-z-]+:\s*#|color:\s*#|background:\s*#/i, "no new colours inline");
    assert.match(html, /<main id="main">[\s\S]*<h1>[\s\S]*<\/main>/);
    assert.ok(Buffer.byteLength(html) < 6000, "the statement page stays small");
  }
});

test("the statement uses the site language with no English fallback", () => {
  const en = accessibilityHtml("en");
  assert.match(en, /<html lang="en"/);
  assert.match(en, /This website aims to meet WCAG 2\.2 AA in the parts that Uplift controls\./);
  assert.match(en, /Text and backgrounds have readable contrast\./);
  assert.match(en, /Keyboard focus is visible\./);
  assert.match(en, /Images carry text alternatives\./);
  assert.match(en, /Forms have labels and clear errors\./);
  assert.match(en, /No drag-only controls\./);
  assert.match(en, /Statement generated on/);
  assert.doesNotMatch(en, /Barrierefreiheit|Erklärung zur|Diese Website|Textalternativen|Fehlermeldungen|Erstellt am|Zum Inhalt springen|Impressum|Datenschutz/);

  const de = accessibilityHtml("de");
  assert.match(de, /<html lang="de"/);
  assert.match(de, /Diese Website möchte WCAG 2\.2 AA in den Teilen erfüllen, die Uplift steuert\./);
  assert.match(de, /Text und Hintergrund haben einen lesbaren Kontrast\./);
  assert.match(de, /Der Tastaturfokus ist sichtbar\./);
  assert.match(de, /Bilder haben Textalternativen\./);
  assert.match(de, /Formulare haben Beschriftungen und klare Fehlermeldungen\./);
  assert.match(de, /Keine Bedienelemente, die nur per Ziehen funktionieren\./);
  assert.match(de, /Erstellt am/);
  assert.doesNotMatch(de, /Accessibility statement|This website aims|What this site does|Readable contrast|Keyboard focus|text alternatives|drag-only|Statement generated|Skip to content|What we offer|Legal notice|Privacy|Contact about/);
});

test("the statement never contains compliant, certified or guaranteed", () => {
  for (const lang of ["en", "de"]) {
    const html = accessibilityHtml(lang);
    assert.doesNotMatch(html, /compliant|certified|guaranteed/i);
  }
});

test("the statement contains the generated date", () => {
  for (const lang of ["en", "de"]) {
    const html = accessibilityHtml(lang);
    assert.match(html, new RegExp(`<time datetime="${TODAY}">`), `${lang}: generated date attribute`);
    assert.match(html, new RegExp(`<time datetime="${TODAY}">[^<]*2026[^<]*</time>`));
    const fixed = accessibilityHtml(lang, BRIEFS[lang], { generatedAt: "2025-06-28" });
    assert.match(fixed, /<time datetime="2025-06-28">28(?:\.)? (?:June|Juni) 2025<\/time>/);
  }
});

test("the statement uses the owner's contact details when present and a neutral fallback when absent", () => {
  for (const lang of ["en", "de"]) {
    const withContact = accessibilityHtml(lang, CONTACT_BRIEF[lang]);
    assert.match(withContact, /href="mailto:hallo@baecker\.example"/);
    assert.match(withContact, /hallo@baecker\.example/);
    assert.match(withContact, /href="tel:\+493415551234"/);
    assert.match(withContact, /\+49 341 555 1234/);
    assert.match(withContact, /Lindenstraße 14, 04105 Leipzig/);

    const noContact = accessibilityHtml(lang, "a bakery");
    assert.doesNotMatch(noContact, /placeholder|Add your email address here|E-Mail-Adresse hier eintragen|Telefonnummer hier eintragen/i);
    assert.match(noContact, /<a href="contact\.html">(Contact|Kontakt)<\/a>/);
    assert.match(noContact, lang === "de" ? /Kontaktdaten auf der Kontaktseite/ : /contact details on the contact page/);
  }
});

test("the upgrade footer carries the localized accessibility link without adding the page there", () => {
  const source = `<!doctype html><html><head><title>Bloom Bakery</title></head><body><header><h1>Bloom Bakery</h1></header><main><p>Fresh bread every day in Leeds.</p></main></body></html>`;
  const labels = { en: "Accessibility", de: "Barrierefreiheit", es: "Accesibilidad", fr: "Accessibilité", tr: "Erişilebilirlik" };
  for (const [lang, label] of Object.entries(labels)) {
    const report = buildUpgradeReport({ html: source, url: "https://bloom.example/", answers: { lang } });
    assert.match(report.html, new RegExp(`<a href="accessibility\\.html">${label}</a>`), `${lang}: localized footer link`);
    assert.equal("files" in report, false, "upgrade output stays a single page");
  }
});
