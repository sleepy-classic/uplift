// Uplift — piece 62: a short, honest accessibility row in the upgrade result.
// Counts come from the markup only. A broken check never stops the upgrade.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { accessibilityReport, checkAccessibility } from "../shared/accessibility-check.js";
import { buildUpgradeReport } from "../shared/upgrade.js";
import { accessibilityLine } from "../docs/assets/js/upgrade-summary.js";
import { hasKeyIn, loadAllLanguages, tFor } from "../docs/assets/js/i18n.js";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => readFile(path.join(root, file), "utf8");
const LANGS = ["en", "de", "es", "fr", "tr"];
const KEYS = [
  "quality.accessibility",
  "quality.a11yNone",
  "quality.a11yImages",
  "quality.a11yLabels",
  "quality.a11yControls",
  "quality.a11yContrast",
  "quality.a11yTap",
];
const FORBIDDEN = /compliant|certified|guaranteed|WCAG passed/i;
const T = (lang) => (key) => tFor(key, lang);

await loadAllLanguages();

const FIXTURE = `<!doctype html><html lang="en"><head>
<title>A longer bakery page title for Leeds</title>
<style>.tiny{width:20px;height:20px;display:inline-block}.low{color:#999;background:#fff}.ok{color:#111;background:#fff}</style>
</head><body><main>
<h1>Test Bakery</h1>
<p class="ok">Readable text on a known background.</p>
<p class="low">Low contrast text on white.</p>
<img src="a.jpg"><img src="b.jpg"><img src="c.jpg" alt="">
<form>
<input name="email">
<select name="choice"><option>One</option></select>
<label for="name">Name</label><input id="name" name="name">
<input name="phone" aria-label="Phone">
<button></button><button aria-label="Menu"></button>
<a href="#"></a><a href="#">Read more</a>
<a class="tiny" href="#">x</a><button class="tiny">Go</button>
<button style="min-height:44px;width:24px">Go</button>
</form>
</main></body></html>`;

test("the cheap check counts missing alt, unlabelled fields, empty controls, low contrast and small tap targets", () => {
  assert.deepEqual(checkAccessibility(FIXTURE), {
    imagesWithoutAlt: 2,
    fieldsWithoutLabel: 2,
    controlsWithoutText: 2,
    lowContrast: 1,
    smallTapTargets: 2,
  });
  // Counts are plain numbers, never markup or text from the page.
  const counts = checkAccessibility(FIXTURE);
  for (const value of Object.values(counts)) assert.equal(typeof value, "number");
  const empty = checkAccessibility("");
  assert.deepEqual(empty, { imagesWithoutAlt: 0, fieldsWithoutLabel: 0, controlsWithoutText: 0, lowContrast: 0, smallTapTargets: 0 });
});

test("the report records before and after counts and only the fixed difference", () => {
  const after = `<!doctype html><html lang="en"><head><title>Test</title></head><body>
    <main><h1>Test Bakery</h1><img src="a.jpg" alt="Bread"><img src="b.jpg" alt="Rolls">
    <form><label for="mail">Email</label><input id="mail" name="email">
    <label for="choice">Choice</label><select id="choice" name="choice"><option>One</option></select>
    <button>Send</button><a href="#">Read more</a><a href="#">Home</a><button>Go</button></form></main></body></html>`;
  const report = accessibilityReport(FIXTURE, after);
  assert.equal(report.checked, true);
  assert.deepEqual(report.before, { imagesWithoutAlt: 2, fieldsWithoutLabel: 2, controlsWithoutText: 2, lowContrast: 1, smallTapTargets: 2 });
  assert.deepEqual(report.after, { imagesWithoutAlt: 0, fieldsWithoutLabel: 0, controlsWithoutText: 0, lowContrast: 0, smallTapTargets: 0 });
  assert.deepEqual(report.fixed, { imagesWithoutAlt: 2, fieldsWithoutLabel: 2, controlsWithoutText: 2, lowContrast: 1, smallTapTargets: 2 });
  const same = accessibilityReport(after, after);
  assert.deepEqual(same.fixed, { imagesWithoutAlt: 0, fieldsWithoutLabel: 0, controlsWithoutText: 0, lowContrast: 0, smallTapTargets: 0 });
});

test("the upgrade report carries accessibility counts for the before and after page", () => {
  const report = buildUpgradeReport({ html: FIXTURE, url: "https://baeckerei.example/" });
  assert.equal(report.accessibility.checked, true);
  assert.ok(report.accessibility.fixed.imagesWithoutAlt >= 1);
  assert.equal(report.accessibility.after.imagesWithoutAlt, checkAccessibility(report.html).imagesWithoutAlt);
  assert.equal(typeof report.html, "string");
  assert.ok(report.scoreAfter >= 55);
});

test("a throwing accessibility check leaves the row empty and the upgrade succeeds", () => {
  const report = buildUpgradeReport({
    html: FIXTURE,
    url: "https://baeckerei.example/",
    accessibilityCheck: () => { throw new Error("check exploded"); },
  });
  assert.equal(report.accessibility, null);
  assert.match(report.html, /^<!doctype html>/i);
  assert.ok(report.scoreAfter >= 55);
  assert.ok(Array.isArray(report.changes));
  assert.equal(accessibilityReport(FIXTURE, FIXTURE, () => { throw new Error("check exploded"); }), null);
  assert.equal(accessibilityLine(null, T("en")), "");
  assert.equal(accessibilityLine({}, T("en")), "");
  assert.equal(accessibilityLine({ checked: true }, T("en")), "");
});

test("all five language keys exist with real translations and no compliance claims", () => {
  for (const key of KEYS) {
    assert.ok(hasKeyIn(key, "en"), `en:${key} exists`);
    for (const lang of LANGS) {
      assert.ok(hasKeyIn(key, lang), `${lang}:${key} exists`);
      const text = tFor(key, lang);
      assert.ok(text.length > 3, `${lang}:${key} is not empty`);
      if (lang !== "en") assert.notEqual(text, tFor(key, "en"), `${lang}:${key} is translated`);
      assert.doesNotMatch(text, FORBIDDEN, `${lang}:${key} makes no compliance claim`);
      assert.doesNotMatch(text, /\bWCAG\b/i, `${lang}:${key} mentions no standard`);
    }
  }
  const samples = { imagesWithoutAlt: 4, fieldsWithoutLabel: 2, controlsWithoutText: 1, lowContrast: 1, smallTapTargets: 2 };
  for (const lang of LANGS) {
    const line = accessibilityLine({ checked: true, fixed: samples }, T(lang));
    assert.ok(line.length > 10, `${lang} line is present`);
    assert.match(line, /4/, `${lang} shows the backed image count`);
    assert.match(line, /2/, `${lang} shows the backed label count`);
    assert.doesNotMatch(line, FORBIDDEN);
    assert.doesNotMatch(line, /\bWCAG\b/i);
    assert.equal(accessibilityLine({ checked: true, fixed: {} }, T(lang)), tFor("quality.a11yNone", lang));
  }
  assert.equal(accessibilityLine({ checked: true, fixed: samples }, T("en")), "4 images given alt text, 2 labels added, 1 button or link given text, 1 contrast fix, 2 tap targets enlarged");
  assert.equal(accessibilityLine({ checked: true, fixed: { imagesWithoutAlt: 1 } }, T("en")), "1 image given alt text");
  assert.equal(accessibilityLine({ checked: true, fixed: {} }, T("en")), "No changes needed");
});

test("the result page keeps a static hidden accessibility row under the score rows", async () => {
  const html = await read("docs/result.html");
  const quality = html.match(/<ul class="quality__list">[\s\S]*?<\/ul>/)?.[0] || "";
  const row = quality.match(/<li data-quality-item="a11y"[^>]*>[\s\S]*?<\/li>/)?.[0] || "";
  assert.ok(row, "the accessibility row exists");
  assert.match(row, /^\<li data-quality-item="a11y" hidden/);
  assert.match(row, /data-i18n="quality\.accessibility"/);
  assert.match(row, /data-quality-a11y/);
  assert.ok(quality.indexOf('data-quality-item="speed"') < quality.indexOf('data-quality-item="a11y"'), "row sits under the score rows");
  const js = await read("docs/assets/js/result.js");
  assert.match(js, /accessibilityLine\(data\?\.accessibility, t\)/);
  assert.match(js, /node\.textContent = line/);
  assert.match(js, /item\.hidden = !line/);
});

test("generated client row code adds no forbidden claim words", async () => {
  for (const file of ["docs/result.html", "docs/assets/js/result.js", "docs/assets/js/upgrade-summary.js"]) {
    const source = await read(file);
    assert.doesNotMatch(source, FORBIDDEN, `${file} has no compliance claim`);
  }
});
