// Uplift — the accessibility check. One small page that passes, and one page
// that fails each rule, so a rule cannot pass by doing nothing.
import test from "node:test";
import assert from "node:assert/strict";
import { DOMParser } from "linkedom";

globalThis.DOMParser = DOMParser;

const { checkAccessibility, contrastRatio } = await import("../docs/assets/js/a11y.js");

const CLEAN = `<!doctype html><html lang="en"><head><title>Clean</title>
<style>
  body { color: #111111; background-color: #ffffff; }
  .muted { color: #556070; background-color: #ffffff; }
</style></head>
<body>
  <h1>Opening hours</h1>
  <p class="muted">Monday to Friday, nine to six.</p>
  <img src="shop.jpg" alt="The shop front on a sunny morning">
  <img src="line.png" alt="">
  <form>
    <label for="email">Email</label>
    <input id="email" name="email" type="email">
    <button type="submit">Send</button>
  </form>
</body></html>`;

const byId = (results, id) => results.find((entry) => entry.id === id);

test("a clean page passes all five checks that run", () => {
  const results = checkAccessibility({ html: CLEAN });
  assert.equal(results.length, 5);
  for (const entry of results) assert.equal(entry.passed, true, `${entry.id} should pass`);
});

test("low contrast text fails, with the element and the ratio", () => {
  const html = CLEAN.replace(".muted { color: #556070", ".muted { color: #9aa2ab");
  const results = checkAccessibility({ html });
  const contrast = byId(results, "contrast");
  assert.equal(contrast.passed, false);
  assert.equal(contrast.items.length, 1);
  assert.match(contrast.items[0].element, /Opening hours|Monday/);
  assert.match(contrast.items[0].detail, /to 1$/);
});

test("an image with no alt fails", () => {
  const results = checkAccessibility({ html: CLEAN.replace(' alt="The shop front on a sunny morning"', "") });
  const alt = byId(results, "alt");
  assert.equal(alt.passed, false);
  assert.match(alt.items[0].element, /<img/);
});

test("a form field with no label fails", () => {
  const results = checkAccessibility({ html: CLEAN.replace('<label for="email">Email</label>', "") });
  const label = byId(results, "label");
  assert.equal(label.passed, false);
  assert.match(label.items[0].element, /<input/);
});

test("a field that only reads aria-label passes", () => {
  const results = checkAccessibility({
    html: CLEAN.replace('<label for="email">Email</label>', "").replace('name="email"', 'name="email" aria-label="Your email address"'),
  });
  assert.equal(byId(results, "label").passed, true);
});

test("a control that only drags fails, a button beside it passes", () => {
  const drag = `<div draggable="true" class="handle">Drag me</div>`;
  const fails = checkAccessibility({ html: CLEAN.replace("</body>", `${drag}</body>`) });
  assert.equal(byId(fails, "drag").passed, false);
  assert.match(byId(fails, "drag").items[0].element, /draggable/);

  const ok = `<div draggable="true" role="button" tabindex="0">Drag or press Enter</div>`;
  const passes = checkAccessibility({ html: CLEAN.replace("</body>", `${ok}</body>`) });
  assert.equal(byId(passes, "drag").passed, true);
});

test("the same field twice in one form fails", () => {
  const html = CLEAN.replace(
    "</form>",
    '<label for="email2">Email</label><input id="email2" name="email" type="email"></form>',
  );
  const results = checkAccessibility({ html });
  const repeat = byId(results, "repeat");
  assert.equal(repeat.passed, false);
  assert.match(repeat.items[0].detail, /email asked twice/);
});

test("every check carries one plain fix sentence", () => {
  const results = checkAccessibility({ html: CLEAN.replace(' alt="The shop front on a sunny morning"', "") });
  for (const entry of results) {
    assert.ok(entry.fix.length > 20, `${entry.id} needs a fix sentence`);
    assert.equal(entry.fix.trim().endsWith("."), true, `${entry.id} fix ends with a full stop`);
  }
});

test("the wording describes what was measured, never a conformance claim", async () => {
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    const results = checkAccessibility({ html: CLEAN, lang });
    assert.ok(results.length === 5);
    const { accessibilityWords } = await import("../docs/assets/js/a11y.js");
    const words = accessibilityWords(lang);
    assert.match(words.heading, /measured|gemessen|midió|mesuré|ölçtükleri/i, `${lang}: heading says what was measured`);
    for (const entry of results) assert.doesNotMatch(String(entry.title), /WCAG|\d\.\d\.\d/i, `${lang}:${entry.id} title has no standard reference`);
    const pack = JSON.stringify(words);
    assert.doesNotMatch(pack, /WCAG|compliant|conform|konform|uyumlu|certified|zertifiziert/i, `${lang}: no conformance wording`);
  }
  const { readFile } = await import("node:fs/promises");
  const source = await readFile("docs/assets/js/a11y.js", "utf8");
  for (const banned of ["EAA compliant", "fully accessible", "WCAG compliant", "legally", "WCAG", "AA"]) {
    assert.equal(source.includes(banned), false, `the block must not say ${banned}`);
  }
  assert.ok(source.includes("what the check measured"));
});

test("the contrast maths matches the known ratio numbers", () => {
  const black = { r: 0, g: 0, b: 0, a: 1 };
  const white = { r: 255, g: 255, b: 255, a: 1 };
  assert.equal(Number(contrastRatio(black, white).toFixed(0)), 21);
  assert.equal(Number(contrastRatio(black, black).toFixed(0)), 1);
});

test("a hidden file field needs no label of its own", () => {
  const html = CLEAN.replace('<input id="email" name="email" type="email">', '<input type="file" name="avatar" hidden>');
  const results = checkAccessibility({ html });
  assert.equal(byId(results, "label").passed, true);
});

test("a colour from a custom property is not judged", () => {
  const html = CLEAN.replace(".muted { color: #556070", ".muted { color: var(--text-2)");
  const results = checkAccessibility({ html });
  assert.equal(byId(results, "contrast").passed, true);
});

test("a container whose text sits in children is not a contrast fail", () => {
  const html = CLEAN.replace(
    '<p class="muted">Monday to Friday, nine to six.</p>',
    '<div class="muted"><span class="own">Monday to Friday.</span></div>',
  );
  const results = checkAccessibility({ html });
  assert.equal(byId(results, "contrast").passed, true);
});

test("Spanish, French and Turkish carry their own words", async () => {
  const { accessibilityWords } = await import("../docs/assets/js/a11y.js");
  const english = accessibilityWords("en");
  for (const lang of ["de", "es", "fr", "tr"]) {
    const words = accessibilityWords(lang);
    assert.notEqual(words.heading, english.heading, `${lang} heading`);
    assert.notEqual(words.fixes.contrast, english.fixes.contrast, `${lang} fix`);
    assert.notEqual(words.fail, english.fail, `${lang} fail label`);
    for (const id of ["contrast", "alt", "label", "drag", "repeat"]) {
      assert.ok(words.rules[id] && words.rules[id] !== english.rules[id], `${lang} rule ${id}`);
    }
  }
});

test("the German fail label reads as a sentence", async () => {
  const { accessibilityWords } = await import("../docs/assets/js/a11y.js");
  assert.equal(accessibilityWords("de").fail, "So beheben Sie das:");
});
