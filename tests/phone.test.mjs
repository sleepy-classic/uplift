// Uplift — the phone check. One small page that passes, and one page that
// fails each check, so a check cannot pass by doing nothing.
import test from "node:test";
import assert from "node:assert/strict";
import { DOMParser } from "linkedom";

globalThis.DOMParser = DOMParser;

const { checkPhone, judgeImages, phoneFindingText, PHONE_NOT_RUN } = await import("../docs/assets/js/phone.js");

const CLEAN = `<!doctype html><html lang="en"><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Clean</title>
<style>
  .field { font-size: 16px; }
  .go { height: 32px; width: 120px; }
  header { position: sticky; height: 48px; }
</style></head>
<body>
  <header><a class="go" href="/">Home</a></header>
  <img src="shop.jpg" srcset="shop-400.jpg 400w" alt="The shop front">
  <form><label for="email">Email</label><input class="field" id="email" type="email"></form>
  <p>Monday to Friday, nine to six.</p>
</body></html>`;

const BROKEN = `<!doctype html><html lang="en"><head>
<title>Broken</title>
<style>
  .field { font-size: 14px; }
  .go { height: 20px; }
  header { position: fixed; height: 80px; }
</style></head>
<body>
  <header><a class="go" href="/">Home</a></header>
  <img src="hero.jpg" alt="The shop front">
  <form><label for="email">Email</label><input class="field" id="email" type="email"></form>
  <p>Monday to Friday, nine to six.</p>
</body></html>`;

const run = (html) => checkPhone({ html, url: "https://shop.example/", lang: "en" });
const result = (html, id) => run(html).results.find((entry) => entry.id === id);

test("a page that fits a phone passes all six checks", () => {
  const { results } = run(CLEAN);
  assert.equal(results.length, 6);
  for (const entry of results) assert.equal(entry.passed, true, entry.id);
});

test("a page with no viewport tag fails the viewport check", () => {
  assert.equal(result(BROKEN, "viewport").passed, false);
  assert.match(result(BROKEN, "viewport").items[0].detail, /No viewport tag/);
});

test("a field under 16 px fails the input check and names the element", () => {
  const entry = result(BROKEN, "inputs");
  assert.equal(entry.passed, false);
  assert.match(entry.items[0].selector, /input/);
  assert.match(entry.items[0].detail, /14 px/);
});

test("a link set under 24 px fails the tap check", () => {
  const entry = result(BROKEN, "tap");
  assert.equal(entry.passed, false);
  assert.match(entry.items[0].detail, /20/);
});

test("a fixed header over 56 px fails the header check", () => {
  const entry = result(BROKEN, "header");
  assert.equal(entry.passed, false);
  assert.match(entry.items[0].detail, /80 px/);
});

test("HTML over 500 KB fails the size check and says the measured size", () => {
  const big = CLEAN.replace("<p>Monday to Friday, nine to six.</p>", `<p>${"x".repeat(520 * 1024)}</p>`);
  const entry = result(big, "html");
  assert.equal(entry.passed, false);
  assert.match(entry.items[0].detail, /KB of HTML before images/);
});

test("the image check waits for a real size and never guesses", () => {
  const { images } = run(BROKEN);
  assert.equal(images.length, 1);
  const w = { measured: "measured" };
  const big = judgeImages(images, [420 * 1024], w);
  assert.equal(big.passed, false);
  assert.match(big.items[0].detail, /420 KB, measured/);
  const small = judgeImages(images, [40 * 1024], w);
  assert.equal(small.passed, true);
  const unknown = judgeImages(images, [null], w);
  assert.equal(unknown.passed, true);
  assert.equal(unknown.unknown, 1);
});

test("a link with no set size is named as not judged, not as a pass", () => {
  const { unjudged } = run(`<!doctype html><html><head><meta name="viewport" content="width=device-width"></head>
    <body><a href="/">Home</a></body></html>`);
  assert.equal(unjudged.tap, true);
  assert.ok(PHONE_NOT_RUN.includes("tap"));
});

test("the biggest phone problem reads as one plain sentence", () => {
  const entry = result(BROKEN, "inputs");
  const text = phoneFindingText(entry, "en");
  assert.match(text, /Form fields at 16 px or more/);
  assert.match(text, /14 px/);
});

test("every phone check carries a number from a study, or none at all", () => {
  const { results } = run(CLEAN);
  for (const entry of results) {
    if (entry.stat) assert.match(entry.stat, /2026/);
  }
});
