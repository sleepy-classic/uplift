// Uplift — the four safe fixes the upgrade makes to the customer's own CSS.
// Each rule has a fixture where the fix applies, and one where it must be skipped.
import test from "node:test";
import assert from "node:assert/strict";

const { fixTemplateCss, fixTemplateHtml, pageBackground } = await import("../shared/template-fixes.js");

const run = (css, options = { background: "#ffffff" }) => fixTemplateCss(css, options);
const byId = (changes, id) => changes.find((change) => change.id === id);

test("gradient text becomes one solid colour that keeps the contrast", () => {
  const { css, changes } = run(".hero{background:linear-gradient(90deg,#7c3aed,#ec4899);background-clip:text;color:transparent}");
  const change = byId(changes, "gradient-text");
  assert.equal(change.status, "applied");
  assert.match(css, /color: #7c3aed/);
  assert.equal(/background-clip/.test(css), false, "the clip goes");
  assert.match(change.what, /5\.7 to 1/);
  assert.match(change.what, /^\.hero: /, "the change names the selector");
});

test("gradient text is skipped when no stop reaches 4.5 to 1", () => {
  const { css, changes } = run(".hero{background:linear-gradient(90deg,#fde68a,#fef3c7);background-clip:text}");
  const change = byId(changes, "gradient-text");
  assert.equal(change.status, "skipped");
  assert.match(change.why, /under 4\.5 to 1/);
  assert.match(css, /background-clip:\s*text/, "the rule stays as it was");
});

test("small text becomes 16 px and the line-height keeps its ratio", () => {
  const { css, changes } = run(".tiny{font-size:10px;line-height:1.2}");
  const change = byId(changes, "small-text");
  assert.equal(change.status, "applied");
  assert.match(css, /font-size: 16px/);
  assert.match(css, /line-height: 1\.92/);
  assert.match(change.what, /10px becomes 16px/);
  assert.match(change.what, /1\.2 becomes 1\.92/);
});

test("a line-height in px scales with the text", () => {
  const { css } = run(".tiny{font-size:8px;line-height:12px}");
  assert.match(css, /font-size: 16px/);
  assert.match(css, /line-height: 24px/);
});

test("text at 16 px or more is left alone", () => {
  const { css, changes } = run(".body{font-size:16px;line-height:1.5}");
  assert.equal(changes.length, 0);
  assert.match(css, /font-size:16px/);
});

test("spacing moves to the nearest step of 4, by no more than 2 px", () => {
  const { css, changes } = run(".card{padding:27px;margin:0 0 9px;gap:13px}");
  const change = byId(changes, "spacing-grid");
  assert.equal(change.status, "applied");
  assert.match(css, /padding: 28px/);
  assert.match(css, /margin: 0 0 8px/);
  assert.match(css, /gap: 12px/);
  assert.match(change.what, /27px becomes 28px/);
});

test("a page with its own rhythm keeps it", () => {
  const { css, changes } = run(".a{padding:15px}.b{margin:30px}.c{gap:50px}");
  const change = changes.find((c) => c.id === "spacing-grid");
  assert.equal(change.status, "skipped");
  assert.match(change.why, /own rhythm/);
  assert.match(css, /padding:15px/);
});

test("spacing written in em or % is skipped, not guessed", () => {
  const { css, changes } = run(".odd{padding:1.6em;margin:3%}");
  const change = byId(changes, "spacing-grid");
  assert.equal(change.status, "skipped");
  assert.match(change.why, /another unit|2 px/);
  assert.match(css, /padding:1.6em/, "the value stays");
});

test("spacing already on the grid is not touched", () => {
  const { css, changes } = run(".card{padding:24px;margin:0 0 16px;gap:8px}");
  assert.equal(changes.filter((c) => c.status === "applied").length, 0);
  assert.match(css, /padding:24px/);
});

test("transition all becomes the properties that change", () => {
  const css = ".btn{transition:all 200ms;background:#eee}.btn:hover{background:#ddd;transform:translateY(-1px)}";
  const result = run(css);
  const change = byId(result.changes, "transition-all");
  assert.equal(change.status, "applied");
  assert.match(result.css, /transition: background-color, transform 200ms/);
  assert.equal(/transition:all/.test(result.css), false);
});

test("transition all is skipped when no hover or focus rule exists", () => {
  const result = run(".btn{transition:all 200ms}");
  const change = byId(result.changes, "transition-all");
  assert.equal(change.status, "skipped");
  assert.match(change.why, /no hover or focus rule/);
  assert.match(result.css, /transition:all 200ms/);
});

test("transition all is skipped when the hover rule changes nothing that animates", () => {
  const result = run(".btn{transition:all 200ms}.btn:hover{outline:2px solid}");
  assert.equal(byId(result.changes, "transition-all").status, "skipped");
});

test("other properties in the same rule are left alone", () => {
  const css = ".card{color:#222;padding:27px;border:1px solid #ddd;font-size:13px}";
  const { css: fixed } = run(css);
  assert.match(fixed, /color: #222/);
  assert.match(fixed, /border: 1px solid #ddd/);
});

test("every applied change names its selector and says why, in plain words", () => {
  const { changes } = run(".hero{background:linear-gradient(#7c3aed,#6d28d9);background-clip:text;font-size:11px;padding:27px}");
  assert.ok(changes.length >= 3);
  for (const change of changes) {
    assert.ok(change.what.length > 12, "each line says what changed");
    assert.ok(change.why.length > 20, "each line says why");
    assert.match(change.what, /\.hero/, "each line names the selector");
    assert.equal(change.why.trim().endsWith("."), true, "a full stop ends the line");
  }
});

test("a whole page: styles and inline styles are both fixed", () => {
  const html = `<!doctype html><html><head><style>body{background:#ffffff}.tiny{font-size:10px}</style></head>
<body><p style="padding:27px;font-size:9px">Hello</p></body></html>`;
  const { html: fixed, changes } = fixTemplateHtml(html, { background: pageBackground(html) });
  assert.match(fixed, /font-size: 16px/);
  assert.match(fixed, /padding: 28px/);
  assert.ok(changes.some((change) => /inline style/.test(change.what)), "inline styles appear in the list");
});

test("a clean page comes out byte for byte", () => {
  const html = `<!doctype html><html><head><style>body{background:#fff;font-size:16px}.card{padding:24px;margin:0 0 16px}</style></head><body><p>Hello</p></body></html>`;
  const { html: fixed, changes } = fixTemplateHtml(html, { background: "#ffffff" });
  assert.equal(fixed, html);
  assert.equal(changes.length, 0);
});

test("the page background is read from the page's own body rule", () => {
  assert.equal(pageBackground("<style>body{background:#0b0b0c}</style>"), "#0b0b0c");
  assert.equal(pageBackground("<style>html,body{background-color:#101418}</style>"), "#101418");
  assert.equal(pageBackground("<style>.x{color:red}</style>"), "#ffffff");
});
