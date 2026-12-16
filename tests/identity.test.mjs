// Uplift — the rebuild carries the owner's identity, not Uplift's.
import test from "node:test";
import assert from "node:assert/strict";
import { buildUpgradeReport } from "../shared/upgrade.js";

const page = ({ css = "", body = "", head = "" } = {}) => `<!doctype html>
<html lang="en"><head><title>Test Bakery — testbakery.co.uk</title>
<meta name="description" content="A bakery in Test Town.">${head}
<style>${css}</style></head>
<body><header><img src="/logo.png" alt="Test Bakery logo" width="120" height="40"></header>
<main>${body}</main></body></html>`;

const build = (html, url = "https://testbakery.co.uk/") =>
  buildUpgradeReport({ html, url, finalUrl: url, engine: "rules", version: "1.50.0", answers: null });

test("the accent comes from the owner's own button colour, not Uplift's", () => {
  const report = build(page({
    css: ".btn{background:#1f5fa8;color:#fff}.btn:hover{background:#17497f}a{color:#1f5fa8}",
    body: "<h1>Fresh bread</h1><p>We bake every morning for the village and the surrounding farms.</p>",
  }));
  assert.equal(report.brand.accent.toLowerCase(), "#1f5fa8");
});

test("a page with no readable colour keeps our accent", () => {
  const report = build(page({ body: "<h1>Fresh bread</h1><p>We bake every morning for the village.</p>" }));
  assert.match(report.brand.accent, /^#[0-9a-f]{6}$/i);
});

test("the chrome varies per site but the structure does not", () => {
  const one = build(page({ body: "<h1>Bread</h1><p>We bake every morning for the village and the farms.</p>" }), "https://one.example/");
  const two = build(page({ body: "<h1>Bread</h1><p>We bake every morning for the village and the farms.</p>" }), "https://two.example/");
  const chrome = (html) => ({
    eyebrow: html.match(/data-eyebrow="([a-z]+)"/)[1],
    nav: html.match(/data-nav="([a-z]+)"/)[1],
    foot: html.match(/data-foot="([a-z]+)"/)[1],
  });
  const a = chrome(one.html);
  const b = chrome(two.html);
  assert.notDeepEqual(a, b, "two sites do not get the same chrome");
  for (const value of [a, b]) {
    assert.ok(["plain", "rule", "pill"].includes(value.eyebrow));
    assert.ok(["one", "two"].includes(value.nav));
    assert.ok(["two", "three"].includes(value.foot));
  }
  for (const html of [one.html, two.html]) {
    assert.match(html, /<h1 id="hero-title">/, "one big headline");
    assert.match(html, /class="hero-art/, "one hero picture");
    assert.match(html, /class="btn"/, "one main button");
  }
});

test("real hours and a real address replace the fallback lines", () => {
  const report = build(page({
    body: `<h1>Fresh bread</h1><p>We bake every morning for the village and the farms.</p>
      <div><span>Mon - Fri:</span><span>7:00am - 7:00pm</span></div>
      <p>1 High Street, Test Town TS13 4QZ</p>`,
  }));
  assert.match(report.html, /Mon - Fri: 7:00am - 7:00pm/);
  assert.match(report.html, /1 High Street, Test Town TS13 4QZ/);
  assert.equal(/The opening hours are on the original page/.test(report.html), false);
});

test("a page that says nothing about hours still gets the honest fallback", () => {
  const report = build(page({ body: "<h1>Fresh bread</h1><p>We bake every morning for the village and the farms.</p>" }));
  assert.match(report.html, /The opening hours are on the original page/);
});

test("a wide banner picture is shown whole, so a baked-in logo is not cut", () => {
  const report = build(page({
    body: `<h1>Fresh bread</h1><p>We bake every morning for the village and the farms.</p>
      <img src="/banner.png" alt="Our shop" width="1200" height="600">`,
  }));
  assert.match(report.html, /hero-art--wide/);
  assert.match(report.html, /\.hero-art--wide img\{object-fit:contain/);
});

test("no Uplift control appears on the customer's page", () => {
  const report = build(page({ body: "<h1>Fresh bread</h1><p>We bake every morning for the village and the farms.</p>" }));
  assert.equal(/data-style-switch|style-pick/.test(report.html), false);
});

test("no promise of a reply when the page has no contact form that can send", () => {
  const report = build(page({ body: "<h1>Fresh bread</h1><p>We bake every morning for the village and the farms.</p>" }));
  assert.equal(/Use the contact form on this page and we will reply/.test(report.html), false);
});

test("the contact sentence stays when the page has a real form action", () => {
  const report = build(page({
    head: "",
    body: `<h1>Fresh bread</h1><p>We bake every morning for the village and the farms.</p>
      <form action="/send" method="post"><label for="n">Name</label><input id="n" name="n" type="text"></form>`,
  }));
  assert.match(report.html, /Use the contact form on this page and we will reply/);
});

test("the phone nav wraps instead of clipping", () => {
  const report = build(page({ body: "<h1>Fresh bread</h1><p>We bake every morning for the village and the farms.</p>" }));
  assert.match(report.html, /\.nav\{[^}]*flex-wrap:wrap/);
  assert.equal(/\.nav\{[^}]*overflow-x:auto/.test(report.html), false);
});

test("the host tag fits inside the picture and is not cut", () => {
  const report = build(page({ body: "<h1>Fresh bread</h1><p>We bake every morning for the village and the farms.</p>" }));
  assert.match(report.html, /\.hero-tag\{[^}]*max-width:calc\(100% - 36px\)/);
  assert.match(report.html, /\.hero-tag\{[^}]*text-overflow:ellipsis/);
});
