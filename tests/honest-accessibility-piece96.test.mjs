// Uplift — piece 96: keep the accessibility page honest.
// No conformance claims are generated or written on our own pages. The
// generated page states what was built in and what was not checked in all five
// languages, and the BFSG paragraph appears only when the owner says yes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { createSite, ACCESSIBILITY_COPY } from "../shared/build.js";
import { normaliseLegalDetails, legalHasDetails } from "../shared/legal-pages.js";
import { BUILD_EXTRA } from "../docs/assets/js/i18n-build-extra.js";
import { STATEMENT_WORDS } from "../docs/assets/js/statement-words.js";
import { accessibilityWords } from "../docs/assets/js/a11y.js";

const root = path.resolve(import.meta.dirname, "..");
const LANGS = ["en", "de", "es", "fr", "tr"];
const BRIEF = "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders";

// Words that deny a claim are required on the generated page. Strip them before
// the scan so "not certified" stays allowed while positive claims fail.
const NEGATIVE = /\b(?:not\s+(?:certified|audited)|nicht\s+(?:zertifiziert|auditiert)|no\s+(?:está\s+)?certificado|no\s+se\s+ha\s+auditado|pas\s+certifié|n'a\s+pas\s+été\s+audité|sertifikalı\s+değil|denetlenmedi)\b/gi;
const CLAIM = /BFSG[-\s]?konform|barrierefrei\s+nach\s+WCAG|WCAG\s*2\.[12](?:\s*(?:AA|level\s*AA|Stufe\s*AA|nivel\s*AA))?|\bAA[-\s]?konform|\b(?:compliant|compliance|certified|certification|zertifiziert|zertifizierung|konform|konforme|conforme|conformité|uyumlu|uyumluluk|garantie|garantiert|garantizado|garantizada|garantili)\b/i;

const esc = (value) => String(value ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

function assertNoClaim(text, label) {
  const cleaned = String(text).replace(NEGATIVE, "");
  const match = CLAIM.exec(cleaned);
  assert.equal(match, null, `${label}: conformance claim "${match?.[0]}"`);
  assert.doesNotMatch(cleaned, /\bWCAG\b/i, `${label}: names WCAG`);
}

function accessibilityHtml(lang, extra = {}) {
  return createSite({ brief: BRIEF, style: "brand", language: lang, ...extra }).files["accessibility.html"];
}

function collectStrings(value, trail, out) {
  if (typeof value === "string") out.push([trail, value]);
  else if (Array.isArray(value)) value.forEach((item, index) => collectStrings(item, `${trail}[${index}]`, out));
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) collectStrings(item, trail ? `${trail}.${key}` : key, out);
  }
}

test("no generated page in any language carries a conformance claim", () => {
  for (const lang of LANGS) {
    const site = createSite({ brief: BRIEF, style: "brand", language: lang });
    for (const [file, body] of Object.entries(site.files)) {
      assertNoClaim(body, `${lang} ${file}`);
    }
    assertNoClaim(accessibilityHtml(lang, { legal: { onlineSales: true } }), `${lang} accessibility with BFSG paragraph`);
  }
  for (const [lang, pack] of Object.entries(ACCESSIBILITY_COPY)) {
    const strings = [];
    collectStrings(pack, "", strings);
    for (const [trail, text] of strings) assertNoClaim(text, `ACCESSIBILITY_COPY.${lang}.${trail}`);
  }
});

test("our own pages, pricing, germany and statement copy carry no conformance claim", async () => {
  const htmlFiles = (await readdir(path.join(root, "docs"))).filter((name) => name.endsWith(".html"));
  for (const name of htmlFiles) {
    const html = await readFile(path.join(root, "docs", name), "utf8");
    assertNoClaim(html, `docs/${name}`);
  }
  const llms = await readFile(path.join(root, "docs/llms.txt"), "utf8");
  assertNoClaim(llms, "docs/llms.txt");

  const packs = { STATEMENT_WORDS, BUILD_EXTRA, ACCESSIBILITY_COPY };
  for (const [source, pack] of Object.entries(packs)) {
    const strings = [];
    collectStrings(pack, "", strings);
    for (const [trail, text] of strings) assertNoClaim(text, `${source}.${trail}`);
  }
  for (const lang of LANGS) {
    const words = accessibilityWords(lang);
    const strings = [];
    collectStrings(words, "", strings);
    for (const [trail, text] of strings) assertNoClaim(text, `a11y.${lang}.${trail}`);
  }
  const a11ySource = await readFile(path.join(root, "docs/assets/js/a11y.js"), "utf8");
  assert.doesNotMatch(a11ySource, /\bWCAG\b/i, "the audit wording module names no standard");
});

test("both lists are present in the generated page in all five languages", () => {
  for (const lang of LANGS) {
    const pack = ACCESSIBILITY_COPY[lang];
    assert.ok(pack, `${lang}: copy exists`);
    assert.equal(pack.items.length, 6, `${lang}: built-in list has six points`);
    assert.equal(pack.notDone.length, 3, `${lang}: unchecked list has three points`);
    if (lang !== "en") {
      assert.notEqual(pack.doneTitle, ACCESSIBILITY_COPY.en.doneTitle, `${lang}: done title is translated`);
      assert.notEqual(pack.notDoneTitle, ACCESSIBILITY_COPY.en.notDoneTitle, `${lang}: not-checked title is translated`);
    }
    const html = accessibilityHtml(lang);
    assert.match(html, new RegExp(`<html lang="${lang}"`), `${lang}: page language`);
    assert.ok(html.includes(`<h2>${esc(pack.doneTitle)}</h2>`), `${lang}: built-in heading`);
    assert.ok(html.includes(`<h2>${esc(pack.notDoneTitle)}</h2>`), `${lang}: not-checked heading`);
    for (const item of pack.items) assert.ok(html.includes(esc(item)), `${lang}: built-in item "${item}"`);
    for (const item of pack.notDone) assert.ok(html.includes(esc(item)), `${lang}: unchecked item "${item}"`);
    if (lang !== "en") assert.doesNotMatch(html, /What was built in|What was not checked/, `${lang}: no English fallback list titles`);
  }
});

test("the BFSG paragraph appears only when customers can buy or book online", () => {
  for (const lang of LANGS) {
    const pack = ACCESSIBILITY_COPY[lang];
    const no = accessibilityHtml(lang);
    const noExplicit = accessibilityHtml(lang, { legal: { onlineSales: false } });
    const yes = accessibilityHtml(lang, { legal: { onlineSales: true } });
    for (const [label, html] of [["default", no], ["no", noExplicit]]) {
      assert.doesNotMatch(html, /BFSG|electronic business service|elektronischen Geschäftsdienst|servicio comercial electrónico|service commercial électronique|elektronik bir ticari hizmet/i, `${lang}:${label} has no BFSG paragraph`);
      assert.ok(!html.includes(esc(pack.bfsg)), `${lang}:${label} omits the paragraph`);
    }
    assert.ok(yes.includes(esc(pack.bfsg)), `${lang}: yes adds the exact paragraph`);
    assert.match(yes, /BFSG/, `${lang}: paragraph names the BFSG`);
    assert.ok(!yes.includes("not legal advice"), `${lang}: no legal advice`);
  }
  assert.equal(normaliseLegalDetails({ onlineSales: true }).onlineSales, true);
  assert.equal(normaliseLegalDetails({ onlineSales: "no" }).onlineSales, undefined);
  assert.equal(normaliseLegalDetails({ onlineSales: "yes" }).onlineSales, true);
  assert.equal(legalHasDetails({ onlineSales: true }), true);
  assert.equal(legalHasDetails({ onlineSales: false }), false);
  assert.equal(legalHasDetails({}), false);
});

test("the builder legal step asks the online question once, in all five languages", async () => {
  const sources = [
    ["docs/build.html", await readFile(path.join(root, "docs/build.html"), "utf8")],
    ["scripts/first-screen/build.html", await readFile(path.join(root, "scripts/first-screen/build.html"), "utf8")],
  ];
  const QUESTION = "Can customers buy from you or book a time online on this site?";
  for (const [name, source] of sources) {
    assert.equal((source.match(/Can customers buy from you or book a time online on this site\?/g) || []).length, 1, `${name}: question shown once`);
    assert.equal((source.match(/data-legal-field="onlineSales"/g) || []).length, 1, `${name}: one online answer control`);
    assert.equal((source.match(/<select[^>]*data-legal-field="onlineSales"/g) || []).length, 1, `${name}: select control`);
    assert.ok(source.includes(`for="build-legal-online" data-i18n="build.legal.online">${QUESTION}</label>`), `${name}: question labels the control`);
  }
  const keys = ["build.legal.online", "build.legal.onlineYes", "build.legal.onlineNo"];
  for (const lang of LANGS) {
    for (const key of keys) {
      assert.ok(typeof BUILD_EXTRA[lang][key] === "string" && BUILD_EXTRA[lang][key].length > 0, `${lang}: ${key}`);
    }
    if (lang !== "en") assert.notEqual(BUILD_EXTRA[lang]["build.legal.online"], QUESTION, `${lang}: question is translated`);
  }
  assert.equal(BUILD_EXTRA.en["build.legal.online"], QUESTION);
});
