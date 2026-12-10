// Uplift — the rule-based upgrade builder. The builder must always return a
// valid page: title, meta description, viewport, one h1, alt text on images.
import test from "node:test";
import assert from "node:assert/strict";
import { analyzeHtml } from "../shared/audit.js";
import {
  buildUpgradeReport,
  buildBeforePreview,
  extractPage,
  isValidPlan,
} from "../shared/upgrade.js";

const MESSY_PAGE = `<!html>
<html lang="de">
<head><title>Bäckerei</title><script src="tracker.js"></script></head>
<body>
  <div class="nav"><a href="/sortiment">Sortiment</a><a href="/kontakt">Kontakt</a></div>
  <h1>Herzlich Willkommen</h1>
  <h1>Unsere Bäckerei</h1>
  <h4>Öffnungszeiten</h4>
  <p>Wir backen seit 1987 jeden Morgen frisches Brot und Brötchen in Leipzig.</p>
  <img src="/bilder/team.jpg">
  <p>Besuchen Sie uns in der Lindenstraße 14. Wir freuen uns auf Sie.</p>
  <form action="/kontakt" method="post">
    <label for="mail">E-Mail</label><input id="mail" type="email" name="email">
  </form>
  <input name="telefon">
  <a href="https://example.org/preise">Preise ansehen</a>
  <script>alert("x")</script>
</body>
</html>`;

function count(html, pattern) {
  return (html.match(pattern) || []).length;
}

test("the builder returns a complete, valid page", () => {
  const report = buildUpgradeReport({ html: MESSY_PAGE, url: "https://baeckerei-sommer.de/" });
  const html = report.html;

  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="de">/);
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1/);

  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "";
  assert.ok(title.length >= 15 && title.length <= 65, `title length ${title.length}: ${title}`);
  assert.ok(!/<script/i.test(html), "no scripts in the new page");
  assert.ok(!/<link\b[^>]*stylesheet/i.test(html), "no external stylesheet");
  assert.ok(!/@import|url\(\s*["']?https?:/i.test(html), "no external CSS");

  const description = html.match(/<meta name="description" content="([^"]*)"/i)?.[1] || "";
  assert.ok(description.length >= 50 && description.length <= 160, `description length ${description.length}`);
  assert.equal(count(html, /<h1\b/gi), 1, "exactly one h1");
  assert.match(html, /<h1>Herzlich Willkommen<\/h1>/);

  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  assert.ok(imgs.length > 0, "the image is kept");
  for (const tag of imgs) {
    const alt = tag.match(/\salt="([^"]*)"/i);
    assert.ok(alt && alt[1].trim().length > 0, `image needs alt text: ${tag}`);
  }

  assert.match(html, /https:\/\/example\.org\/preise/);
  assert.match(html, /https:\/\/baeckerei-sommer\.de\/sortiment/);
  assert.match(html, /<label for="f1">E-Mail<\/label>/);
  assert.match(html, /Wir backen seit 1987/);
  assert.ok(!/alert\(/.test(html), "script content is dropped");
});

test("the score is real: it uses the same rules on both pages", () => {
  const report = buildUpgradeReport({ html: MESSY_PAGE, url: "https://baeckerei-sommer.de/" });
  assert.equal(report.scoreBefore, analyzeHtml(MESSY_PAGE).score);
  assert.equal(report.scoreAfter, analyzeHtml(report.html).score);
  assert.ok(report.scoreAfter >= 85, `score after was ${report.scoreAfter}`);
  assert.ok(report.scoreAfter > report.scoreBefore, `${report.scoreBefore} -> ${report.scoreAfter}`);
  assert.equal(report.after.findings.some((finding) => finding.severity === "high"), false);
  assert.equal(report.after.metrics.h1Count, 1);
  assert.equal(report.after.metrics.imagesWithoutAlt, 0);
  assert.equal(report.after.metrics.inputsWithoutLabels, 0);
  assert.equal(report.after.metrics.javaScriptRequired, false);
});

test("the changes list is short, plain and useful", () => {
  const report = buildUpgradeReport({ html: MESSY_PAGE, url: "https://baeckerei-sommer.de/" });
  assert.ok(report.changes.length >= 4 && report.changes.length <= 8);
  for (const change of report.changes) {
    assert.ok(change.what.length > 5, "each change says what changed");
    assert.ok(change.why.length > 15, "each change says why");
    assert.ok(!/<[a-z]/i.test(change.why), "no markup in the plain-English reason");
  }
  const text = report.changes.map((change) => change.what).join(" ");
  assert.match(text, /title/i);
  assert.match(text, /phone|layout/i);
  assert.match(text, /kept/i);
});

test("empty and broken input still returns a valid page", () => {
  for (const input of ["", "<html>", "<p>Hi", "not html at all", "<html><body><div>Only text in a div, long enough to keep as a paragraph for the new page.</div></body></html>"]) {
    const report = buildUpgradeReport({ html: input });
    assert.match(report.html, /^<!doctype html>/i);
    assert.match(report.html, /<title>[\s\S]{8,}<\/title>/i);
    assert.match(report.html, /name="description" content="[^"]{20,}"/i);
    assert.match(report.html, /name="viewport"/i);
    assert.equal(count(report.html, /<h1\b/gi), 1);
    assert.equal(typeof report.scoreBefore, "number");
    assert.equal(typeof report.scoreAfter, "number");
    assert.ok(report.scoreAfter >= 55, `fallback score was ${report.scoreAfter}`);
  }
});

test("no skipped heading levels and no second h1", () => {
  const report = buildUpgradeReport({
    html: `<html lang="en"><head><title>A page with a long enough title</title></head><body>
      <h1>One</h1><h4>Jump</h4><h6>Deep</h6><p>Some words about the shop and what it sells to people.</p></body></html>`,
  });
  assert.equal(count(report.html, /<h1\b/gi), 1);
  assert.equal(report.after.metrics.skippedHeadingLevels, 0);
  assert.equal(report.after.metrics.h1Count, 1);
});

test("unsafe URLs and markup are dropped or escaped", () => {
  const report = buildUpgradeReport({
    html: `<html lang="en"><head><title>A page with links and text</title></head><body>
      <h1>Hello</h1>
      <p>Text with <strong>bold</strong> and a &lt;script&gt; word, plus "quotes".</p>
      <a href="javascript:alert(1)">Bad</a>
      <a href="/good">Good link</a>
      <img src="x.jpg" onerror="alert(1)">
    </body></html>`,
    url: "https://example.com/",
  });
  assert.ok(!/javascript:/i.test(report.html), "javascript: links are dropped");
  assert.ok(!/<strong>/i.test(report.html), "old markup is not copied");
  assert.ok(!/onerror=/i.test(report.html), "old event handlers are not copied");
  assert.match(report.html, /&lt;script&gt;/);
  assert.ok(report.html.includes("https://example.com/good"));
});

test("a page without a language gets one, never none", () => {
  const report = buildUpgradeReport({
    html: `<html><head><title>No language here at all</title></head><body><h1>Hello</h1><p>Some words for the page body, long enough to keep.</p></body></html>`,
  });
  assert.match(report.html, /<html lang="[a-z]{2}">/);
  assert.equal(report.after.metrics.lang.length >= 2, true);
  assert.ok(report.changes.some((change) => /language/i.test(change.what)));
});

test("the plan validator refuses junk from a model", () => {
  assert.equal(isValidPlan(null), false);
  assert.equal(isValidPlan({}), false);
  assert.equal(isValidPlan({ h1: "", intro: "x", sections: [] }), false);
  assert.equal(isValidPlan({ h1: "Fine", intro: "", sections: [] }), false);
  assert.equal(isValidPlan({ h1: "Fine", intro: "Some intro", sections: [] }), true);
  assert.equal(isValidPlan({ h1: "Fine", intro: "Some intro", sections: [{ heading: "A", paragraphs: ["b"] }] }), true);
});

test("a model plan becomes the page copy, structure still comes from us", () => {
  const report = buildUpgradeReport({
    html: MESSY_PAGE,
    url: "https://baeckerei-sommer.de/",
    engine: "model",
    plan: {
      h1: "Frisches Brot jeden Morgen",
      intro: "Seit 1987 backen wir in Leipzig. Kommen Sie vorbei.",
      sections: [{ heading: "Unser Laden", paragraphs: ["Lindenstraße 14, Leipzig."] }],
    },
  });
  assert.match(report.html, /<h1>Frisches Brot jeden Morgen<\/h1>/);
  assert.match(report.html, /Unser Laden/);
  assert.equal(count(report.html, /<h1\b/gi), 1);
  assert.ok(report.changes.some((change) => /language model/i.test(change.what)));
});

test("the before preview keeps the original page but drops its scripts", () => {
  const preview = buildBeforePreview(MESSY_PAGE, "https://baeckerei-sommer.de/");
  assert.match(preview, /<base href="https:\/\/baeckerei-sommer\.de\/">/);
  assert.ok(!/<script/i.test(preview));
  assert.match(preview, /Herzlich Willkommen/);
});

test("extraction keeps language, title, links and fields", () => {
  const page = extractPage(MESSY_PAGE, "https://baeckerei-sommer.de/");
  assert.equal(page.lang, "de");
  assert.equal(page.title, "Bäckerei");
  assert.ok(page.links.length >= 2);
  assert.equal(page.fields.length, 2);
  assert.equal(page.scriptTags, 2);
});
