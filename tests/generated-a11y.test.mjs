// Uplift — the cheap basics on every generated page: one h1, heading order
// without skips, the customer's alt text kept exactly, a visible focus ring,
// form labels only from the field's own words, and a plain report in /result.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { analyzeHtml } from "../shared/audit.js";
import { buildUpgradeReport, renderUpgrade, buildRulesPlan, extractBrand, extractPage } from "../shared/upgrade.js";
import { fixTemplateHtml, generatedBasics, normalizeHeadingsHtml } from "../shared/template-fixes.js";
import { createSite } from "../shared/build.js";
import { extractFacts, sanitizeAiPage } from "../shared/ai.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");
const levels = (html) => [...html.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
const alts = (html) => [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);

test("headings remap in order: one h1, no skipped levels, words, ids and anchors stay", () => {
  const broken = `<html><head><title>Bakery in town</title></head><body>
    <h1 id="top">Fresh bread</h1>
    <h3 id="skip" class="lead">Our bread</h3>
    <h1 id="second">Second main</h1>
    <h4 id="deep">Deep cut</h4>
    <a href="#skip">Jump to bread</a>
  </body></html>`;
  const fixed = normalizeHeadingsHtml(broken);
  const list = levels(fixed);
  assert.equal(list.filter((level) => level === 1).length, 1, "exactly one h1");
  assert.equal(list[1] - list[0] <= 1 && list[2] - list[1] <= 1 && list[3] - list[2] <= 1, true, "no skipped levels");
  assert.deepEqual(list, [1, 2, 2, 3]);
  for (const text of ["Fresh bread", "Our bread", "Second main", "Deep cut"]) assert.match(fixed, new RegExp(text));
  for (const id of ["top", "skip", "second", "deep"]) assert.match(fixed, new RegExp(`id="${id}"`));
  assert.match(fixed, /class="lead"/);
  assert.match(fixed, /href="#skip"/);
  assert.match(fixed, /<a href="#skip">Jump to bread<\/a>/);
});

test("the template pipeline fixes headings and keeps the original words and ids", () => {
  const source = `<html><head><title>A long enough title for the page</title><style>body{color:#111;background:#fff}</style></head>
    <body><h1 id="main">Hello</h1><h4 id="open">Opening hours</h4><h1 id="other">More</h1><a href="#open">See hours</a></body></html>`;
  const { html } = fixTemplateHtml(source, { background: "#ffffff" });
  const list = levels(html);
  assert.equal(list.filter((level) => level === 1).length, 1);
  for (let i = 1; i < list.length; i += 1) assert.ok(list[i] - list[i - 1] <= 1, `heading jump at ${i}`);
  assert.match(html, /id="open"/);
  assert.match(html, /href="#open"/);
  assert.match(html, /Opening hours/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /overflow-wrap:anywhere/);
});

test("generated customer page has one h1, clean heading order and focus-visible", () => {
  const source = `<html lang="en"><head><title>Bakery Sommer in Leipzig with fresh bread</title></head><body>
    <h1>Bakery Sommer</h1><h3>Bread</h3><h1>Our shop</h1><h4>Hours</h4>
    <p>We bake fresh bread every morning in Leipzig and sell it in the shop.</p>
    <img src="/bread.jpg" alt="Fresh bread on the table">
    <form action="/contact" method="post"><label for="mail">Email</label><input id="mail" name="email" type="email"></form>
  </body></html>`;
  const report = buildUpgradeReport({ html: source, url: "https://baeckerei.example/" });
  const list = levels(report.html);
  assert.equal(list.filter((level) => level === 1).length, 1);
  for (let i = 1; i < list.length; i += 1) assert.ok(list[i] - list[i - 1] <= 1, `heading jump at ${i}`);
  assert.match(report.html, /:focus-visible/);
  const imgs = alts(report.html);
  assert.ok(imgs.length > 0);
  for (const tag of imgs) assert.match(tag, /\salt="/i, `image needs alt attribute: ${tag}`);
  assert.equal(report.basics.checked, true);
  assert.equal(report.basics.certified, false);
  for (const id of ["h1", "heading-order", "image-alt", "focus-visible"]) {
    assert.equal(report.basics.checks.find((check) => check.id === id).status, "pass", id);
  }
  assert.equal(report.basics.checks.find((check) => check.id === "phone-320").status, "cannot-tell");
  assert.equal(report.scoreAfter, analyzeHtml(report.html).score);
});

test("customer alt text is kept exactly, empty stays empty and missing becomes empty", () => {
  const source = `<html lang="de"><head><title>Bäckerei Sommer in Leipzig — frisches Brot</title></head><body>
    <header><img class="logo" src="/logo.png" width="100" height="40"></header>
    <h1>Bäckerei Sommer</h1>
    <p>Frisches Brot und Brötchen aus der eigenen Backstube in Leipzig.</p>
    <img src="/bread.jpg" alt="Brot &amp; Brötchen auf dem Tisch" width="800" height="600">
    <img src="/line.png" alt="" width="800" height="20">
    <img src="/shop.jpg" width="800" height="600">
  </body></html>`;
  const report = buildUpgradeReport({ html: source, url: "https://baeckerei.example/" });
  assert.ok(!/Photo \d|Bäckerei Sommer logo|Image: /i.test(report.html), "no invented alt text");
  for (const tag of alts(report.html)) {
    assert.match(tag, /\salt="/i);
    if (/bread\.jpg/.test(tag)) assert.match(tag, /alt="Brot &amp; Brötchen auf dem Tisch"/);
    if (/line\.png/.test(tag)) assert.match(tag, /alt=""/);
    if (/shop\.jpg/.test(tag)) assert.match(tag, /alt=""/);
  }
  const preserved = report.basics.checks.find((check) => check.id === "alt-preserved");
  assert.equal(preserved.status, "pass");
});

test("form labels come only from the field's own text; unclear fields go to the owner", () => {
  const source = `<html lang="de"><head><title>Bäckerei Sommer in Leipzig — Kontakt</title></head><body>
    <h1>Bäckerei Sommer</h1>
    <p>Schreiben Sie uns, wir backen frisches Brot in Leipzig und antworten bald.</p>
    <form action="/kontakt" method="post">
      <label for="mail">E-Mail</label><input id="mail" name="email" type="email">
      <label>Nachricht <textarea name="message"></textarea></label>
      <input name="phone" type="tel" placeholder="Ihre Telefonnummer">
      <input aria-label="Ihr Name" name="name">
      <input name="x7" type="text">
    </form>
  </body></html>`;
  const page = extractPage(source, "https://baeckerei.example/");
  assert.equal(page.fields.length, 5);
  assert.equal(page.fields[0].label, "E-Mail");
  assert.equal(page.fields[1].label, "Nachricht");
  assert.equal(page.fields[2].label, "Ihre Telefonnummer");
  assert.equal(page.fields[3].label, "Ihr Name");
  assert.equal(page.fields[4].label, "");
  assert.equal(page.fields[4].needsLabel, true);

  const report = buildUpgradeReport({ html: source, url: "https://baeckerei.example/" });
  assert.match(report.html, /<label for="f1">E-Mail<\/label>/);
  assert.match(report.html, /<label for="f2">Nachricht<\/label>/);
  assert.match(report.html, /<label for="f3">Ihre Telefonnummer<\/label>/);
  assert.match(report.html, /<label for="f4">Ihr Name<\/label>/);
  assert.doesNotMatch(report.html, /<label for="f5">/);
  assert.doesNotMatch(report.html, /Field 5|aria-label="x7"|>X7</i, "no invented label");
  assert.deepEqual(report.ownerFixes.map((field) => field.name), ["x7"]);
  assert.equal(report.basics.checks.find((check) => check.id === "form-labels").status, "fail");
  assert.equal(report.after.metrics.inputsWithoutLabels, 1);
});

test("legacy renderer and AI sanitiser keep the same heading, alt and focus basics", () => {
  const source = `<html lang="de"><head><title>Bäckerei Sommer in Leipzig — frisches Brot</title></head><body>
    <h1>Bäckerei Sommer</h1><h3 id="bread">Brot</h3><h1>Kontakt</h1>
    <p>Seit 1987 backen wir jeden Morgen frisches Brot in Leipzig.</p>
    <img src="/bread.jpg" alt="Frisches Brot">
    <img src="/deco.png" alt="">
    <form action="/kontakt"><label for="m">E-Mail</label><input id="m" name="email" type="email"><input name="x7" placeholder=""></form>
  </body></html>`;
  const page = extractPage(source, "https://baeckerei.example/");
  const legacy = renderUpgrade(buildRulesPlan(page), page, { html: source, brand: extractBrand(source, page) });
  assert.equal(levels(legacy.html).filter((level) => level === 1).length, 1);
  assert.equal(levels(legacy.html).every((level, i, list) => i === 0 || level - list[i - 1] <= 1), true);
  assert.match(legacy.html, /:focus-visible/);
  assert.match(legacy.html, /<img src="[^"]*bread\.jpg" alt="Frisches Brot"/);
  assert.match(legacy.html, /<img src="[^"]*deco\.png" alt=""/);
  assert.doesNotMatch(legacy.html, /<label for="f2">/);

  const facts = extractFacts(source, "https://baeckerei.example/");
  const raw = `<!doctype html><html lang="de"><head><title>Bäckerei Sommer</title><style>body{color:#111;background:#fff;width:1200px}</style></head>
    <body><h1>Bäckerei Sommer</h1><h4 id="hours">Öffnungszeiten</h4><h1>Kontakt</h1>
    <img src="https://baeckerei.example/bread.jpg" alt="Invented alt">
    <form><input name="x7" type="text"></form></body></html>`;
  const clean = sanitizeAiPage(raw, facts);
  const cleanLevels = levels(clean);
  assert.equal(cleanLevels.filter((level) => level === 1).length, 1);
  assert.equal(cleanLevels.every((level, i, list) => i === 0 || level - list[i - 1] <= 1), true);
  assert.match(clean, /alt="Frisches Brot"/, "the customer alt wins over the model alt");
  assert.match(clean, /:focus-visible/);
  assert.match(clean, /overflow-wrap:anywhere/);
  assert.match(clean, /max-width:100%/);
  assert.doesNotMatch(clean, /aria-label="Field|aria-label="x7"/, "no invented field label");
});

test("the result page carries a checked, not certified report in all five languages", async () => {
  const resultHtml = await read("docs/result.html");
  const block = await read("docs/assets/js/checks-block.js");
  assert.match(resultHtml, /data-generated/);
  assert.match(block, /Generated page basics — checked/);
  assert.match(block, /Checked, not certified\./);
  for (const lang of ["en", "de", "es", "fr", "tr"]) assert.match(block, new RegExp(`${lang}: \\{`));
  for (const phrase of ["nicht zertifiziert", "no certificado", "pas certifié", "sertifikalı değil"]) {
    assert.ok(block.includes(phrase), `translated honest wording: ${phrase}`);
  }
  for (const id of ["h1", "heading-order", "image-alt", "alt-preserved", "focus-visible", "form-labels", "phone-320"]) {
    assert.ok(block.includes(`"${id}"`) || block.includes(`\"${id}\"`), `report check ${id}`);
  }
  assert.match(block, /dataset\.status/);
  assert.match(block, /cannot-tell/);
  assert.doesNotMatch(block, /EAA compliant|fully accessible|WCAG compliant|legally accessible/i);

  const empty = generatedBasics("");
  assert.equal(empty.status, "cannot-tell");
  assert.equal(empty.checked, false);
  assert.equal(empty.certified, false);
});

test("builder site pages and CSS carry the same basics", () => {
  const site = createSite({ brief: "Bakery in Leipzig with fresh bread, open 9:00-18:00, Lindenstraße 14, 04105 Leipzig", language: "de" });
  for (const file of ["index.html", "services.html", "about.html", "contact.html", "impressum.html", "datenschutz.html", "accessibility.html"]) {
    const html = site.files[file];
    const list = levels(html);
    assert.equal(list.filter((level) => level === 1).length, 1, `${file} has one h1`);
    for (let i = 1; i < list.length; i += 1) assert.ok(list[i] - list[i - 1] <= 1, `${file} heading order`);
    for (const tag of alts(html)) assert.match(tag, /\salt="/i, `${file} image alt`);
  }
  const css = site.files["assets/style.css"];
  assert.match(css, /:focus-visible/);
  assert.match(css, /overflow-wrap: anywhere/);
  assert.match(css, /min-width: 0/);
  assert.match(css, /max-width: 100%/);
});
