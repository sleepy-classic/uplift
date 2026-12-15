// Uplift — the template look check. One clean page that passes all nine, and
// one page that fails each rule, so no rule can pass by doing nothing.
import test from "node:test";
import assert from "node:assert/strict";
import { DOMParser } from "linkedom";

globalThis.DOMParser = DOMParser;

const { checkTemplate } = await import("../docs/assets/js/template.js");

const CLEAN = `<!doctype html><html lang="en"><head><title>Clean</title>
<style>
  body { color: #111111; background: #ffffff; font-size: 16px; line-height: 1.5; }
  h1 { font-size: 32px; margin: 0 0 24px; }
  h2 { font-size: 24px; margin: 32px 0 16px; }
  p { font-size: 16px; line-height: 1.5; margin: 0 0 16px; }
  .small { font-size: 14px; }
  .badge { padding: 4px 8px; }
  .card { padding: 24px; border-radius: 8px; background: #ffffff; }
  .section { padding: 48px 0; }
  a { transition: color 160ms ease; }
  @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { a { transition: none; } }
</style></head>
<body>
  <h1>Opening hours</h1>
  <p>Monday to Friday, nine to six.</p>
  <div class="card"><h2>Today</h2><p class="small">Open now.</p></div>
</body></html>`;

const byId = (results, id) => results.find((entry) => entry.id === id);
const withHead = (extra) => CLEAN.replace("</style>", `${extra}\n</style>`);
const withBody = (extra) => CLEAN.replace("</body>", `${extra}\n</body>`);

test("the clean page passes all nine checks", () => {
  const results = checkTemplate({ html: CLEAN });
  assert.equal(results.length, 9);
  for (const entry of results) assert.equal(entry.passed, true, `${entry.id} should pass`);
});

test("spacing off the 4 px scale fails with the values", () => {
  const results = checkTemplate({ html: withHead(".a { margin: 7px; } .b { padding: 13px; } .c { gap: 18px; }") });
  const spacing = byId(results, "spacing");
  assert.equal(spacing.passed, false);
  assert.match(spacing.items[0].detail, /px$/);
  assert.ok(spacing.items.length >= 3);
});

test("one padding value everywhere fails, a varied page passes", () => {
  const many = Array.from({ length: 8 }, (_, i) => `.card-${i} { padding: 24px; }`).join(" ");
  const fails = checkTemplate({ html: withHead(many) });
  assert.equal(byId(fails, "onePadding").passed, false);
  assert.match(byId(fails, "onePadding").items[0].detail, /24px/);

  const varied = Array.from({ length: 8 }, (_, i) => `.card-${i} { padding: ${[8, 16, 24, 32][i % 4]}px; }`).join(" ");
  const passes = checkTemplate({ html: withHead(varied) });
  assert.equal(byId(passes, "onePadding").passed, true);
});

test("font sizes off the page scale fail, a stepped set passes", () => {
  const results = checkTemplate({ html: withHead(".x { font-size: 13px; } .y { font-size: 17px; } .z { font-size: 19px; }") });
  assert.equal(byId(results, "fontScale").passed, false);
  const stepped = checkTemplate({ html: withHead(".x { font-size: 12px; } .y { font-size: 18px; } .z { font-size: 22px; }") });
  assert.equal(byId(stepped, "fontScale").passed, true);
});

test("body text under 12 px and a tight line-height fail", () => {
  const small = checkTemplate({ html: withHead(".tiny { font-size: 10px; }") });
  assert.equal(byId(small, "smallText").passed, false);
  const tight = checkTemplate({ html: withHead("p { line-height: 1.1; }") });
  assert.equal(byId(tight, "smallText").passed, false);
  assert.match(byId(tight, "smallText").items[0].detail, /line-height: 1.1/);
});

test("gradient text fails", () => {
  const results = checkTemplate({ html: withHead(".hero h1 { background-clip: text; background-image: linear-gradient(#111, #333); }") });
  assert.equal(byId(results, "gradientText").passed, false);
  assert.match(byId(results, "gradientText").items[0].detail, /background-clip: text/);
});

test("a violet to pink gradient fails, a brand gradient passes", () => {
  const loud = checkTemplate({ html: withHead(".hero { background: linear-gradient(135deg, #7c3aed, #ec4899); }") });
  assert.equal(byId(loud, "violetPink").passed, false);
  const calm = checkTemplate({ html: withHead(".hero { background: linear-gradient(135deg, #f4c95d, #2a2118); }") });
  assert.equal(byId(calm, "violetPink").passed, true);
});

test("a hero followed by a three-up icon grid fails", () => {
  const grid = `<div class="features-grid"><div><svg></svg><p>Fast</p></div><div><svg></svg><p>Simple</p></div><div><svg></svg><p>Clear</p></div></div>`;
  const results = checkTemplate({ html: withBody(grid) });
  assert.equal(byId(results, "heroGrid").passed, false);
  assert.match(byId(results, "heroGrid").items[0].selector, /features-grid/);
});

test("a card inside a card fails, a single card passes", () => {
  const nested = `<div class="card"><div class="card inner"><p>Text</p></div></div>`;
  const results = checkTemplate({ html: withBody(nested) });
  assert.equal(byId(results, "cardInCard").passed, false);
  assert.match(byId(results, "cardInCard").items[0].detail, /inside \.card/);
});

test("transition: all fails, a named transition passes", () => {
  const loud = checkTemplate({ html: withHead("button { transition: all 300ms; }") });
  assert.equal(byId(loud, "motion").passed, false);
  assert.match(byId(loud, "motion").items[0].detail, /transition: all/);
  assert.equal(byId(checkTemplate({ html: CLEAN }), "motion").passed, true);
});

test("an animation with no reduced-motion branch fails", () => {
  const html = CLEAN.replace("@media (prefers-reduced-motion: reduce) { a { transition: none; } }", "")
    .replace("a { transition: color 160ms ease; }", "a { transition: color 160ms ease; animation: fade 2s infinite; }");
  const results = checkTemplate({ html });
  assert.equal(byId(results, "motion").passed, false);
  assert.match(byId(results, "motion").items[0].detail, /prefers-reduced-motion/);
});

test("inline styles count too", () => {
  const results = checkTemplate({
    html: withBody('<div style="padding: 13px">A</div><div style="margin: 7px">B</div><div style="gap: 18px">C</div>'),
  });
  assert.equal(byId(results, "spacing").passed, false);
});

test("each check carries one plain fix sentence, and none sneers", async () => {
  const results = checkTemplate({ html: CLEAN });
  for (const entry of results) {
    assert.ok(entry.fix.length > 20, `${entry.id} needs a fix sentence`);
    assert.equal(entry.fix.trim().endsWith("."), true);
  }
  const { readFile } = await import("node:fs/promises");
  const source = await readFile("docs/assets/js/template.js", "utf8");
  for (const banned of ["lazy", "sloppy", "amateur", "cheap", "AI-made", "obviously"]) {
    assert.equal(source.toLowerCase().includes(banned), false, `must not say ${banned}`);
  }
});

test("an empty page fails nothing", () => {
  const results = checkTemplate({ html: "" });
  for (const entry of results) assert.equal(entry.passed, true, `${entry.id} on an empty page`);
});

test("a part of a card is not a card inside a card", () => {
  const html = withBody('<div class="plan-card"><div class="plan-card__head"><h2>Pro</h2></div></div>');
  assert.equal(byId(checkTemplate({ html }), "cardInCard").passed, true);
});

test("a colour swatch is not a template tell", () => {
  const html = withHead(".style-chip__swatch { background: linear-gradient(#7c3aed, #ec4899); }");
  assert.equal(byId(checkTemplate({ html }), "violetPink").passed, true);
});

test("an icon nudge under 6 px is not a spacing step", () => {
  const html = withHead(".note svg { margin-top: 3px; } .dot::before { margin-top: 5px; } .tag { padding: 2px 9px; }");
  assert.equal(byId(checkTemplate({ html }), "spacing").passed, true);
});

test("Spanish, French and Turkish carry their own words", () => {
  const langs = ["de", "es", "fr", "tr"];
  const english = checkTemplate({ html: CLEAN, lang: "en" });
  for (const lang of langs) {
    const results = checkTemplate({ html: CLEAN, lang });
    for (const entry of results) {
      const same = english.find((e) => e.id === entry.id);
      assert.notEqual(entry.title, same.title, `${lang} ${entry.id} title must be translated`);
      assert.notEqual(entry.fix, same.fix, `${lang} ${entry.id} fix must be translated`);
    }
  }
});

test("the German fail label is a full sentence, not a fragment", async () => {
  const { templateWords } = await import("../docs/assets/js/template.js");
  assert.equal(templateWords("de").fail, "So beheben Sie das:");
});
