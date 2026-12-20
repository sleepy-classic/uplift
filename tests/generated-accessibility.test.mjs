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
  assert.match(en, /What we built in for accessibility on this site, and what we did not check\./);
  assert.match(en, /<h2>What was built in<\/h2>/);
  assert.match(en, /Text is a readable size and can be zoomed\./);
  assert.match(en, /Text and its background were checked for a contrast of at least 4\.5 to 1\./);
  assert.match(en, /A visible focus outline shows where the keyboard is\./);
  assert.match(en, /Every form field has a label\./);
  assert.match(en, /An image gets a description when the picture carries meaning\./);
  assert.match(en, /The site respects the reduced motion setting on your device\./);
  assert.match(en, /<h2>What was not checked<\/h2>/);
  assert.match(en, /This site was not audited\./);
  assert.match(en, /No person tested it with a screen reader\./);
  assert.match(en, /It is not certified\./);
  assert.match(en, /Page updated on/);
  assert.doesNotMatch(en, /Barrierefreiheit|Was eingebaut|Diese Website|Textalternativen|Fokusrahmen|Seite aktualisiert|Zum Inhalt springen|Impressum|Datenschutz/);

  const de = accessibilityHtml("de");
  assert.match(de, /<html lang="de"/);
  assert.match(de, /Was wir auf dieser Website für die Barrierefreiheit eingebaut haben und was wir nicht geprüft haben\./);
  assert.match(de, /<h2>Was eingebaut ist<\/h2>/);
  assert.match(de, /Der Text ist gut lesbar und lässt sich vergrößern\./);
  assert.match(de, /Text und Hintergrund wurden auf einen Kontrast von mindestens 4,5 zu 1 geprüft\./);
  assert.match(de, /Ein sichtbarer Fokusrahmen zeigt, wo die Tastatur gerade ist\./);
  assert.match(de, /Jedes Formularfeld hat eine Beschriftung\./);
  assert.match(de, /Ein Bild bekommt eine Beschreibung, wenn das Bild eine Bedeutung trägt\./);
  assert.match(de, /Die Website beachtet die Einstellung für reduzierte Bewegung auf Ihrem Gerät\./);
  assert.match(de, /<h2>Was nicht geprüft wurde<\/h2>/);
  assert.match(de, /Diese Website wurde nicht auditiert\./);
  assert.match(de, /Keine Person hat sie mit einem Screenreader getestet\./);
  assert.match(de, /Sie ist nicht zertifiziert\./);
  assert.match(de, /Seite aktualisiert am/);
  assert.doesNotMatch(de, /Accessibility on this site|What was built in|What was not checked|This site was not audited|No person tested|It is not certified|Page updated on|Skip to content|What we offer|Legal notice|Privacy|Contact about/);
});

test("the statement makes no conformance claim and says it is not certified", () => {
  const allowedNegative = /\b(?:not certified|nicht zertifiziert|no certificado|pas certifié|sertifikalı değil|not audited|nicht auditiert|no se ha auditado|n'a pas été audité|denetlenmedi)\b/gi;
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    const html = accessibilityHtml(lang).replace(allowedNegative, "");
    assert.doesNotMatch(html, /compliant|certified|guaranteed|zertifiziert|konform|conforme|uyumlu|\bWCAG\b|BFSG-konform/i, `${lang}: no conformance claim`);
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
