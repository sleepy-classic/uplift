// Uplift — the ready-to-go-live card before publishing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { buildUpgradeReport } from "../shared/upgrade.js";
import { READY_WORDS } from "../docs/assets/js/ready-words.js";
import { READY_SKIPPED, auditBuiltPage, readyReport } from "../docs/assets/js/ready-check.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const SHOP_PAGE = `<!doctype html>
<html lang="de">
<head>
  <title>Bäckerei Sommer — Brot aus Leipzig</title>
  <meta name="description" content="Bäckerei Sommer in Leipzig backt täglich Brot und Brötchen mit frischen Zutaten.">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body>
  <h1>Bäckerei Sommer</h1>
  <p>Wir backen seit 1987 jeden Morgen frisches Brot in Leipzig.</p>
  <p>Rufen Sie uns an unter +49 341 555 1234. Wir beraten Sie gern.</p>
  <p>Preisliste: Brot 4,50 €, Brötchen 0,80 €.</p>
  <p>Adresse: Lindenstraße 14, 04105 Leipzig. Öffnungszeiten: Mo–Fr 7:00–18:00.</p>
  <a href="/kontakt">Kontakt</a>
</body>
</html>`;

const INCOMPLETE_PAGE = `<!doctype html>
<html>
<head></head>
<body>
  <p>Call +49 341 555 1234</p>
  <img src="photo.jpg">
  <input id="name">
</body>
</html>`;

test("the ready card sits on the result page before the publish control", async () => {
  const html = await read("docs/result.html");
  const cardAt = html.indexOf("data-ready-card");
  const publishAt = html.indexOf("data-publish-upgrade");
  assert.ok(cardAt > -1, "the result page has a ready card");
  assert.ok(publishAt > -1, "the result page has a publish button");
  assert.ok(cardAt < publishAt, "the ready card comes before the publish control");
  assert.match(html, /data-ready-card[\s\S]{0,500}Ready to go live\?/);
  assert.match(html, /data-ready-status/);
  assert.match(html, /data-publish-anyway/);
  assert.match(html, /<button class="btn" type="button" data-publish-upgrade>Put it online<\/button>/, "the normal publish button stays enabled");

  const js = await read("docs/assets/js/result.js");
  const renderAt = js.indexOf("renderReady(data.html);");
  const showAt = js.indexOf('upgradeView("result");');
  assert.ok(renderAt > -1 && showAt > renderAt, "the card is filled before the result and publish button show");
  assert.ok(js.indexOf('els.publishAnyway?.addEventListener("click", () => els.publishUpgrade?.click());') > renderAt);
});

test("a complete built page passes in one calm line", () => {
  const built = buildUpgradeReport({ html: SHOP_PAGE, url: "https://baeckerei.example/" });
  const report = readyReport(built.html, "en");
  assert.equal(report.ready, true);
  assert.equal(report.title, "Ready to go live?");
  assert.equal(report.status, "Everything passes. This page is ready to go live.");
  assert.deepEqual(report.lines, [], "an all-pass card uses one line, not a list");
  assert.equal(report.audit.titleIssue, "");
  assert.equal(report.audit.descriptionIssue, "");
  assert.equal(report.audit.langIssue, "");
  assert.equal(report.audit.h1Issue, "");
  assert.equal(report.audit.imagesWithoutAlt, 0);
  assert.equal(report.audit.inputsWithoutLabels, 0);
  assert.equal(report.audit.phoneIssue, "");
  assert.equal(report.audit.weightIssue, "");
});

test("an incomplete page shows plain pass and problem lines", () => {
  const report = readyReport(INCOMPLETE_PAGE, "en");
  assert.equal(report.ready, false);
  assert.equal(report.title, "Ready to go live?");
  assert.equal(report.status, "Not ready yet. You can still publish it.");
  assert.equal(report.anyway, "Publish anyway");
  assert.equal(report.lines.length, 4);
  assert.equal(report.lines.length + 1, 5, "the card stays at five lines including its status");
  assert.deepEqual(report.lines.map((line) => line.text), [
    "Problem: the page title is missing; the meta description is missing.",
    "Problem: the page language is not set; there is no main heading.",
    "Problem: 1 picture has no alt text; 1 form field has no label; the printed phone number is not tappable.",
    "Pass: the page weight is 134 bytes.",
  ]);
  assert.deepEqual(report.lines.map((line) => line.pass), [false, false, false, true]);
  assert.ok(report.lines.every((line) => /^(Pass|Problem):/.test(line.text)));
});

test("a complete page with a printed phone number checks the tel link", () => {
  const linked = `<!doctype html><html lang="en"><head><title>Baker in Leipzig with bread</title><meta name="description" content="Fresh bread and rolls in Leipzig every morning, baked by hand for the whole neighbourhood."></head><body><h1>Baker</h1><a href="tel:+493415551234">+49 341 555 1234</a></body></html>`;
  assert.equal(readyReport(linked, "en").ready, true);
  const plain = linked.replace('<a href="tel:+493415551234">+49 341 555 1234</a>', "<p>+49 341 555 1234</p>");
  const report = readyReport(plain, "en");
  assert.equal(report.ready, false);
  assert.match(report.lines.find((line) => line.key === "content").text, /printed phone number is not tappable/);
  const noPhone = linked.replace('<a href="tel:+493415551234">+49 341 555 1234</a>', "");
  assert.equal(readyReport(noPhone, "en").ready, true, "no printed number means the tap-to-call rule is not a problem");
});

test("page weight uses the same 400 KB line as the audit", () => {
  const head = `<!doctype html><html lang="en"><head><title>Baker in Leipzig with bread</title><meta name="description" content="Fresh bread and rolls in Leipzig every morning, baked by hand for the whole neighbourhood."></head><body><h1>Baker</h1>`;
  const small = readyReport(`${head}${"<p>Bread</p>".repeat(10)}</body></html>`, "en");
  assert.equal(small.ready, true);
  const heavy = `${head}<!-- ${"x".repeat(410 * 1024)} --></body></html>`;
  const audit = auditBuiltPage(heavy);
  assert.equal(audit.weightIssue, "large");
  const report = readyReport(heavy, "en");
  assert.equal(report.ready, false);
  assert.equal(report.lines.find((line) => line.key === "weight").pass, false);
  assert.match(report.lines.find((line) => line.key === "weight").text, /^Problem: the page is 410 KB, which is slow on a phone\.$/);
});

test("the card speaks all five languages", () => {
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    const words = READY_WORDS[lang];
    assert.ok(words);
    assert.equal(readyReport(INCOMPLETE_PAGE, lang).title, words.title);
    assert.equal(readyReport(INCOMPLETE_PAGE, lang).status, words.notReady);
    assert.equal(readyReport(INCOMPLETE_PAGE, lang).anyway, words.anyway);
    const complete = `<!doctype html><html lang="${lang}"><head><title>Baker in Leipzig with bread</title><meta name="description" content="Fresh bread and rolls in Leipzig every morning, baked by hand for the whole neighbourhood."></head><body><h1>Baker</h1></body></html>`;
    assert.equal(readyReport(complete, lang).status, words.allPass);
    assert.equal(readyReport(INCOMPLETE_PAGE, lang).lines.length, 4);
    if (lang !== "en") {
      assert.notEqual(words.title, READY_WORDS.en.title, `${lang} title is translated`);
      assert.notEqual(words.allPass, READY_WORDS.en.allPass, `${lang} pass line is translated`);
      assert.notEqual(words.notReady, READY_WORDS.en.notReady, `${lang} not-ready line is translated`);
      assert.notEqual(words.anyway, READY_WORDS.en.anyway, `${lang} publish-anyway button is translated`);
      const englishLines = readyReport(INCOMPLETE_PAGE, "en").lines.map((line) => line.text);
      assert.ok(readyReport(INCOMPLETE_PAGE, lang).lines.every((line) => !englishLines.includes(line.text)), `${lang} problem lines are translated`);
    }
  }
});

test("the local check needs no network and skips what needs one", async () => {
  const source = await read("docs/assets/js/ready-check.js");
  assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|https?:\/\//);
  assert.match(source, /readyReport\(html, lang/);
  assert.ok(READY_SKIPPED.length >= 2);
  assert.ok(READY_SKIPPED.some((line) => /network/i.test(line)));
});

test("the card never prevents publishing", async () => {
  const html = await read("docs/result.html");
  const js = await read("docs/assets/js/result.js");
  const publish = await read("docs/assets/js/publish.js");
  assert.doesNotMatch(html, /data-publish-upgrade[^>]*disabled/);
  assert.match(html, /data-publish-anyway[^>]*hidden/);
  assert.match(js, /els\.publishAnyway\.hidden = report\.ready;/);
  assert.match(js, /els\.publishAnyway\?\.addEventListener\("click", \(\) => els\.publishUpgrade\?\.click\(\)\);/);
  assert.doesNotMatch(js, /publishUpgrade[^;\n]*disabled\s*=/, "the audit never disables the publish button");
  assert.doesNotMatch(publish, /readyReport|auditBuiltPage|data-ready-card/, "the publish form has no audit gate");
  assert.match(publish, /els\.form\.addEventListener\("submit", publish\)/);
});

test("the card words live in one block and are not copied into the other dictionaries", async () => {
  const source = await read("docs/assets/js/ready-words.js");
  const others = [
    "docs/assets/js/i18n.js",
    "docs/assets/js/i18n-findings-es.js",
    "docs/assets/js/i18n-findings-fr.js",
    "docs/assets/js/i18n-findings-tr.js",
    "docs/assets/js/result.js",
    "docs/assets/js/publish.js",
    "shared/audit.js",
  ];
  for (const phrase of ["Ready to go live?", "Everything passes. This page is ready to go live.", "Not ready yet. You can still publish it.", "Publish anyway"]) {
    assert.ok(source.includes(phrase), `ready-words.js holds ${phrase}`);
    for (const file of others) {
      const text = await read(file);
      assert.ok(!text.includes(phrase), `${file} does not copy "${phrase}"`);
    }
  }
  const result = await read("docs/result.html");
  assert.equal(result.split("Ready to go live?").length - 1, 1, "the result page has one default title");
});
