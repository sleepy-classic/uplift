// Uplift — generated customer pages keep image boxes stable with real width
// and height only, load off-screen images lazily, and give priority only to
// the single hero image.
import test from "node:test";
import assert from "node:assert/strict";
import { createSite, PAGE_FILES } from "../shared/build.js";
import { buildUpgradeReport, extractPage, renderUpgrade } from "../shared/upgrade.js";
import { normalizeImagesHtml } from "../shared/template-fixes.js";

const png = (width, height) => Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52,
  (width >>> 24) & 255, (width >>> 16) & 255, (width >>> 8) & 255, width & 255,
  (height >>> 24) & 255, (height >>> 16) & 255, (height >>> 8) & 255, height & 255,
]);

const BASE = "https://baeckerei-sommer.de/";
const SOURCE = `<!doctype html><html lang="de"><head><title>Bäckerei Sommer in Leipzig — frisches Brot</title><meta name="description" content="Frische Brötchen, Kuchen und Brot aus der eigenen Backstube in Leipzig. Kommen Sie vorbei, wir freuen uns auf Sie."></head><body>
<header><img class="brand-logo" src="/logo.png" alt="Bäckerei Sommer Logo" width="180" height="60"></header>
<main><h1>Bäckerei Sommer</h1><p>Seit 1987 backen wir jeden Morgen frisches Brot und Brötchen in unserer eigenen Backstube in Leipzig. Wir arbeiten mit Mehl aus der Region, ohne Zusatzstoffe und mit viel Zeit für den Teig.</p>
<h2>Unser Sortiment</h2><p>Jeden Tag frisch: Sauerteigbrot, Körnerbrötchen, Croissants und Kuchen.</p>
<img src="/bread.jpg" alt="Frisches Brot" width="800" height="600">
<img src="/unbekannt.jpg" alt="Bild ohne Größe">
<h2>Kontakt</h2><p>Rufen Sie uns an unter +49 341 555 1234 oder schreiben Sie an hallo@baeckerei-sommer.de.</p><a href="tel:+493415551234">+49 341 555 1234</a></main></body></html>`;

const tagFor = (html, src) => {
  const tag = [...html.matchAll(/<img\b[^>]*>/gi)]
    .map((match) => match[0])
    .find((item) => item.includes(`src="${src}"`));
  assert.ok(tag, `missing image ${src}`);
  return tag;
};

const hasAttr = (tag, name, value) => new RegExp(`\\b${name}="${value}"`, "i").test(tag);
const countAttr = (html, name, value) => (html.match(new RegExp(`<img\\b[^>]*\\b${name}="${value}"[^>]*>`, "gi")) || []).length;

function assertGeneratedImages(html, { logo = true } = {}) {
  if (logo) {
    const logoTag = tagFor(html, `${BASE}logo.png`);
    assert.match(logoTag, /width="180"/);
    assert.match(logoTag, /height="60"/);
    assert.doesNotMatch(logoTag, /loading="lazy"/);
    assert.match(logoTag, /decoding="async"/);
    assert.doesNotMatch(logoTag, /fetchpriority="high"/);
  }

  const hero = tagFor(html, `${BASE}bread.jpg`);
  assert.match(hero, /width="800"/);
  assert.match(hero, /height="600"/);
  assert.match(hero, /loading="eager"/);
  assert.match(hero, /fetchpriority="high"/);
  assert.match(hero, /decoding="async"/);
  assert.doesNotMatch(hero, /loading="lazy"/);

  const unknown = tagFor(html, `${BASE}unbekannt.jpg`);
  assert.doesNotMatch(unknown, /\swidth="/i, "unknown image has no guessed width");
  assert.doesNotMatch(unknown, /\sheight="/i, "unknown image has no guessed height");
  assert.match(unknown, /loading="lazy"/);
  assert.match(unknown, /decoding="async"/);
  assert.doesNotMatch(unknown, /fetchpriority="high"/);

  assert.equal(countAttr(html, "fetchpriority", "high"), 1, "only the hero is high priority");
  assert.doesNotMatch(html, /\bsrcset="/i, "no srcset is added");
  assert.doesNotMatch(html, /\bsizes="/i, "no sizes are added");
}

test("the builder sets real uploaded dimensions, eager hero and no guessed size", () => {
  const withImage = {
    brief: "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen",
    style: "brand",
    language: "de",
    image: { name: "brot.png", type: "image/png", data: Buffer.from(png(1200, 800)).toString("base64") },
  };
  const first = createSite(withImage);
  const second = createSite(withImage);
  assert.deepEqual(first.files, second.files, "two builds with an image are byte-identical");
  for (const file of PAGE_FILES) {
    const html = first.files[file];
    const tags = html.match(/<img\b[^>]*>/gi) || [];
    assert.equal(tags.length, 1, `${file}: one uploaded image`);
    const img = tags[0];
    assert.match(img, /width="1200"/);
    assert.match(img, /height="800"/);
    assert.match(img, /loading="eager"/);
    assert.match(img, /fetchpriority="high"/);
    assert.doesNotMatch(img, /loading="lazy"/);
    assert.doesNotMatch(html, /\bsrcset=|\bsizes=/i, `${file}: no srcset or sizes added`);
  }

  const unknown = createSite({
    ...withImage,
    image: { name: "unbekannt.png", type: "image/png", data: Buffer.from([1, 2, 3]).toString("base64") },
  });
  for (const file of PAGE_FILES) {
    const img = (unknown.files[file].match(/<img\b[^>]*>/gi) || [])[0] || "";
    assert.doesNotMatch(img, /\swidth="/i, `${file}: no guessed width`);
    assert.doesNotMatch(img, /\sheight="/i, `${file}: no guessed height`);
    assert.match(img, /loading="eager"/);
    assert.match(img, /fetchpriority="high"/);
  }
});

test("rebuilt pages keep known sizes, lazy non-hero images and omit unknown sizes", () => {
  const first = buildUpgradeReport({ html: SOURCE, url: BASE, answers: { lang: "de" } });
  const second = buildUpgradeReport({ html: SOURCE, url: BASE, answers: { lang: "de" } });
  assertGeneratedImages(first.html);
  assert.equal(first.html, second.html, "two rebuilds are byte-identical");
});

test("legacy upgrade previews keep known sizes, lazy non-hero images and omit unknown sizes", () => {
  const source = SOURCE.replace(/<header>[\s\S]*?<\/header>/, "<header></header>");
  const page = extractPage(source, BASE);
  const plan = { h1: "Bäckerei Sommer", intro: "Frisches Brot", paragraphs: [], sections: [] };
  const first = renderUpgrade(plan, page, {});
  const second = renderUpgrade(plan, page, {});
  assertGeneratedImages(first.html, { logo: false });
  assert.equal(first.html, second.html, "two legacy rebuilds are byte-identical");
});

test("a CSS background hero never gives an image high fetch priority", () => {
  const html = `<!doctype html><html><head><style>.hero{background-image:url('/hero.jpg')}</style></head><body>
<section class="hero"></section><main>
<img src="/a.jpg" alt="A">
<img src="/b.jpg" alt="B">
</main></body></html>`;
  const dims = new Map([["/a.jpg", { width: 800, height: 600 }], ["/b.jpg", { width: 800, height: 600 }]]);
  const out = normalizeImagesHtml(html, { dimensions: dims });
  assert.doesNotMatch(out, /fetchpriority="high"/);
  for (const tag of out.match(/<img\b[^>]*>/gi) || []) {
    assert.match(tag, /loading="lazy"/);
    assert.match(tag, /decoding="async"/);
    assert.match(tag, /width="800" height="600"/);
  }
});
