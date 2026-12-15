// Uplift — audit rules tests (run: node --test tests/)
import test from "node:test";
import assert from "node:assert/strict";
import { analyzeHtml, checkNoJavaScript, countWords, decodeEntities, parseAttributes } from "../shared/audit.js";

const GOOD_PAGE = `<!doctype html>
<html lang="de">
<head>
  <title>Dachdecker in Leipzig — Notdienst am Wochenende</title>
  <meta name="description" content="Wir reparieren Dächer in Leipzig und Umgebung. Fester Preis, Termin in 48 Stunden, Notdienst am Wochenende.">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body>
  <h1>Dachdecker in Leipzig</h1>
  <h2>Was wir machen</h2>
  <p>${"Wir reparieren und decken Dächer in Leipzig und Umgebung. ".repeat(22)}</p>
  <img src="team.jpg" alt="Unser Team vor einem Haus">
  <img src="job.jpg" alt="Ein neues Dach">
  <a href="/preise.html">Preise</a>
  <a href="/kontakt.html">Kontakt</a>
  <form>
    <label for="email">E-Mail</label>
    <input id="email" type="email" name="email">
  </form>
</body>
</html>`;

test("a good page scores high and has no findings", () => {
  const report = analyzeHtml(GOOD_PAGE, { bytes: GOOD_PAGE.length });
  assert.equal(report.findings.length, 0);
  assert.ok(report.score >= 95, `score was ${report.score}`);
  assert.equal(report.metrics.lang, "de");
  assert.equal(report.metrics.images, 2);
  assert.equal(report.metrics.imagesWithoutAlt, 0);
  assert.equal(report.metrics.h1Count, 1);
  assert.equal(report.metrics.inputsWithoutLabels, 0);
  assert.equal(report.metrics.javaScriptRequired, false);
  assert.equal(report.findings.filter((f) => f.severity === "high").length, 0);
});

test("an empty page scores low and flags the basics", () => {
  const report = analyzeHtml("<html><body><div></div></body></html>", { bytes: 38 });
  assert.ok(report.score < 40, `score was ${report.score}`);
  const ids = report.findings.map((f) => f.id);
  for (const id of ["title-missing", "description-missing", "viewport-missing", "lang-missing", "h1-missing", "thin-content"]) {
    assert.ok(ids.includes(id), `missing finding ${id}: ${ids.join(",")}`);
  }
  const severities = new Set(report.findings.map((f) => f.severity));
  assert.ok(severities.has("high"));
  assert.ok(severities.has("medium"));
});

test("every finding has a severity, a why and a fix", () => {
  const report = analyzeHtml("<html><body><p>short</p></body></html>");
  assert.ok(report.findings.length > 0);
  for (const finding of report.findings) {
    assert.ok(["high", "medium", "low"].includes(finding.severity), finding.id);
    assert.ok(finding.why.length > 20, `${finding.id} needs a plain-English why`);
    assert.ok(finding.fix.length > 10, `${finding.id} needs a fix`);
    assert.ok(!/ssrf|canonicalisation|aa-contrast/i.test(finding.why), "no jargon in findings");
  }
});

test("title length rules", () => {
  const short = analyzeHtml("<html lang='de'><head><title>Shop</title></head><body></body></html>");
  assert.ok(short.findings.some((f) => f.id === "title-short"));
  const long = analyzeHtml(`<html lang='de'><head><title>${"a".repeat(80)}</title></head><body></body></html>`);
  assert.ok(long.findings.some((f) => f.id === "title-long"));
});

test("viewport with a fixed width is a medium problem", () => {
  const report = analyzeHtml('<html lang="de"><head><title>Eine ausreichend lange Seitenüberschrift</title><meta name="viewport" content="width=1024"></head><body></body></html>');
  const finding = report.findings.find((f) => f.id === "viewport-fixed");
  assert.ok(finding);
  assert.equal(finding.severity, "medium");
});

test("images without alt are counted, empty alt is allowed", () => {
  const report = analyzeHtml('<html lang="de"><body><img src="a.jpg"><img src="b.jpg" alt=""><img src="c.jpg"></body></html>');
  assert.equal(report.metrics.images, 3);
  assert.equal(report.metrics.imagesWithoutAlt, 2);
  const finding = report.findings.find((f) => f.id === "images-no-alt");
  assert.equal(finding.severity, "medium");
  assert.match(finding.title, /2 images/);
});

test("three or more images without alt are high severity", () => {
  const report = analyzeHtml('<html lang="de"><body><img src="a.jpg"><img src="b.jpg"><img src="c.jpg"></body></html>');
  assert.equal(report.findings.find((f) => f.id === "images-no-alt").severity, "high");
});

test("heading structure: multiple h1 and skipped levels", () => {
  const report = analyzeHtml("<html lang='de'><body><h1>One</h1><h1>Two</h1><h4>Jump</h4></body></html>");
  assert.equal(report.metrics.h1Count, 2);
  assert.ok(report.findings.some((f) => f.id === "h1-multiple"));
  assert.ok(report.findings.some((f) => f.id === "headings-skip"));
  assert.equal(report.metrics.skippedHeadingLevels, 1);
});

test("form fields need a label, aria-label or wrapping label", () => {
  const report = analyzeHtml(`<html lang="de"><body>
    <input name="a">
    <label for="b">B</label><input id="b" name="b">
    <label>C <input name="c"></label>
    <input name="d" aria-label="D">
    <input type="hidden" name="e">
  </body></html>`);
  assert.equal(report.metrics.inputsWithoutLabels, 1);
  assert.ok(report.findings.some((f) => f.id === "inputs-no-label"));
});

test("a JavaScript-only shell is flagged", () => {
  const html = `<html lang="de"><head><title>App</title></head><body><div id="root"></div><script src="app.js"></script></body></html>`;
  const result = checkNoJavaScript(html, 0);
  assert.equal(result.works, false);
  const report = analyzeHtml(html);
  assert.equal(report.metrics.javaScriptRequired, true);
  assert.ok(report.findings.some((f) => f.id === "needs-javascript"));
});

test("a page without scripts is never called JavaScript-only", () => {
  const html = `<html lang="de"><head><title>Kleine Seite über Brot</title></head><body><h1>Brot</h1><p>Wir backen Brot in Leipzig. Kommen Sie vorbei.</p></body></html>`;
  const report = analyzeHtml(html);
  assert.equal(report.metrics.javaScriptRequired, false);
  assert.ok(report.findings.some((f) => f.id === "thin-content"));
  assert.ok(!report.findings.some((f) => f.id === "needs-javascript"));
});

test("one script and little text is thin content, not a JavaScript page", () => {
  const html = `<html lang="en"><head><title>Example Domain</title><script>var a = 1;</script></head><body><p>This domain is for use in documentation examples.</p></body></html>`;
  const report = analyzeHtml(html);
  assert.equal(report.metrics.javaScriptRequired, false);
  assert.ok(!report.findings.some((f) => f.id === "needs-javascript"));
});

test("an empty body with many scripts needs JavaScript", () => {
  const html = `<html lang="en"><head><title>App</title></head><body><p>Hi</p><script src="a.js"></script><script src="b.js"></script><script src="c.js"></script></body></html>`;
  const report = analyzeHtml(html);
  assert.equal(report.metrics.javaScriptRequired, true);
});

test("large HTML is flagged", () => {
  const report = analyzeHtml(`<html lang="de"><body>${"x".repeat(10)}</body></html>`, { bytes: 500 * 1024 });
  assert.ok(report.findings.some((f) => f.id === "html-large"));
  const huge = analyzeHtml("<html lang='de'><body></body></html>", { bytes: 2 * 1024 * 1024 });
  assert.equal(huge.findings.find((f) => f.id === "html-very-large").severity, "high");
});

test("score stays inside 0..100 and is a number", () => {
  for (const page of [GOOD_PAGE, "", "<html>", "<p>"]) {
    const { score } = analyzeHtml(page);
    assert.equal(typeof score, "number");
    assert.ok(score >= 0 && score <= 100, `score ${score}`);
  }
});

test("phone number in visible text with no tel link is flagged as medium", () => {
  const page = `<html lang="de"><head><title>Bäckerei Sommer in Leipzig</title>
    <meta name="description" content="Frische Brötchen, Kuchen und Brot aus der eigenen Backstube in Leipzig für jeden Tag.">
    <meta name="viewport" content="width=device-width, initial-scale=1"></head>
    <body><h1>Bäckerei Sommer</h1><p>${"Wir backen jeden Morgen frisches Brot und Brötchen in Leipzig. ".repeat(16)}</p>
    <p>Rufen Sie uns an: 0341 555 1234.</p><a href="/kontakt">Kontakt</a></body></html>`;
  const report = analyzeHtml(page);
  const finding = report.findings.find((item) => item.id === "phone-not-linked");
  assert.ok(finding, report.findings.map((item) => item.id).join(","));
  assert.equal(finding.severity, "medium");
  assert.equal(finding.fix, "Make the number a tel: link so a phone can dial it with one tap.");
});

test("phone number with a tel link passes the phone check", () => {
  const page = `<html lang="de"><head><title>Bäckerei Sommer in Leipzig</title>
    <meta name="description" content="Frische Brötchen, Kuchen und Brot aus der eigenen Backstube in Leipzig für jeden Tag.">
    <meta name="viewport" content="width=device-width, initial-scale=1"></head>
    <body><h1>Bäckerei Sommer</h1><p>${"Wir backen jeden Morgen frisches Brot und Brötchen in Leipzig. ".repeat(16)}</p>
    <p>Rufen Sie uns an: <a href="tel:+493415551234">0341 555 1234</a>.</p><a href="/kontakt">Kontakt</a></body></html>`;
  const report = analyzeHtml(page);
  assert.ok(!report.findings.some((item) => item.id === "phone-not-linked"));
});

test("page with no phone number never gets the phone check", () => {
  const page = `<html lang="de"><head><title>Bäckerei Sommer in Leipzig</title>
    <meta name="description" content="Frische Brötchen, Kuchen und Brot aus der eigenen Backstube in Leipzig für jeden Tag.">
    <meta name="viewport" content="width=device-width, initial-scale=1"></head>
    <body><h1>Bäckerei Sommer</h1><p>${"Wir backen jeden Morgen frisches Brot und Brötchen in Leipzig. ".repeat(16)}</p>
    <p>Lindenstraße 14, 04105 Leipzig. Seit 1987, Mo–Fr 9:00–18:00, Brot 4,50 €.</p><a href="/kontakt">Kontakt</a></body></html>`;
  const report = analyzeHtml(page);
  assert.ok(!report.findings.some((item) => item.id === "phone-not-linked"));
});

test("helpers handle entities, attributes and word counts", () => {
  assert.equal(decodeEntities("Tom &amp; Jerry &#8212; 5 &euro;"), "Tom & Jerry — 5 €");
  assert.equal(parseAttributes('<meta name="viewport" content="width=device-width, initial-scale=1">').content, "width=device-width, initial-scale=1");
  assert.equal(parseAttributes("<input required>").required, "");
  assert.equal(countWords("  Hallo   Welt, das ist gut. "), 5);
});
