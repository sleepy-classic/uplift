// Uplift — the rebuilt page turns a visitor into a phone call.
import test from "node:test";
import assert from "node:assert/strict";
import { buildUpgradeReport } from "../shared/upgrade.js";

const SHOP_PAGE = `<!doctype html>
<html lang="de">
<head>
  <title>Bäckerei Sommer — Brot aus Leipzig</title>
  <meta name="description" content="Bäckerei Sommer in Leipzig backt täglich Brot und Brötchen mit frischen Zutaten.">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#0d2b45">
</head>
<body>
  <h1>Bäckerei Sommer</h1>
  <p>Wir backen seit 1987 jeden Morgen frisches Brot in Leipzig.</p>
  <p>Rufen Sie uns an unter +49 341 555 1234. Wir beraten Sie gern.</p>
  <p>Preisliste: Brot 4,50 €, Brötchen 0,80 €.</p>
  <p>Adresse: Lindenstraße 14, 04105 Leipzig. Öffnungszeiten: Mo–Fr 7:00–18:00.</p>
  <div class="review"><blockquote>„Sehr freundlich und schnell!“</blockquote><cite>Anna Müller</cite></div>
  <a href="/kontakt">Kontakt</a>
</body>
</html>`;

const NO_PHONE_PAGE = SHOP_PAGE
  .replace("Rufen Sie uns an unter +49 341 555 1234. ", "")
  .replace(/<div class="review">[\s\S]*?<\/div>/, "");

const nextBlock = (html) => (html.match(/<div class="next glass" data-next>[\s\S]*?<\/ol><\/div>/) || [""])[0];

test("a phone number gets a header link and a mobile-only sticky call button", () => {
  const report = buildUpgradeReport({ html: SHOP_PAGE, url: "https://baeckerei.example/" });
  assert.equal(report.scoreAfter, 100, report.after.findings.map((finding) => finding.id).join(","));
  assert.match(
    report.html,
    /<header class="top"><div class="wrap top-row">[\s\S]*?<a class="btn btn-quiet head-call" href="tel:\+493415551234"[^>]*>\+49 341 555 1234<\/a>/,
  );
  assert.match(
    report.html,
    /<a class="btn call-bar" href="tel:\+493415551234" data-call-bar[^>]*>Anrufen<\/a>/,
  );
  assert.match(report.html, /\.call-bar\{display:none\}/, "the call button is hidden by default on desktop");
  assert.match(
    report.html,
    /@media \(max-width:640px\)\{\.call-bar\{display:inline-flex;position:fixed;right:12px;bottom:calc\(12px \+ env\(safe-area-inset-bottom\)\);z-index:60;min-height:44px/,
    "the call button shows small and fixed only on phones",
  );
  assert.match(report.html, /@media print\{\.call-bar\{display:none!important\}\}/, "the call button stays out of print");
  assert.ok(report.brand.accent, "the page keeps a brand accent");
  assert.match(report.html, new RegExp(`--accent:${report.brand.accent}`), "the owner's palette stays in the page");
  assert.notEqual(report.brand.accent.toLowerCase(), "#e6d6b8", "Uplift gold is not used");
});

test("no phone number means no call links, no header call and no sticky button", () => {
  const report = buildUpgradeReport({ html: NO_PHONE_PAGE, url: "https://baeckerei.example/" });
  assert.doesNotMatch(report.html, /href="tel:/);
  assert.doesNotMatch(report.html, /head-call|call-bar/);
});

test("a real review keeps its exact words and name beside the main call to action", () => {
  const report = buildUpgradeReport({ html: SHOP_PAGE, url: "https://baeckerei.example/" });
  const actions = report.html.match(/<div class="actions">[\s\S]*?<\/div>/) || [""];
  assert.match(actions[0], /data-proof/, "the proof line sits beside the main action");
  assert.ok(report.html.includes("„Sehr freundlich und schnell!“"), "the exact review words are kept");
  assert.ok(report.html.includes("Anna Müller"), "the reviewer's name is kept");
});

test("a page without a review or rating gets no proof line", () => {
  const report = buildUpgradeReport({ html: NO_PHONE_PAGE, url: "https://baeckerei.example/" });
  assert.doesNotMatch(report.html, /data-proof|hero-proof/);
});

test("a rating is used as proof without a made-up count", () => {
  const source = SHOP_PAGE.replace(
    '<div class="review"><blockquote>„Sehr freundlich und schnell!“</blockquote><cite>Anna Müller</cite></div>',
    '<p>Bewertung: 4,9 von 5 Sternen bei Google</p>',
  );
  const report = buildUpgradeReport({ html: source, url: "https://baeckerei.example/" });
  const proof = (report.html.match(/<p class="hero-proof"[\s\S]*?<\/p>/) || [""])[0];
  assert.equal(proof.replace(/<[^>]+>/g, "").trim(), "Bewertung: 4,9 von 5 Sternen bei Google");
  assert.doesNotMatch(proof, /Bewertungen|Bewertungsanzahl|\(\d+\)/);
});

test("the what happens next block has three plain steps from the page facts only", () => {
  const report = buildUpgradeReport({ html: SHOP_PAGE, url: "https://baeckerei.example/" });
  const block = nextBlock(report.html);
  assert.match(block, /<h2>Wie es weitergeht<\/h2>/);
  assert.equal((block.match(/<li>/g) || []).length, 3, block);
  assert.match(block, /\+49 341 555 1234/, "the call step uses the real number");
  assert.match(block, /Preis/, "the price step follows the page's price list");
  assert.match(block, /Lindenstraße 14, 04105 Leipzig/, "the visit step uses the real address");
  assert.doesNotMatch(block, /24|sofort|innerhalb|kostenlos|€/, "no new promise, price or time is invented");
});

test("the new page text is in all five languages and the page stays under 45 KB", () => {
  const headings = {
    en: "What happens next",
    de: "Wie es weitergeht",
    es: "Qué pasa después",
    fr: "Ce qui se passe ensuite",
    tr: "Sonrasında ne olur",
  };
  const calls = { en: "Call", de: "Anrufen", es: "Llamar", fr: "Appeler", tr: "Ara" };
  for (const [lang, heading] of Object.entries(headings)) {
    const report = buildUpgradeReport({ html: SHOP_PAGE, url: "https://baeckerei.example/", answers: { lang } });
    assert.ok(nextBlock(report.html).includes(heading), `${lang} heading`);
    assert.match(report.html, new RegExp(`data-call-bar[^>]*>${calls[lang]}<`), `${lang} call button`);
    assert.match(report.html, /<li><b aria-hidden="true">1\.<\/b>/, `${lang} steps`);
    assert.ok(new TextEncoder().encode(report.html).length < 45 * 1024, `${lang} stays under 45 KB`);
  }
  assert.doesNotMatch(SHOP_PAGE, /[✝✞✟☩☦†]/);
});
