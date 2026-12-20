// Uplift — piece 78: generated legal pages, legal fields and the builder step.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createSite, PAGE_FILES } from "../shared/build.js";
import {
  LEGAL_TEMPLATES,
  normaliseLegalDetails,
  prefillLegalDetails,
  renderLegalImpressumBody,
  renderLegalDatenschutzBody,
} from "../shared/legal-pages.js";
import { BUILD_EXTRA } from "../docs/assets/js/i18n-build-extra.js";

const root = path.resolve(import.meta.dirname, "..");
const BRIEF = {
  en: "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders",
  de: "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen",
};
const FILLED = {
  name: "Bäckerei Sommer e.K.",
  street: "Hauptstraße 12",
  postcode: "04109",
  city: "Leipzig",
  email: "hallo@baeckerei-sommer.de",
  vatId: "DE123456789",
};

function legalCard(html) {
  return html.match(/<section class="section shell prose legal-card">[\s\S]*?<\/section>/)?.[0] || "";
}

test("filled legal fields substitute in both pages and languages", () => {
  for (const lang of ["de", "en"]) {
    const site = createSite({ brief: BRIEF[lang], style: "brand", language: lang, legal: FILLED });
    for (const file of ["impressum.html", "datenschutz.html"]) {
      const card = legalCard(site.files[file]);
      assert.ok(card, `${lang} ${file}: legal card exists`);
      const values = file === "impressum.html" ? Object.values(FILLED) : [FILLED.name, FILLED.street, FILLED.postcode, FILLED.city, FILLED.email];
      for (const value of values) {
        assert.ok(card.includes(value), `${lang} ${file}: shows ${value}`);
      }
      assert.match(card, /href="mailto:hallo@baeckerei-sommer\.de"/, `${lang} ${file}: clickable email`);
      assert.doesNotMatch(card, /data-legal-gap/, `${lang} ${file}: no gap when every field is filled`);
      assert.match(site.files[file], /class="lede"/, `${lang} ${file}: plain intro`);
      assert.doesNotMatch(site.files[file], /[\u{1F300}-\u{1FAFF}]/u, `${lang} ${file}: no emoji`);
    }
  }
});

test("optional VAT ID is shown only when provided", () => {
  const withVat = createSite({ brief: BRIEF.en, style: "brand", language: "en", legal: FILLED });
  const withoutVat = createSite({ brief: BRIEF.en, style: "brand", language: "en", legal: { ...FILLED, vatId: "" } });
  assert.ok(legalCard(withVat.files["impressum.html"]).includes("DE123456789"));
  const card = legalCard(withoutVat.files["impressum.html"]);
  assert.doesNotMatch(card, /VAT ID|DE123456789/);
});

test("missing fields render the gap sentence and invent no operator text", () => {
  const expectedGaps = {
    en: {
      name: "Add your name or business name in Uplift to complete this page.",
      address: "Add your address in Uplift to complete this page.",
      email: "Add your email address in Uplift to complete this page.",
    },
    de: {
      name: "Ergänzen Sie Ihren Namen oder Firmennamen in Uplift, um diese Seite zu vervollständigen.",
      address: "Ergänzen Sie Ihre Anschrift in Uplift, um diese Seite zu vervollständigen.",
      email: "Ergänzen Sie Ihre E-Mail-Adresse in Uplift, um diese Seite zu vervollständigen.",
    },
  };
  for (const lang of ["de", "en"]) {
    const site = createSite({ brief: BRIEF[lang], style: "brand", language: lang });
    for (const file of ["impressum.html", "datenschutz.html"]) {
      const card = legalCard(site.files[file]);
      for (const sentence of Object.values(expectedGaps[lang])) {
        assert.ok(card.includes(sentence), `${lang} ${file}: gap sentence ${sentence}`);
      }
      assert.equal((card.match(/data-legal-gap=/g) || []).length, 3, `${lang} ${file}: three marked gaps`);
      assert.doesNotMatch(card, /placeholder|Max Mustermann|Erika Mustermann|Musterstraße|Musterstraße 1|Hauptstraße 12|example\.com|beispiel\.de|04109/i, `${lang} ${file}: no made-up example looks real`);
      assert.doesNotMatch(card, /DE\d{9}/, `${lang} ${file}: no made-up VAT number`);
    }
  }
});

test("partial fields complete only the given part and keep a gap for the rest", () => {
  const site = createSite({
    brief: BRIEF.en,
    style: "brand",
    language: "en",
    legal: { name: "Bakery Sommer", email: "hello@bakery-sommer.test" },
  });
  const card = legalCard(site.files["impressum.html"]);
  assert.ok(card.includes("Bakery Sommer"));
  assert.ok(card.includes("hello@bakery-sommer.test"));
  assert.ok(card.includes(LEGAL_TEMPLATES.en.gaps.address));
  assert.doesNotMatch(card, /data-legal-gap="name"|data-legal-gap="email"/);
  assert.match(card, /data-legal-gap="address"/);
});

test("both legal pages exist and every generated page links them in the footer", () => {
  assert.ok(PAGE_FILES.includes("impressum.html"));
  assert.ok(PAGE_FILES.includes("datenschutz.html"));
  for (const lang of ["de", "en"]) {
    const site = createSite({ brief: BRIEF[lang], style: "brand", language: lang });
    assert.ok(site.files["impressum.html"], `${lang}: impressum exists`);
    assert.ok(site.files["datenschutz.html"], `${lang}: datenschutz exists`);
    assert.equal(site.pages["impressum.html"].score, 100, `${lang}: impressum scores 100`);
    assert.equal(site.pages["datenschutz.html"].score, 100, `${lang}: datenschutz scores 100`);
    for (const file of PAGE_FILES) {
      const html = site.files[file];
      assert.match(html, /<footer class="site-footer">[\s\S]*?<\/footer>/, `${lang} ${file}: footer exists`);
      const footer = html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0] || "";
      assert.match(footer, /<a href="impressum\.html">/, `${lang} ${file}: footer links Impressum`);
      assert.match(footer, /<a href="datenschutz\.html">/, `${lang} ${file}: footer links Datenschutz`);
    }
  }
});

test("German and English § 5 DDG templates cover name, address and email", () => {
  for (const lang of ["de", "en"]) {
    const t = LEGAL_TEMPLATES[lang].impressum;
    const text = Object.values(t).join(" ");
    assert.match(t.legalHeading, /§ 5 DDG/, `${lang}: cites § 5 DDG`);
    assert.match(text, lang === "de" ? /Name/ : /Name/, `${lang}: name heading`);
    assert.match(text, lang === "de" ? /Anschrift|Straße|Postleitzahl|Ort/ : /Address|Street|Postcode|City/, `${lang}: address heading`);
    assert.match(text, lang === "de" ? /E-Mail/ : /Email/, `${lang}: email heading`);
    const filled = renderLegalImpressumBody(lang, FILLED);
    for (const value of [FILLED.name, FILLED.street, FILLED.postcode, FILLED.city, FILLED.email, "§ 5 DDG"]) {
      assert.ok(filled.includes(value), `${lang}: § 5 page shows ${value}`);
    }
    assert.doesNotMatch(filled, /data-legal-gap/, `${lang}: filled § 5 page has no gap`);
  }
});

test("privacy templates name every Art. 13 GDPR category in both languages", () => {
  const required = {
    en: [/controller/i, /what we store/i, /legal basis/i, /Art\. 6\(1\)\(b\) GDPR/, /Art\. 6\(1\)\(f\) GDPR/, /recipients/i, /how long we keep data/i, /24 hours/, /rights/i, /Art\. 15 GDPR/, /Art\. 16 GDPR/, /Art\. 17 GDPR/, /Art\. 18 GDPR/, /Art\. 20 GDPR/, /Art\. 21 GDPR/, /Art\. 22 GDPR/, /Art\. 77 GDPR/, /supervisory authority/i, /Art\. 13 GDPR/, /automated decision/i, /check it for their own business/i, /Google Gemini/, /Google's Gemini API/, /We use the paid API, where Google does not use prompts to improve its products/, /if that ever changes, we say so on this page first/, /Supabase/, /Cloudflare/],
    de: [/Verantwortlicher/, /Was wir speichern/, /Rechtsgrundlage/i, /Art\. 6 Abs\. 1 lit\. b DSGVO/, /Art\. 6 Abs\. 1 lit\. f DSGVO/, /Empfänger/i, /Wie lange wir Daten speichern/, /24 Stunden/, /Rechte/, /Art\. 15 DSGVO/, /Art\. 16 DSGVO/, /Art\. 17 DSGVO/, /Art\. 18 DSGVO/, /Art\. 20 DSGVO/, /Art\. 21 DSGVO/, /Art\. 22 DSGVO/, /Art\. 77 DSGVO/, /Aufsichtsbehörde/i, /Art\. 13 DSGVO/, /Automatisierte Entscheidungen/i, /für seinen eigenen Betrieb prüfen/i, /Google Gemini/, /Googles Gemini API/, /Wir nutzen die bezahlte API, bei der Google Eingaben nicht zur Verbesserung seiner Produkte verwendet/, /wenn sich das ändert, teilen wir es zuerst auf dieser Seite mit/, /Supabase/, /Cloudflare/],
  };
  for (const lang of ["de", "en"]) {
    const t = LEGAL_TEMPLATES[lang].datenschutz;
    const text = Object.values(t).join(" ");
    for (const pattern of required[lang]) assert.match(text, pattern, `${lang}: privacy template covers ${pattern}`);
    const filled = renderLegalDatenschutzBody(lang, FILLED);
    for (const value of [FILLED.name, FILLED.street, FILLED.postcode, FILLED.city, FILLED.email]) {
      assert.ok(filled.includes(value), `${lang}: privacy page names controller detail ${value}`);
    }
    assert.doesNotMatch(filled, /data-legal-gap/, `${lang}: filled privacy page has no gap`);
  }
});

test("prefill reads real brief facts and normalises full address lines", () => {
  const prefill = prefillLegalDetails("Bäckerei Sommer, Hauptstraße 12, 04109 Leipzig, hallo@beispiel.de");
  assert.deepEqual(prefill, {
    name: "Bäckerei Sommer",
    street: "Hauptstraße 12",
    postcode: "04109",
    city: "Leipzig",
    email: "hallo@beispiel.de",
    vatId: "",
  });
  const plain = prefillLegalDetails("a bakery in Leipzig, dark bread, open 6:30 to 18:00");
  assert.equal(plain.name, "");
  assert.equal(plain.street, "");
  assert.equal(plain.postcode, "");
  assert.equal(plain.email, "");
  assert.equal(plain.vatId, "");
  const parsed = normaliseLegalDetails({ address: "Hauptstraße 12, 04109 Leipzig" }, "");
  assert.equal(parsed.street, "Hauptstraße 12");
  assert.equal(parsed.postcode, "04109");
  assert.equal(parsed.city, "Leipzig");
  const prefilledSite = createSite({ brief: "Bäckerei Sommer, Hauptstraße 12, 04109 Leipzig, hallo@beispiel.de, dunkles Brot", style: "brand", language: "de" });
  const card = legalCard(prefilledSite.files["impressum.html"]);
  assert.ok(card.includes("Bäckerei Sommer"));
  assert.ok(card.includes("Hauptstraße 12"));
  assert.ok(card.includes("04109 Leipzig"));
  assert.ok(card.includes("hallo@beispiel.de"));
});

test("build form has a collapsed legal step, sends legal fields and prefills them", async () => {
  const html = await readFile(path.join(root, "docs/build.html"), "utf8");
  const first = await readFile(path.join(root, "scripts/first-screen/build.html"), "utf8");
  const js = await readFile(path.join(root, "docs/assets/js/build.js"), "utf8");
  const bundle = await readFile(path.join(root, "docs/assets/js/pages/build.min.js"), "utf8");
  const css = await readFile(path.join(root, "docs/assets/css/build.css"), "utf8");
  for (const source of [html, first]) {
    assert.match(source, /<details class="legal-details" data-legal-details>/, "collapsed details element");
    assert.doesNotMatch(source, /<details class="legal-details" data-legal-details open/, "closed until the customer opens it");
    for (const field of ["name", "street", "postcode", "city", "email", "vatId"]) {
      assert.match(source, new RegExp(`data-legal-field="${field}"`), `has ${field} field`);
    }
    assert.match(source, /data-i18n="build\.legal\.open"[^>]*>Add legal details</, "button text is Add legal details");
  }
  assert.match(css, /\.legal-details\b/, "legal details styles exist");
  assert.match(css, /\.legal-details\[open\]/, "open state styled");
  assert.match(js, /prefillLegalDetails/, "builder prefills from the brief");
  assert.match(js, /legalValues\(\)/, "builder reads legal fields");
  assert.match(js, /legal:\s*legalValues\(\)/, "build request sends legal");
  assert.match(js, /syncLegalPrefill/, "brief input syncs legal prefill");
  assert.match(bundle, /data-legal-field/, "bundle includes the legal step code");
  assert.match(bundle, /legal:\s*[a-zA-Z_$]+\(\)/, "bundle sends legal");
  const keys = ["open", "note", "name", "address", "street", "postcode", "city", "email", "vat", "prefill"].map((key) => `build.legal.${key}`);
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    for (const key of keys) assert.ok(typeof BUILD_EXTRA[lang][key] === "string" && BUILD_EXTRA[lang][key].length > 0, `${lang}: ${key}`);
  }
});
