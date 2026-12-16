// Uplift — the plain proof block after an upgrade. Counts come from the real
// upgrade answer, zero counts are omitted, nothing is invented when a field is
// missing, and all five languages carry the same plain words.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildUpgradeReport, buildUpgradeSummary } from "../shared/upgrade.js";
import { upgradeWithAi } from "../shared/ai.js";
import { upgradeSummary, CHANGE_ORDER } from "../docs/assets/js/upgrade-summary.js";
import { SUMMARY_WORDS } from "../docs/assets/js/summary-words.js";

const read = (path) => readFile(path, "utf8");
const LANGS = ["en", "de", "es", "fr", "tr"];

const SOURCE = `<!doctype html>
<html lang="en">
<head>
  <title>Baker Street Bakery — fresh bread every day</title>
  <meta name="description" content="Fresh bread, rolls and cakes from our own bakery. Call us or visit the shop.">
</head>
<body>
  <header><h1>Baker Street Bakery</h1></header>
  <main>
    <p>We bake fresh bread every morning at 14 Baker Street, 04105 Leipzig.</p>
    <p>Call +49 341 555 1234 or write to hello@bakerstreet.example. Open Mo-Fr 9:00-18:00.</p>
    <p>White loaf 4,50 € and apple cake 12,00 €.</p>
    <img src="/photos/bread.jpg" alt="Fresh bread on the counter" width="800" height="600">
  </main>
</body>
</html>`;

const REAL_SHAPE = {
  summary: {
    factsKept: 41,
    factsTotal: 44,
    picturesKept: 6,
    picturesTotal: 6,
    sectionsAdded: 3,
    firstScreenChanged: true,
    brandPaletteKept: true,
    changes: ["sections", "tapToCall", "firstScreen"],
  },
  kept: {
    kept: 41,
    total: 44,
    missing: [
      { kind: "price", value: "4,50 €" },
      { kind: "price", value: "12,00 €" },
      { kind: "hours", value: "Mo-Fr 9:00-18:00" },
    ],
    imagesKept: 6,
    imagesTotal: 6,
    imagesMissing: [],
    keptText: "41 of 44 kept",
  },
  imagesKept: 6,
  imagesTotal: 6,
  sections: [{ type: "hours" }, { type: "services" }, { type: "cta" }],
  answers: { colours: "keep" },
};

test("the summary renders the plain kept and changed lines from a real answer shape", () => {
  const view = upgradeSummary(REAL_SHAPE, "en");
  assert.equal(view.keptLine, "Kept 41 facts, 6 pictures and your colours.");
  assert.equal(view.changesLine, "Added 3 sections, a tap-to-call number and a clearer first screen.");
  assert.deepEqual(view.lines, [view.keptLine, view.changesLine]);
  assert.equal(view.hidden, false);
  assert.deepEqual(view.counts, {
    factsKept: 41,
    picturesKept: 6,
    sectionsAdded: 3,
    firstScreenChanged: true,
    brandPaletteKept: true,
  });
  assert.deepEqual(view.changes, ["sections", "tapToCall", "firstScreen"]);
});

test("a real upgrade answer feeds the summary from its own fields", async () => {
  const result = await upgradeWithAi({ html: SOURCE, url: "https://bakerstreet.example/", finalUrl: "https://bakerstreet.example/" });
  assert.equal(result.summary.factsKept, result.kept.kept);
  assert.equal(result.summary.factsTotal, result.kept.total);
  assert.equal(result.summary.picturesKept, result.kept.imagesKept);
  assert.equal(result.summary.picturesTotal, result.kept.imagesTotal);
  assert.equal(result.summary.sectionsAdded, result.sections.length);
  const view = upgradeSummary(result, "en");
  assert.equal(view.counts.factsKept, result.summary.factsKept > 0 ? result.summary.factsKept : 0);
  assert.equal(view.counts.picturesKept, result.summary.picturesKept > 0 ? result.summary.picturesKept : 0);
  if (result.summary.factsKept > 0) {
    assert.ok(view.keptLine.includes(String(result.summary.factsKept)), "the real kept-fact count is printed");
  }
  assert.ok(view.lines.every((line) => !/\b0\b/.test(line)), "zero counts are omitted");
  assert.equal(result.summary.firstScreenChanged, view.counts.firstScreenChanged);
});

test("the rules report carries the same summary shape and never claims a new palette when the owner chose new colours", () => {
  const keep = buildUpgradeReport({ html: SOURCE, url: "https://bakerstreet.example/", answers: { colours: "keep" } });
  assert.equal(keep.summary.picturesKept, keep.imagesKept);
  assert.equal(keep.summary.picturesTotal, keep.imagesTotal);
  assert.equal(keep.summary.sectionsAdded, 0);
  assert.equal(keep.summary.brandPaletteKept, true);
  assert.equal(keep.summary.firstScreenChanged, true);
  assert.ok(keep.summary.changes.includes("firstScreen"));
  assert.ok(keep.summary.changes.includes("tapToCall"));
  assert.ok(keep.summary.changes.includes("prices"));

  const fresh = buildUpgradeReport({ html: SOURCE, url: "https://bakerstreet.example/", answers: { colours: "new" } });
  assert.equal(fresh.summary.brandPaletteKept, false);
  const view = upgradeSummary(fresh, "en");
  assert.doesNotMatch(view.lines.join(" "), /colours|palette/i);
});

test("zero counts are left out instead of printing 0", () => {
  const empty = upgradeSummary({
    summary: {
      factsKept: 0,
      picturesKept: 0,
      sectionsAdded: 0,
      firstScreenChanged: false,
      brandPaletteKept: false,
      changes: ["sections", "firstScreen"],
    },
  }, "en");
  assert.deepEqual(empty.lines, []);
  assert.equal(empty.hidden, true);

  const factsOnly = upgradeSummary({
    summary: { factsKept: 5, picturesKept: 0, sectionsAdded: 0, firstScreenChanged: false, brandPaletteKept: false, changes: [] },
  }, "en");
  assert.equal(factsOnly.keptLine, "Kept 5 facts.");
  assert.equal(factsOnly.changesLine, "");
  assert.doesNotMatch(factsOnly.lines.join(" "), /\b0\b|picture|colour|section/);

  const oneOfEach = upgradeSummary({
    summary: { factsKept: 1, picturesKept: 1, sectionsAdded: 1, firstScreenChanged: false, brandPaletteKept: false, changes: ["sections"] },
  }, "en");
  assert.equal(oneOfEach.keptLine, "Kept 1 fact and 1 picture.");
  assert.equal(oneOfEach.changesLine, "Added 1 section.");
});

test("the summary never prints an invented number or makes a missing field up", () => {
  const nothing = upgradeSummary({}, "en");
  assert.deepEqual(nothing.lines, []);
  assert.equal(nothing.hidden, true);

  const oldFunctions = upgradeSummary({
    kept: { kept: 5, total: 5, keptText: "5 of 5 old functions kept", imagesTotal: 2 },
    imagesKept: 0,
  }, "en");
  assert.deepEqual(oldFunctions.lines, [], "old functions are not facts kept");
  assert.doesNotMatch(oldFunctions.lines.join(" "), /5|fact|function/);

  const noFacts = upgradeSummary({ summary: { picturesKept: 2 } }, "en");
  assert.equal(noFacts.keptLine, "Kept 2 pictures.");

  const noColours = upgradeSummary({
    summary: { brandPaletteKept: false, factsKept: 1 },
    answers: { colours: "keep" },
  }, "en");
  assert.equal(noColours.keptLine, "Kept 1 fact.");

  const missingDetail = upgradeSummary({
    summary: { factsKept: 10, changes: ["sections", "tapToCall", "firstScreen"] },
  }, "en");
  assert.equal(missingDetail.changesLine, "Added a tap-to-call number.");

  const onlyFirstScreen = upgradeSummary({
    summary: { firstScreenChanged: true, changes: ["firstScreen"] },
  }, "en");
  assert.equal(onlyFirstScreen.changesLine, "Added a clearer first screen.");
  assert.equal(onlyFirstScreen.keptLine, "");
});

test("a fact the audit says was missing is never claimed as kept", () => {
  const view = upgradeSummary({
    summary: { factsKept: 5, factsTotal: 5 },
    kept: {
      kept: 5,
      total: 5,
      missing: [{ kind: "price", value: "4,50 €" }],
      imagesKept: 1,
      imagesTotal: 1,
      imagesMissing: [],
    },
  }, "en");
  assert.equal(view.counts.factsKept, 4);
  assert.match(view.keptLine, /^Kept 4 facts/);
  assert.doesNotMatch(view.keptLine, /5 facts/);
});

test("the server summary only claims changes that the built page really has", () => {
  const before = `<!doctype html><html><body><header><h1>Old Bakery</h1></header><main><p>Call +49 341 555 1234. Bread 4,50 €.</p></main></body></html>`;
  const after = `<!doctype html><html><body><main><section class="hero"><h1>Old Bakery</h1><a class="btn" href="tel:+493415551234">Call us</a></section><ul><li>Bread 4,50 €</li></ul></main></body></html>`;
  const summary = buildUpgradeSummary({
    beforeHtml: before,
    afterHtml: after,
    factsKept: 4,
    factsTotal: 4,
    picturesKept: 1,
    picturesTotal: 1,
    sectionsAdded: 2,
    brandPaletteKept: true,
  });
  assert.equal(summary.firstScreenChanged, true);
  assert.ok(summary.changes.includes("sections"));
  assert.ok(summary.changes.includes("tapToCall"));
  assert.ok(summary.changes.includes("firstScreen"));
  assert.ok(summary.changes.includes("prices"));

  const same = buildUpgradeSummary({ beforeHtml: after, afterHtml: after, sectionsAdded: 0 });
  assert.equal(same.firstScreenChanged, false);
  assert.ok(!same.changes.includes("firstScreen"));
  assert.ok(!same.changes.includes("sections"));
  assert.ok(!same.changes.includes("tapToCall"));
});

test("the block keeps to five languages and contains no crosses or religious symbols", async () => {
  const keys = Object.keys(SUMMARY_WORDS.en).sort();
  for (const lang of LANGS) {
    assert.ok(SUMMARY_WORDS[lang], `${lang} words exist`);
    assert.deepEqual(Object.keys(SUMMARY_WORDS[lang]).sort(), keys, `${lang} has the same keys`);
    const view = upgradeSummary(REAL_SHAPE, lang);
    assert.ok(view.keptLine && view.changesLine, `${lang} renders both lines`);
    if (lang !== "en") {
      assert.notEqual(view.keptLine, upgradeSummary(REAL_SHAPE, "en").keptLine, `${lang} kept line is translated`);
      assert.notEqual(view.changesLine, upgradeSummary(REAL_SHAPE, "en").changesLine, `${lang} changes line is translated`);
    }
    const text = `${view.lines.join(" ")} ${JSON.stringify(SUMMARY_WORDS[lang])}`;
    assert.doesNotMatch(text, /[\u2020\u2021\u2629\u262a\u262b\u262c\u271d\u271e\u271f\u2720]/u, `${lang} has no cross symbol`);
    assert.doesNotMatch(text, /\b(cross|kreuz|cruz|croix|haç|hac)\b/i, `${lang} has no religious cross word`);
  }
  assert.deepEqual(CHANGE_ORDER.slice(0, 3), ["sections", "tapToCall", "firstScreen"]);
});

test("the card sits under the before/after preview and stays calm on a 360 px phone", async () => {
  const html = await read("docs/result.html");
  const compareEnd = html.indexOf('<div class="compare" data-compare>');
  const summary = html.indexOf('data-upgrade-summary');
  const engine = html.indexOf('data-upgrade-engine');
  const publish = html.indexOf('data-publish-upgrade');
  assert.ok(compareEnd !== -1 && summary > compareEnd && summary < engine && engine < publish, "summary sits under the preview and before the publish action");
  assert.match(html, /data-upgrade-summary[^>]*hidden/);
  assert.equal(html.split("data-upgrade-summary-kept").length - 1, 1);
  assert.equal(html.split("data-upgrade-summary-changes").length - 1, 1);
  assert.doesNotMatch(html, /data-upgrade-summary[\s\S]{0,500}data-publish-upgrade/, "the summary never wraps the publish button");

  const js = await read("docs/assets/js/result.js");
  assert.match(js, /renderSummary\(data\);/);
  assert.match(js, /renderSummary\(upgrade\.data\);/);
  const css = await read("docs/assets/css/result.css");
  assert.match(css, /\.upgrade-summary\s*\{[^}]*min-width:\s*0/);
  assert.match(css, /\.upgrade-summary__line\s*\{[^}]*overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(css, /\.upgrade-summary[^{]*\{[^}]*width:\s*\d{3,}px/);
});
