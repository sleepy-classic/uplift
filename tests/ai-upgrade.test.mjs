// Uplift 1.40.0 — the real AI upgrade. The model writes the page; Uplift
// proves every fact and image is still there, repairs missing blocks, caps the
// input and falls back to the safe template page with a plain sentence.
import test from "node:test";
import assert from "node:assert/strict";
import { analyzeHtml } from "../shared/audit.js";
import {
  applyRepair,
  extractFacts,
  hasOverflowRisk,
  keepCheck,
  sanitizeAiPage,
  upgradeWithAi,
  MAX_FACT_IMAGES,
  MAX_FACT_TEXT_CHARS,
} from "../shared/ai.js";

const SOURCE = `<!doctype html>
<html lang="de">
<head>
  <title>Bäckerei Sommer in Leipzig — frisches Brot</title>
  <meta name="description" content="Frische Brötchen, Kuchen und Brot aus der eigenen Backstube in Leipzig. Kommen Sie vorbei, wir freuen uns auf Sie.">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body>
  <header><a href="/"><img src="/bilder/logo.png" alt="Bäckerei Sommer Logo" width="180" height="60"></a>
    <nav><a href="/sortiment">Sortiment</a><a href="/kontakt">Kontakt</a></nav>
  </header>
  <main>
    <h1>Bäckerei Sommer</h1>
    <p>Seit 1987 backen wir jeden Morgen frisches Brot und Brötchen in unserer eigenen Backstube in Leipzig. Wir arbeiten mit Mehl aus der Region, ohne Zusatzstoffe und mit viel Zeit für den Teig.</p>
    <p>Unser Sortiment reicht vom klassischen Sauerteigbrot über Körnerbrötchen bis zu Kuchen und Torten für Geburtstage und Feiern. Auf Wunsch backen wir auch nach Ihrem Rezept.</p>
    <h2>Unser Sortiment</h2>
    <p>Jeden Tag frisch: Sauerteigbrot, Körnerbrötchen, Croissants, Streuselkuchen und Saisontorten. Für Feiern nehmen wir gern Ihre Bestellung an, bitte zwei Tage vorher.</p>
    <ul>
      <li>Sauerteigbrot 4,50 €</li>
      <li>Nusskuchen 12,00 €</li>
    </ul>
    <h2>Öffnungszeiten</h2>
    <p>Mo–Fr 9:00–18:00</p>
    <p>Sa 9:00–13:00</p>
    <h2>So finden Sie uns</h2>
    <p>Lindenstraße 14, 04105 Leipzig</p>
    <img src="/bilder/backstube.jpg" alt="Unsere Backstube" width="800" height="600">
    <h2>Kontakt</h2>
    <p>Rufen Sie uns an unter +49 341 555 1234 oder schreiben Sie an hallo@baeckerei-sommer.de. Wir antworten meist am selben Tag.</p>
    <p>Ob Geburtstag, Hochzeit oder Firmenfeier: Wir beraten Sie gern und finden die passende Torte für Ihren Anlass.</p>
    <a href="tel:+493415551234">+49 341 555 1234</a>
    <a href="mailto:hallo@baeckerei-sommer.de">hallo@baeckerei-sommer.de</a>
  </main>
  <footer><p>Bäckerei Sommer, Lindenstraße 14, 04105 Leipzig.</p></footer>
</body>
</html>`;

function goodPage(withHours = true, withPrices = true) {
  return `<!doctype html>
<html lang="de">
<head>
<title>Bäckerei Sommer — frisches Brot aus Leipzig</title>
<meta name="description" content="Frische Brötchen, Kuchen und Brot aus der eigenen Backstube in Leipzig. Kommen Sie vorbei, wir freuen uns auf Sie.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{--bg:#fbf6ec;--ink:#241a12;--accent:#a4531f}
body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,sans-serif;line-height:1.6}
.wrap{max-width:1080px;margin:auto;padding:0 20px}
img{max-width:100%;height:auto}
h1{font-size:clamp(2.6rem,8vw,5rem);letter-spacing:-.03em;line-height:1;margin:0 0 18px}
h2{font-size:clamp(1.5rem,4vw,2.3rem);margin:0 0 10px}
.btn{display:inline-block;min-height:52px;padding:14px 24px;background:var(--accent);color:#fff;border-radius:999px;text-decoration:none;font-weight:700}
</style>
</head>
<body>
<header class="wrap"><img src="https://baeckerei-sommer.de/bilder/logo.png" alt="Bäckerei Sommer Logo" width="180" height="60"><nav><a href="https://baeckerei-sommer.de/sortiment">Sortiment</a><a href="https://baeckerei-sommer.de/kontakt">Kontakt</a></nav></header>
<main class="wrap">
<h1>Bäckerei Sommer</h1>
<p>Seit 1987 backen wir jeden Morgen frisches Brot und Brötchen in unserer eigenen Backstube in Leipzig. Wir arbeiten mit Mehl aus der Region, ohne Zusatzstoffe und mit viel Zeit für den Teig.</p>
<p>Unser Sortiment reicht vom klassischen Sauerteigbrot über Körnerbrötchen bis zu Kuchen und Torten für Geburtstage und Feiern. Auf Wunsch backen wir auch nach Ihrem Rezept.</p>
<h2>Unser Sortiment</h2>
<p>Jeden Tag frisch: Sauerteigbrot, Körnerbrötchen, Croissants, Streuselkuchen und Saisontorten. Für Feiern nehmen wir gern Ihre Bestellung an, bitte zwei Tage vorher.</p>
${withPrices ? "<ul><li>Sauerteigbrot 4,50 €</li><li>Nusskuchen 12,00 €</li></ul>" : ""}
${withHours ? "<h2>Öffnungszeiten</h2><p>Mo–Fr 9:00–18:00</p><p>Sa 9:00–13:00</p>" : ""}
<h2>So finden Sie uns</h2>
<p>Lindenstraße 14, 04105 Leipzig</p>
<img src="https://baeckerei-sommer.de/bilder/backstube.jpg" alt="Unsere Backstube" width="800" height="600">
<h2>Kontakt</h2>
<p>Rufen Sie uns an unter +49 341 555 1234 oder schreiben Sie an hallo@baeckerei-sommer.de. Wir antworten meist am selben Tag.</p>
<p>Ob Geburtstag, Hochzeit oder Firmenfeier: Wir beraten Sie gern und finden die passende Torte für Ihren Anlass.</p>
<a class="btn" href="tel:+493415551234">+49 341 555 1234</a>
<a href="mailto:hallo@baeckerei-sommer.de">hallo@baeckerei-sommer.de</a>
</main>
<footer class="wrap"><p>Bäckerei Sommer, Lindenstraße 14, 04105 Leipzig.</p></footer>
</body>
</html>`;
}

const FACTS = { url: "https://baeckerei-sommer.de/", finalUrl: "https://baeckerei-sommer.de/" };
const SOURCE_URL = "https://baeckerei-sommer.de/";

test("step one reads headings, hours, prices, contact, images and the logo", () => {
  const facts = extractFacts(SOURCE, SOURCE_URL);
  assert.equal(facts.lang, "de");
  assert.equal(facts.headings[0].text, "Bäckerei Sommer");
  assert.ok(facts.headings.some((heading) => heading.text === "Öffnungszeiten"));
  assert.ok(facts.hours.includes("Mo–Fr 9:00–18:00"));
  assert.ok(facts.prices.some((price) => price.includes("4,50")));
  assert.ok(facts.phones.some((phone) => phone.includes("341")));
  assert.ok(facts.emails.includes("hallo@baeckerei-sommer.de"));
  assert.ok(facts.addresses.some((address) => address.includes("Lindenstraße 14")));
  assert.equal(facts.images.length, 2);
  assert.equal(facts.images[1].width, 800);
  assert.equal(facts.images[1].height, 600);
  assert.ok(facts.logo && facts.logo.src.endsWith("/bilder/logo.png"));
  assert.ok(facts.paragraphs.some((line) => line.includes("Seit 1987")));
  assert.ok(facts.checks.length >= 12);
});

test("the keep-check proves each fact, and names the one that is gone", () => {
  const facts = extractFacts(SOURCE, SOURCE_URL);
  const page = goodPage();
  const ok = keepCheck(facts, page);
  assert.equal(ok.kept, ok.total, ok.missing.map((item) => item.label).join(", "));
  assert.match(ok.keptText, /^\d+ of \d+ kept$/);
  assert.equal(ok.imagesKept, 2);

  const broken = page.replace("Mo–Fr 9:00–18:00", "Montag bis Freitag nach Absprache");
  const check = keepCheck(facts, broken);
  assert.ok(check.kept < check.total);
  assert.ok(check.missing.some((item) => item.kind === "hours"));
  assert.equal(check.imagesKept, 2);
});

test("a clean model page scores 100 and keeps every fact", async () => {
  const result = await upgradeWithAi({
    html: SOURCE,
    ...FACTS,
    callModel: async () => goodPage(),
  });
  assert.equal(result.mode, "ai");
  assert.equal(result.engine, "model");
  assert.equal(result.scoreAfter, 100, result.after.findings.map((finding) => finding.id).join(","));
  assert.equal(result.kept.kept, result.kept.total);
  assert.equal(result.imagesKept, 2);
  assert.equal(result.repairs, 0);
  assert.equal(result.calls, 1);
  assert.equal(result.quality.fitsPhone, true);
  assert.equal(result.quality.javascriptOff, true);
  assert.ok(result.quality.fast, `load estimate ${result.quality.loadMs} ms`);
  assert.match(result.html, /<h1>Bäckerei Sommer<\/h1>/);
  assert.equal((result.html.match(/<script\b/gi) || []).length, 1, "one Uplift motion script, no other");
  assert.match(result.html, /<script data-uplift-life/);
  assert.ok(!/\son[a-z]+\s*=/i.test(result.html), "no inline event handlers");
  assert.ok(result.changes.length >= 3);
  assert.ok(result.changes.some((change) => /sections|headline|hours|pictures/i.test(change.what)));
});

test("the repair path adds a missing block and the fact comes back", async () => {
  let call = 0;
  const result = await upgradeWithAi({
    html: SOURCE,
    ...FACTS,
    callModel: async (prompt, meta) => {
      if (meta.kind === "sections") return JSON.stringify({ sections: [] });
      call += 1;
      if (meta.kind === "write") {
        return goodPage()
          .replace("<h2>Unser Sortiment</h2>", "")
          .replace("Unser Sortiment reicht vom klassischen Sauerteigbrot über Körnerbrötchen bis zu Kuchen und Torten für Geburtstage und Feiern. Auf Wunsch backen wir auch nach Ihrem Rezept.", "");
      }
      assert.match(prompt, /Unser Sortiment/);
      return JSON.stringify({
        html: "<section><h2>Unser Sortiment</h2><p>Jeden Tag frisch: Sauerteigbrot, Körnerbrötchen, Croissants, Streuselkuchen und Saisontorten.</p></section>",
      });
    },
  });
  assert.equal(call, 2);
  assert.equal(result.repairs, 1);
  assert.equal(result.mode, "ai");
  assert.match(result.html, /Mo–Fr 9:00–18:00/);
  assert.equal(result.kept.kept, result.kept.total);
  assert.equal(result.scoreAfter, 100);
});

test("after two failed repairs the safe template page is used, with a plain sentence", async () => {
  let repairs = 0;
  const result = await upgradeWithAi({
    html: SOURCE,
    ...FACTS,
    callModel: async (prompt, meta) => {
      if (meta.kind === "sections") return JSON.stringify({ sections: [] });
      if (meta.kind === "write") {
        // A section heading is gone, and no repair brings it back.
        return goodPage()
          .replace("<h2>Unser Sortiment</h2>", "")
          .replace("Unser Sortiment reicht vom klassischen Sauerteigbrot über Körnerbrötchen bis zu Kuchen und Torten für Geburtstage und Feiern. Auf Wunsch backen wir auch nach Ihrem Rezept.", "");
      }
      repairs += 1;
      return JSON.stringify({ html: "<p>No change.</p>" });
    },
  });
  assert.equal(repairs, 2);
  assert.equal(result.mode, "rules");
  assert.match(result.note, /one block could not be kept, so this version keeps your page as it is there\./);
  assert.match(result.html, /data-style="brand"/);
});

test("the input is capped at 120 KB of text and 12 images, and says so", () => {
  const longText = "Wir backen jeden Tag frisches Brot für die Menschen in unserer Stadt. ".repeat(2000);
  const images = Array.from({ length: 15 }, (_, index) => `<img src="/bilder/foto-${index + 1}.jpg" alt="Foto ${index + 1}" width="600" height="400">`).join("");
  const facts = extractFacts(
    `<html lang="de"><head><title>Eine lange Bäckerseite mit vielen Bildern</title></head><body><h1>Bäckerei</h1><p>${longText}</p>${images}</body></html>`,
    SOURCE_URL,
  );
  assert.equal(facts.tooBig, true);
  assert.equal(facts.images.length, MAX_FACT_IMAGES);
  assert.equal(facts.imagesFound, 15);
  assert.equal(facts.textChars >= MAX_FACT_TEXT_CHARS, true);
  assert.match(facts.note, /120 KB of text/);
  assert.match(facts.note, /15 pictures/);
  assert.match(facts.note, /first 12/);
});

test("a model page cannot add images, scripts or outside styles", () => {
  const facts = extractFacts(SOURCE, SOURCE_URL);
  const page = sanitizeAiPage(
    goodPage()
      .replace("</main>", '<img src="https://cdn.example.com/invented.jpg" alt="Stock"><script>alert(1)</script></main>')
      .replace("</head>", '<link rel="stylesheet" href="https://fonts.example.com/x.css"><style>@import url(https://x.example/y.css); .a{width:900px}</style></head>'),
    facts,
  );
  assert.ok(!/cdn\.example\.com/.test(page), "invented image is gone");
  assert.ok(!/<script\b/i.test(page), "script is gone");
  assert.ok(!/fonts\.example\.com|x\.example/.test(page), "outside style is gone");
  assert.ok(!/width:900px/.test(page), "fixed 900 px width is gone");
  assert.equal(analyzeHtml(page).score, 100);
});

test("the logo keeps its own size and a photo keeps its full frame", () => {
  const facts = extractFacts(SOURCE, SOURCE_URL);
  const page = sanitizeAiPage(goodPage(), facts);
  const logo = page.match(/<img[^>]*logo\.png[^>]*>/i)?.[0] || "";
  assert.match(logo, /width="180"/);
  assert.match(logo, /height="60"/);
  const photo = page.match(/<img[^>]*backstube\.jpg[^>]*>/i)?.[0] || "";
  assert.match(photo, /width="800"/);
  assert.match(photo, /height="600"/);
  assert.ok(!/object-fit\s*:\s*cover/i.test(page));
});

test("a repair block is put into the page, not beside it", () => {
  const facts = extractFacts(SOURCE, SOURCE_URL);
  const page = sanitizeAiPage(goodPage(false), facts);
  const repaired = applyRepair(page, JSON.stringify({ html: "<section><h2>Öffnungszeiten</h2><p>Mo–Fr 9:00–18:00</p></section>" }), facts);
  assert.match(repaired, /<section><h2>Öffnungszeiten<\/h2>/);
  assert.ok(repaired.indexOf("Öffnungszeiten") < repaired.indexOf("</main>"));
});

test("an overflow risk is caught before the page ships", () => {
  assert.equal(hasOverflowRisk('<html><head><style>.card{width:900px}</style></head><body></body></html>'), true);
  assert.equal(hasOverflowRisk('<html><head><style>@media(min-width:700px){.card{width:900px}}</style></head><body></body></html>'), false);
  assert.equal(hasOverflowRisk('<html><body><table><tr><td>x</td></tr></table></body></html>'), true);
});
