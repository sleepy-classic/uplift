// Uplift 1.41.2 — shop blocks built only from the customer's own facts.
import test from "node:test";
import assert from "node:assert/strict";
import { addWidgets, pickWidgets } from "../shared/widgets.js";
import { extractFacts, upgradeWithAi } from "../shared/ai.js";

const SOURCE = `<!doctype html><html lang="de"><head><title>Backhaus Linde — Brot aus dem Holzofen</title>
<meta name="description" content="Backhaus Linde in Vechta: Sauerteigbrot aus dem Holzofen, jeden Morgen frisch. Preise, Öffnungszeiten und Kontakt.">
</head><body><header><img src="/logo.svg" alt="Backhaus Linde Logo" width="164" height="44"></header>
<main><h1>Backhaus Linde</h1>
<p>Wir backen jeden Morgen im Steinofen Sauerteigbrot und Brötchen für Vechta und die Dörfer ringsum.</p>
<h2>Sortiment</h2><p>Lindenbrot 5,80 €</p><p>Körnerbrötchen 3,60 €</p>
<p>Unser Sauerteig reift über Nacht, damit das Brot lange frisch bleibt und einen kräftigen Geschmack bekommt. Wir mahlen das Mehl in kleinen Mengen und backen nur so viel, wie am Tag verkauft wird. Wer morgens früh kommt, sieht den Ofen noch glühen und riecht das Brot durch die ganze Straße.</p>
<p>Für Familien gibt es am Samstag kleine Brötchen und süße Stücke. Auf Vorbestellung backen wir auch größere Laibe für Feste und Feiern. Sprechen Sie uns einfach an, wir finden eine passende Größe und einen Termin, der zu Ihrer Feier passt.</p>
<h2>Öffnungszeiten</h2><p>Mo–Fr 7:00–18:00</p><p>Sa 7:00–13:00</p>
<h2>Kontakt</h2><p>Lindenstraße 7, 49377 Vechta</p><p><a href="tel:+495441555123">05441 555 123</a> <a href="mailto:hallo@backhaus-linde.de">hallo@backhaus-linde.de</a></p>
<img src="/brot.jpg" alt="Brot" width="960" height="714"><img src="/ofen.jpg" alt="Ofen" width="800" height="600"><img src="/laden.jpg" alt="Laden" width="800" height="600">
</main></body></html>`;

const BASE = "https://backhaus-linde.example/";

test("the page picks the blocks that fit its facts", () => {
  const facts = extractFacts(SOURCE, BASE);
  const page = `<html><body><main><h1>Backhaus Linde</h1><p>${facts.paragraphs[0]}</p></main></body></html>`;
  const picked = pickWidgets(facts, page);
  assert.deepEqual(picked.kinds.sort(), ["contact", "gallery", "hours", "map", "prices"].sort());
  assert.match(picked.html, /u-w--hours/);
  assert.match(picked.html, /Mo–Fr/);
  assert.match(picked.html, /5,80/);
  assert.match(picked.html, /openstreetmap\.org\/search/);
  assert.match(picked.html, /u-w__gallery/);
});

test("a page that already shows a block does not get it twice", () => {
  const facts = extractFacts(SOURCE, BASE);
  const page = `<html><body><main><h1>Backhaus Linde</h1>
  <table><tr><td>Mo–Fr</td><td>7:00–18:00</td></tr></table>
  <ul><li>Lindenbrot 5,80 €</li></ul>
  <a href="https://www.openstreetmap.org/search?query=Vechta">Karte</a>
  <figure><img src="${facts.images[0].src}" alt="Brot"></figure>
  <form action="/kontakt" method="post"><label>Name<input name="name"></label></form>
  </main></body></html>`;
  const picked = pickWidgets(facts, page);
  assert.deepEqual(picked.kinds, []);
});

test("the blocks use only the customer's pictures, at their own size", () => {
  const facts = extractFacts(SOURCE, BASE);
  const page = addWidgets(`<html><body><main><h1>Backhaus Linde</h1></main></body></html>`, facts);
  assert.match(page, /data-uplift-widgets/);
  assert.match(page, /width="960" height="714"/);
  assert.ok(!/object-fit\s*:\s*cover/i.test(page));
  assert.ok(!/tile\.openstreetmap|maps\.googleapis/i.test(page), "no outside map tiles");
  assert.ok(!/Stockfoto|testimonial|team/i.test(page), "nothing invented");
  const twice = addWidgets(page, facts);
  assert.equal((twice.match(/data-uplift-widgets/g) || []).length, 2, "one style, one section");
});

test("an upgrade gets the blocks and still scores 100", async () => {
  const page = `<!doctype html><html lang="de"><head><title>Backhaus Linde — Brot aus dem Holzofen</title>
<meta name="description" content="Backhaus Linde in Vechta: Sauerteigbrot aus dem Holzofen, jeden Morgen frisch. Preise, Öffnungszeiten und Kontakt.">
<style>body{background:#fff6e9;color:#14261d;font-family:Georgia,serif}h1{font-size:3rem}</style></head><body>
<header><img src="https://backhaus-linde.example/logo.svg" alt="Backhaus Linde Logo" width="164" height="44"></header>
<main><h1>Backhaus Linde</h1><p>Wir backen jeden Morgen im Steinofen Sauerteigbrot und Brötchen für Vechta und die Dörfer ringsum.</p>
<h2>Sortiment</h2><p>Lindenbrot 5,80 €</p><p>Körnerbrötchen 3,60 €</p>
<p>Unser Sauerteig reift über Nacht, damit das Brot lange frisch bleibt und einen kräftigen Geschmack bekommt. Wir mahlen das Mehl in kleinen Mengen und backen nur so viel, wie am Tag verkauft wird. Wer morgens früh kommt, sieht den Ofen noch glühen und riecht das Brot durch die ganze Straße.</p>
<p>Für Familien gibt es am Samstag kleine Brötchen und süße Stücke. Auf Vorbestellung backen wir auch größere Laibe für Feste und Feiern. Sprechen Sie uns einfach an, wir finden eine passende Größe und einen Termin, der zu Ihrer Feier passt.</p>
<h2>Öffnungszeiten</h2><p>Mo–Fr 7:00–18:00</p><p>Sa 7:00–13:00</p>
<h2>Kontakt</h2><p>Lindenstraße 7, 49377 Vechta</p><p><a href="tel:+495441555123">05441 555 123</a> <a href="mailto:hallo@backhaus-linde.de">hallo@backhaus-linde.de</a></p>
<img src="https://backhaus-linde.example/brot.jpg" alt="Brot" width="960" height="714"><img src="https://backhaus-linde.example/ofen.jpg" alt="Ofen" width="800" height="600"><img src="https://backhaus-linde.example/laden.jpg" alt="Laden" width="800" height="600">
</main></body></html>`;
  const result = await upgradeWithAi({ html: SOURCE, url: BASE, finalUrl: BASE, callModel: async () => page });
  assert.equal(result.mode, "ai");
  assert.equal(result.scoreAfter, 100, result.after.findings.map((f) => f.id).join(","));
  assert.ok(result.widgets.includes("hours"));
  assert.ok(result.widgets.includes("map"));
  assert.match(result.html, /data-uplift-widgets/);
  assert.equal(result.kept.kept, result.kept.total);
});
