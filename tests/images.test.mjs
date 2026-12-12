// Uplift — pictures on generated pages: choose a real content image, keep
// logos whole, use absolute sources and dimensions, and never crop a logo.
import test from "node:test";
import assert from "node:assert/strict";
import { buildUpgradeReport, extractPage } from "../shared/upgrade.js";
import { chooseHeroImage } from "../shared/page.js";

const BASE = "https://shop.example/";
const SOURCE = `<!doctype html><html lang="en"><head>
<title>A workshop with a long enough title</title>
<meta name="description" content="A small workshop in the old town, with a team and a shop full of useful things.">
<meta property="og:image" content="https://cdn.example/hero.jpg">
<meta property="og:image:width" content="1600">
<meta property="og:image:height" content="900">
<meta property="og:image:alt" content="The workshop team at the bench">
</head><body>
<h1>We make useful things</h1>
<p>We repair and build furniture in the old town, for people who want things to last.</p>
<img class="site-logo" src="/logo.png" alt="Workshop logo" width="120" height="40">
<img src="/tiny.jpg" alt="Tiny decoration" width="180" height="120">
<img src="/hero.svg" alt="A drawing" width="1800" height="900">
<img src="/content.jpg" alt="A workbench with tools" width="1200" height="800"
  srcset="/content-600.jpg 600w, /content-1200.jpg 1200w" sizes="(max-width: 700px) 100vw, 60vw">
<a href="/contact">Contact us</a>
</body></html>`;

test("the og:image is the hero, with real dimensions and no logo crop", () => {
  const page = extractPage(SOURCE, BASE);
  const report = buildUpgradeReport({ html: SOURCE, url: BASE });
  const hero = report.html.match(/<div class="hero-art[\s\S]*?<\/div>/)?.[0] || "";
  assert.match(hero, /src="https:\/\/cdn\.example\/hero\.jpg"/);
  assert.match(hero, /width="1600"/);
  assert.match(hero, /height="900"/);
  assert.match(hero, /fetchpriority="high"/);
  assert.match(hero, /loading="eager"/);
  assert.doesNotMatch(hero, /logo\.png|hero\.svg|tiny\.jpg/);
  assert.match(report.html, /object-position:center 22%/);
  assert.equal(page.ogImage.width, 1600);
});

test("an og:image without declared dimensions still wins over a large content image", () => {
  const page = extractPage(`<html lang="en"><head><title>A page with a chosen social image</title>
    <meta property="og:image" content="https://cdn.example/social.jpg">
    </head><body><h1>Our shop</h1><p>Some text long enough to make a real page for the visitor.</p>
    <img src="/workshop.jpg" alt="Workshop" width="1200" height="800"></body></html>`, BASE);
  assert.equal(chooseHeroImage(page.images, page.ogImage)?.src, "https://cdn.example/social.jpg");
});

test("the gallery keeps one aspect ratio, lazy loading and the original alt", () => {
  const report = buildUpgradeReport({ html: SOURCE, url: BASE });
  const gallery = report.html.match(/<div class="gallery"[^>]*data-gallery-track[^>]*>[\s\S]*?<\/div>/)?.[0] || "";
  assert.match(gallery, /content\.jpg/);
  assert.match(gallery, /content-1200\.jpg 1200w/);
  assert.match(gallery, /A workbench with tools/);
  assert.match(gallery, /loading="lazy"/);
  assert.match(gallery, /width="1200"/);
  assert.match(gallery, /height="800"/);
  assert.match(report.html, /aspect-ratio:4\/3/);
});

test("a tiny image, a logo and an SVG are never chosen for the hero", () => {
  const page = extractPage(`<html lang="en"><head><title>A very small page title</title></head><body>
    <h1>Small page</h1><p>Some text long enough to make a real page for the visitor.</p>
    <img src="/logo.png" alt="logo" width="80" height="30">
    <img src="/tiny.jpg" alt="tiny" width="200" height="100">
    <img src="/drawing.svg" alt="drawing" width="1200" height="600">
  </body></html>`, BASE);
  assert.equal(chooseHeroImage(page.images, page.ogImage), null);
  const report = buildUpgradeReport({ html: `<html lang="en"><body><h1>Small page</h1><p>Some text long enough to make a real page for the visitor.</p><img src="/logo.png" alt="logo" width="80" height="30"></body></html>`, url: BASE });
  assert.doesNotMatch(report.html, /<img[^>]+data-hero-img/);
  assert.match(report.html, /class="hero-art"/);
});

test("a transparent PNG is skipped but a large content image is still found", () => {
  const page = extractPage(`<html lang="en"><head><title>A page with pictures</title></head><body>
    <h1>Pictures</h1><p>Some text long enough to make a real page for the visitor here.</p>
    <img src="/hero-transparent.png" alt="transparent hero" width="1600" height="900">
    <img src="/workshop.jpg" alt="Workshop" width="1200" height="800">
  </body></html>`, BASE);
  const chosen = chooseHeroImage(page.images, page.ogImage);
  assert.equal(chosen?.src, "https://shop.example/workshop.jpg");
});
