// Uplift — reading a page's CSS from a file, and keeping phone values apart
// from desktop values.
import test from "node:test";
import assert from "node:assert/strict";
import { DOMParser } from "linkedom";
import { appliesToPhone, cssNotes, externalCss, parseCss, rulesForPhone } from "../docs/assets/js/css-read.js";
import { findStylesheets, fetchStylesheets, MAX_SHEET_BYTES } from "../shared/cssfetch.js";

globalThis.DOMParser = DOMParser;
const { checkPhone } = await import("../docs/assets/js/phone.js");
const { checkAccessibility } = await import("../docs/assets/js/a11y.js");

const sheet = (url, text) => ({ url, bytes: text.length, text });
const styles = (...sheets) => ({ sheets, skipped: [], totalBytes: sheets.reduce((n, s) => n + s.bytes, 0) });

/* ---------- reading CSS ---------- */

test("minified CSS is read as text, with each rule in order", () => {
  const rules = parseCss(".a{font-size:13px;color:#777}.b{padding:7px}");
  assert.equal(rules.length, 2);
  assert.equal(rules[0].decls["font-size"], "13px");
  assert.equal(rules[1].decls.padding, "7px");
  assert.equal(rules[0].media, "");
});

test("a rule keeps the media query it sits in", () => {
  const rules = parseCss("@media (max-width:600px){.a{font-size:14px}}@media (min-width:900px){.a{font-size:22px}}");
  assert.equal(rules.length, 2);
  assert.equal(rules[0].media, "(max-width:600px)");
  assert.equal(rules[1].media, "(min-width:900px)");
});

test("a desktop media query does not apply to a phone", () => {
  assert.equal(appliesToPhone(""), true);
  assert.equal(appliesToPhone("(max-width: 600px)"), true);
  assert.equal(appliesToPhone("screen and (max-width: 480px)"), true);
  assert.equal(appliesToPhone("(min-width: 768px)"), false);
  assert.equal(appliesToPhone("(min-width: 40em)"), false);
  assert.equal(appliesToPhone("print"), false);
});

test("phone rules drop a desktop-only block", () => {
  const rules = rulesForPhone(parseCss("@media (min-width:900px){.f{font-size:13px}}.f{font-size:15px}"));
  assert.equal(rules.length, 1);
  assert.equal(rules[0].decls["font-size"], "15px");
});

/* ---------- the stylesheets the function sends ---------- */

test("findStylesheets reads every stylesheet link and resolves it", () => {
  const html = `<link href="/a.css" rel="stylesheet"><link rel="preload" href="/b.css"><link rel="stylesheet" href="https://cdn.example/c.css">`;
  assert.deepEqual(findStylesheets(html, "https://shop.example/"), [
    "https://shop.example/a.css",
    "https://cdn.example/c.css",
  ]);
});

test("same-origin stylesheets are fetched, cross-origin ones are skipped", async () => {
  const html = `<link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="https://cdn.example/lib.css">`;
  const asked = [];
  const fake = async (url) => {
    asked.push(url);
    return new Response(".f{font-size:13px}", { status: 200, headers: { "content-type": "text/css" } });
  };
  const out = await fetchStylesheets(html, "https://shop.example/", undefined, fake);
  assert.deepEqual(asked, ["https://shop.example/site.css"]);
  assert.equal(out.sheets.length, 1);
  assert.match(out.sheets[0].text, /13px/);
  assert.deepEqual(out.skipped, [{ url: "https://cdn.example/lib.css", reason: "cross-origin" }]);
});

test("a stylesheet over 200 KB is named too big, not read", async () => {
  const html = `<link rel="stylesheet" href="/big.css">`;
  const fake = async () => new Response("x".repeat(MAX_SHEET_BYTES + 10), { status: 200, headers: { "content-type": "text/css" } });
  const out = await fetchStylesheets(html, "https://shop.example/", undefined, fake);
  assert.equal(out.sheets.length, 0);
  assert.deepEqual(out.skipped, [{ url: "https://shop.example/big.css", reason: "too-large" }]);
});

test("a page with more than five stylesheets reads five and names the rest", async () => {
  const links = Array.from({ length: 7 }, (_, i) => `<link rel="stylesheet" href="/s${i}.css">`).join("");
  const fake = async () => new Response(".a{color:#000}", { status: 200, headers: { "content-type": "text/css" } });
  const out = await fetchStylesheets(links, "https://shop.example/", undefined, fake);
  assert.equal(out.sheets.length, 5);
  assert.deepEqual(out.skipped.map((s) => s.reason), ["over-count", "over-count"]);
});

test("the CSS note names what could not be read and why", () => {
  const note = cssNotes({
    sheets: [],
    skipped: [
      { url: "https://cdn.example/a.css", reason: "cross-origin" },
      { url: "https://shop.example/big.css", reason: "too-large" },
    ],
  });
  assert.match(note, /cdn\.example\/a\.css is on another domain/);
  assert.match(note, /big\.css is over 200 KB/);
});

/* ---------- the checks use the file ---------- */

const PAGE = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="/site.css"></head><body>
<p class="copy">Monday to Friday, nine to six.</p>
<form><label for="email">Email</label><input class="field" id="email" type="email"></form>
<a class="go" href="/">Home</a></body></html>`;

test("a field size set in an external stylesheet is judged", () => {
  const before = checkPhone({ html: PAGE, url: "https://shop.example/", lang: "en" });
  assert.equal(before.results.find((r) => r.id === "inputs").passed, true);
  assert.equal(before.unjudged.inputs, true, "without the file the field size is not judged");

  const after = checkPhone({
    html: PAGE,
    url: "https://shop.example/",
    lang: "en",
    styles: styles(sheet("/site.css", ".field{font-size:14px}.go{height:20px}")),
  });
  const inputs = after.results.find((r) => r.id === "inputs");
  assert.equal(inputs.passed, false);
  assert.match(inputs.items[0].detail, /14 px/);
  assert.equal(after.results.find((r) => r.id === "tap").passed, false);
});

test("a contrast pair in an external stylesheet is judged", () => {
  const html = `<!doctype html><html lang="en"><body><p class="copy">Monday to Friday</p></body></html>`;
  const before = checkAccessibility({ html, lang: "en" }).find((r) => r.id === "contrast");
  assert.equal(before.passed, true);
  const after = checkAccessibility({
    html,
    lang: "en",
    styles: styles(sheet("/site.css", ".copy{color:#cccccc;background-color:#ffffff}")),
  }).find((r) => r.id === "contrast");
  assert.equal(after.passed, false);
});

test("a desktop-only field size is not a phone value", () => {
  const out = checkPhone({
    html: PAGE,
    url: "https://shop.example/",
    lang: "en",
    styles: styles(sheet("/site.css", "@media (min-width:900px){.field{font-size:13px}}")),
  });
  assert.equal(out.results.find((r) => r.id === "inputs").passed, true);
  assert.equal(out.unjudged.inputs, true);
});

test("the block note says when a stylesheet was on another domain", () => {
  const out = checkPhone({
    html: PAGE,
    url: "https://shop.example/",
    lang: "en",
    styles: { sheets: [], skipped: [{ url: "https://cdn.example/lib.css", reason: "cross-origin" }], totalBytes: 0 },
  });
  assert.match(out.cssNote, /another domain/);
  assert.match(out.cssNote, /was not read/);
});

test("more than three skipped stylesheets are summed up, not listed", () => {
  const skipped = Array.from({ length: 8 }, (_, i) => ({ url: `https://cdn.example/s${i}.css`, reason: "cross-origin" }));
  const note = cssNotes({ sheets: [], skipped, totalBytes: 0 });
  assert.match(note, /And 5 more stylesheets were not read/);
  assert.equal((note.match(/is on another domain/g) || []).length, 3);
});
