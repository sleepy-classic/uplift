// Uplift 1.41.2 — the customer's own look and the motion guards.
// The palette, fonts and logo come from the real page. Motion has hard limits.
import test from "node:test";
import assert from "node:assert/strict";
import {
  applyIdentity,
  contrastRatio,
  ensureContrast,
  extractIdentity,
  identityReport,
} from "../shared/identity.js";
import { addLife, lifeCss, lifeScript, MOTION_FPS } from "../shared/life.js";

const PAGE = `<!doctype html>
<html lang="de">
<head>
<meta name="theme-color" content="#0d3b2e">
<style>
:root{--paper:#fff6e9;--ink:#1b2a22;--linde:#0d3b2e;--glut:#e2571e}
body{background:var(--paper);color:var(--ink);font-family:Georgia, "Times New Roman", serif}
h1,h2{font-family:"Fraunces", Georgia, serif}
a{color:var(--glut)}
.btn{background:var(--glut);color:#fff;padding:12px 20px}
</style>
</head>
<body>
<header><img src="/bilder/linde-logo.svg" alt="Backhaus Linde Logo" width="164" height="44"><nav><a href="/sortiment">Sortiment</a></nav></header>
<main><h1>Backhaus Linde</h1><p>Brot aus dem Holzofen, jeden Morgen in Linden.</p></main>
</body>
</html>`;

const BASE = "https://backhaus-linde.example/";

test("the palette comes from the real CSS, variables resolved", () => {
  const identity = extractIdentity(PAGE, {}, BASE);
  assert.equal(identity.bg, "#fff6e9");
  assert.equal(identity.ink, "#1b2a22");
  assert.equal(identity.accent, "#e2571e");
  assert.ok(identity.contrast.linkBg >= 5, "links keep a margin on cards");
  assert.ok(identity.palette.some((entry) => entry.hex === "#e2571e"), "the real brand hex stays in the report");
  assert.ok(identity.palette.some((entry) => entry.hex === "#0d3b2e"), "theme/linde colour is in the list");
  assert.ok(identity.palette.some((entry) => entry.role === "background"));
  assert.equal(identity.contrast.aa, true);
});

test("fonts are read by name and always carry a safe fallback", () => {
  const identity = extractIdentity(PAGE, {}, BASE);
  assert.equal(identity.fonts.body.names[0], "Georgia");
  assert.equal(identity.fonts.heading.names[0], "Fraunces");
  assert.match(identity.fonts.body.stack, /Georgia/);
  assert.match(identity.fonts.body.stack, /serif/);
  assert.match(identity.fonts.heading.stack, /Fraunces/);
  assert.ok(!/https?:|@import/.test(identity.fonts.body.stack + identity.fonts.heading.stack));
});

test("the logo is the customer's own file, at its own size", () => {
  const identity = extractIdentity(PAGE, {}, BASE);
  assert.equal(identity.logo.src, "https://backhaus-linde.example/bilder/linde-logo.svg");
  assert.equal(identity.logo.width, 164);
  assert.equal(identity.logo.height, 44);
  const report = identityReport(identity);
  assert.equal(report.logo.src, identity.logo.src);
  assert.equal(report.fonts.heading, "Fraunces");
  assert.ok(Array.isArray(report.palette));
});

test("contrast is WCAG AA and a low-contrast pair is corrected, not shipped", () => {
  const identity = extractIdentity(PAGE, {}, BASE);
  assert.ok(identity.contrast.inkBg >= 4.5);
  const weak = ensureContrast("#8a8a8a", "#9a9a9a");
  assert.equal(weak.adjusted, true);
  assert.ok(weak.ratio >= 4.5, `ratio ${weak.ratio}`);
  const strong = ensureContrast("#101010", "#ffffff");
  assert.equal(strong.adjusted, false);
  assert.ok(contrastRatio("#000000", "#ffffff") >= 20);
});

test("the customer's colours and fonts are written above the model CSS", () => {
  const identity = extractIdentity(PAGE, {}, BASE);
  const page = applyIdentity(`<html><head><style>body{font-family:Inter,sans-serif;background:#000;color:#fff}</style></head><body><h1>Backhaus Linde</h1><a class="btn" href="tel:+49">Anrufen</a></body></html>`, identity);
  assert.match(page, /data-uplift-brand/);
  assert.match(page, /--u-bg:#fff6e9/);
  assert.match(page, /--u-accent:#e2571e/);
  assert.match(page, /body\{background-color:var\(--u-bg\)!important;color:var\(--u-ink\)!important/);
  assert.match(page, /font-family:Georgia, "Times New Roman"/);
  assert.match(page, /font-family:"Fraunces"/);
  assert.ok(!/fonts\.googleapis|@import/.test(page));
  const twice = applyIdentity(page, identity);
  assert.equal((twice.match(/data-uplift-brand/g) || []).length, 1);
});

test("the life layer is capped: one canvas, 30 fps, pauses when hidden", () => {
  const identity = extractIdentity(PAGE, {}, BASE);
  const page = addLife(`<html><head></head><body><main><section class="card"><h1>Backhaus Linde</h1></section></main></body></html>`, identity);
  assert.equal((page.match(/<canvas\b[^>]*data-uplift-canvas/g) || []).length, 1);
  assert.equal((page.match(/<style\b[^>]*data-uplift-life/g) || []).length, 1);
  assert.equal((page.match(/<script\b[^>]*data-uplift-life/g) || []).length, 1);
  const script = lifeScript(identity);
  assert.equal(MOTION_FPS, 30);
  assert.match(script, /1000\/30/);
  assert.match(script, /visibilitychange/);
  assert.match(script, /prefers-reduced-motion/);
  assert.match(script, /if\(m&&m\.matches\)return/);
  const css = lifeCss(identity);
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.ok(!/animation/.test(css.split("@media (prefers-reduced-motion: no-preference)")[0]), "no motion outside the guard");
  const twice = addLife(page, identity);
  assert.equal((twice.match(/<canvas\b[^>]*data-uplift-canvas/g) || []).length, 1);
  assert.equal((twice.match(/<script\b[^>]*data-uplift-life/g) || []).length, 1);
  assert.equal((twice.match(/<style\b[^>]*data-uplift-life/g) || []).length, 1);
});

test("content stays visible when the script does not run", () => {
  const identity = extractIdentity(PAGE, {}, BASE);
  const page = addLife(`<html><head></head><body><main><section><h1>Backhaus Linde</h1><p>Brot.</p></section></main></body></html>`, identity);
  assert.ok(!/data-u-reveal=/.test(page), "reveal is added by the script only, never in the HTML");
  assert.match(lifeCss(identity), /html\.u-motion \[data-u-reveal\]/);
});
