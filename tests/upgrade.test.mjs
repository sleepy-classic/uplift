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
  assert.match(html, /<html lang="de" data-style="brand" data-eyebrow="[a-z]+" data-nav="(?:one|two)" data-foot="(?:two|three)" class="js">/);
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1/);

  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "";
  assert.ok(title.length >= 15 && title.length <= 65, `title length ${title.length}: ${title}`);
  assert.equal(count(html, /<script(?![^>]*\btype=["']application\/ld\+json["'])\b/gi), 1, "one small inline script for motion");
  assert.equal(count(html, /<script type="application\/ld\+json">/gi), 1, "one LocalBusiness JSON-LD block");
  assert.ok(!/<script\b[^>]*\bsrc\s*=/i.test(html), "no external scripts");
  assert.ok(!/<link\b[^>]*stylesheet/i.test(html), "no external stylesheet");
  assert.ok(!/@import|url\(\s*["']?https?:/i.test(html), "no external CSS");
  assert.match(html, /<nav[^>]*data-nav/, "the page has section navigation");
  assert.equal(/data-style-switch|style-pick/.test(html), false, "no Uplift control on the customer's page");
  assert.match(html, /prefers-reduced-motion/, "reduced motion is respected");
  assert.match(html, /@media print/, "the page has a print stylesheet");

  const description = html.match(/<meta name="description" content="([^"]*)"/i)?.[1] || "";
  assert.ok(description.length >= 50 && description.length <= 160, `description length ${description.length}`);
  assert.equal(count(html, /<h1\b/gi), 1, "exactly one h1");
  const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "";
  assert.equal(h1.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(), "Herzlich Willkommen");

  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  assert.ok(imgs.length > 0, "the image is kept");
  for (const tag of imgs) {
    const alt = tag.match(/\salt="([^"]*)"/i);
    assert.ok(alt, `image needs an alt attribute: ${tag}`);
    assert.equal(alt[1], "", "a missing alt stays empty and is never invented");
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
  assert.equal(report.after.metrics.inputsWithoutLabels, 1, "an unclear field is left for the owner, not guessed");
  assert.ok(report.ownerFixes.some((field) => field.name === "telefon"), "the owner sees the unclear field");
  assert.equal(report.basics.checked, true);
  assert.equal(report.basics.certified, false);
  assert.equal(report.basics.checks.find((check) => check.id === "phone-320").status, "cannot-tell");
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
  assert.match(report.html, /<html lang="[a-z]{2}" data-style="brand" data-eyebrow="[a-z]+" data-nav="(?:one|two)" data-foot="(?:two|three)" class="js">/);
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

test("a model plan cannot replace the owner's headline; its sections still come through", () => {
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
  const modelH1 = (report.html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "";
  // The hard rule: the headline is the owner's own text, never the model's words.
  assert.equal(modelH1.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(), "Herzlich Willkommen");
  assert.doesNotMatch(report.html, /Frisches Brot jeden Morgen/);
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

test("the rebuild wears the customer's colours, never Uplift gold", () => {
  const source = `<html lang="en"><head><title>A bike shop in the old town</title>
    <meta name="theme-color" content="#0d2b45">
    <style>:root{--brand:#c8102e;--paper:#f2efe6} body{background:#f2efe6;color:#171717} .btn{background:#c8102e}</style>
    </head><body><h1>Bikes for the city</h1><p>We repair and sell city bikes in the old town, with a workshop behind the shop.</p>
    <a href="/contact">Visit the shop</a><img src="/store.jpg" alt="Our workshop"></body></html>`;
  const report = buildUpgradeReport({ html: source, url: "https://bikes.example/" });
  assert.match(report.html, /data-style="brand"/);
  assert.doesNotMatch(report.html, /#e6d6b8/i, "Uplift gold is not used");
  assert.ok(report.brand.accent && report.brand.accent !== "#e6d6b8");
  assert.match(report.html, /html\[data-style=neon\]/);
  assert.match(report.html, /html\[data-style=hologram\]/);
});

test("a content-rich page reaches 100 and keeps every paragraph", () => {
  const paragraph = (n) => `<p>Paragraph ${n}: we bake bread every morning, sell it in the shop and bring it to the market on Saturday. Call us for a large order or a cake for a birthday.</p>`;
  const source = `<html lang="en"><head><title>A bakery with a long history</title>
    <meta name="description" content="A small bakery in the old town with fresh bread, cakes and a warm welcome every morning of the week.">
    <meta name="theme-color" content="#96431f"></head><body>
    <h1>Bread from the stone oven</h1>${Array.from({length: 8}, (_, i) => paragraph(i + 1)).join("")}
    <h2>Our bread</h2><p>Rye, wheat and spelt, all baked without additives and sold the same day.</p>
    <a href="/contact">Contact the bakery</a><img src="/bread.jpg" alt="Fresh bread"></body></html>`;
  const report = buildUpgradeReport({ html: source, url: "https://bakery.example/" });
  assert.equal(report.scoreAfter, 100, report.after.findings.map((f) => f.id).join(","));
  assert.match(report.html, /Paragraph 8/);
  assert.equal((report.html.match(/<h1\b/g) || []).length, 1);
});

test("the generated site has a real nav, a mobile menu, four to six sections and all thirteen palettes", () => {
  const report = buildUpgradeReport({ html: MESSY_PAGE, url: "https://baeckerei-sommer.de/" });
  const ids = [...report.html.matchAll(/<section class="sec" id="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(ids.length >= 4 && ids.length <= 6, `sections: ${ids.join(", ")}`);
  const nav = (report.html.match(/<nav class="nav"[\s\S]*?<\/nav>/) || [""])[0];
  for (const id of ids) assert.match(nav, new RegExp(`href="#${id}"`));
  assert.match(report.html, /data-menu-toggle/);
  assert.match(report.html, /id="site-nav"/);
  assert.match(report.html, /aria-expanded/);
  assert.equal(/data-style-switch|style-pick/.test(report.html), false, "no Uplift control on the customer's page");
  for (const style of ["aurora", "neon", "space", "solar", "chrome", "hologram", "liquidaurora", "prism", "neonliquid", "obsidian", "velvet", "linen"]) {
    assert.match(report.html, new RegExp(`html\\[data-style=${style}\\]`));
  }
  assert.ok(new TextEncoder().encode(report.html).length < 45 * 1024, "the page stays under 45 KB");
});

test("all thirteen styles change the palette, glass and button shape", () => {
  const report = buildUpgradeReport({ html: MESSY_PAGE, url: "https://baeckerei-sommer.de/" });
  const brand = report.html.match(/:root\{([^}]*)\}/)?.[1] || "";
  const blocks = [...report.html.matchAll(/html\[data-style=([a-z]+)\]\{([^}]*)\}/g)].map((m) => m[2]);
  assert.equal(blocks.length, 12);
  assert.match(report.html, /html\[data-style=velvet\]\{[^}]*--bg:#060507[^}]*--accent:#e7b48c/);
  assert.match(report.html, /html\[data-style=linen\]\{[^}]*--bg:#fbf4e8[^}]*--accent:#a3542c/);
  assert.match(report.html, /:root\{[^}]*--accent:/, "the owner's palette stays in the page");
  const values = (source, key) => (source.match(new RegExp(`${key}:([^;}]+)`)) || [])[1]?.trim();
  const accents = new Set([values(brand, "--accent"), ...blocks.map((block) => values(block, "--accent"))]);
  const buttons = new Set([values(brand, "--btn-r"), ...blocks.map((block) => values(block, "--btn-r"))]);
  const weights = new Set([values(brand, "--display-weight"), ...blocks.map((block) => values(block, "--display-weight"))]);
  assert.ok(accents.size >= 6, "each style carries its own accent");
  assert.ok(buttons.size >= 4, "the button shape changes with the style");
  assert.ok(weights.size >= 4, "the display weight changes with the style");
  assert.equal(/data-style-switch|style-pick/.test(report.html), false, "no Uplift control on the customer's page");
});

test("the generated site makes no external requests and respects reduced motion", () => {
  const report = buildUpgradeReport({ html: MESSY_PAGE, url: "https://baeckerei-sommer.de/" });
  assert.ok(!/<link\b[^>]*stylesheet/i.test(report.html));
  assert.ok(!/<script\b[^>]*\bsrc\s*=/i.test(report.html));
  assert.ok(!/@import|url\(\s*["']?https?:/i.test(report.html));
  assert.match(report.html, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(report.html, /@media print/);
});
