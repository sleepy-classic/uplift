// Uplift — piece 60: build and upgrade image attributes stay honest, fast and
// never alter a customer's image bytes or invent resized variants.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createSite, PAGE_FILES } from "../shared/build.js";
import { buildUpgradeReport } from "../shared/upgrade.js";
import { normalizeImagesHtml, readImageDimensions } from "../shared/template-fixes.js";

const png = (width, height) => Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52,
  (width >>> 24) & 255, (width >>> 16) & 255, (width >>> 8) & 255, width & 255,
  (height >>> 24) & 255, (height >>> 16) & 255, (height >>> 8) & 255, height & 255,
]);

const jpeg = (width, height) => Uint8Array.from([
  0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0xff, 0xc0, 0, 0x11, 0x08,
  (height >>> 8) & 255, height & 255,
  (width >>> 8) & 255, width & 255,
  0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0,
]);

const base = "https://baeckerei.example/";
const tagFor = (html, src) => {
  const tag = [...html.matchAll(/<img\b[^>]*>/gi)].map((match) => match[0]).find((item) => item.includes(`src="${src}"`));
  assert.ok(tag, `missing image ${src}`);
  return tag;
};
const countHigh = (html) => (html.match(/<img\b[^>]*\bfetchpriority="high"[^>]*>/gi) || []).length;

test("PNG and JPEG dimensions come from real header bytes", () => {
  assert.deepEqual(readImageDimensions(png(1200, 800)), { width: 1200, height: 800 });
  assert.deepEqual(readImageDimensions(jpeg(960, 540)), { width: 960, height: 540 });
});

test("only below-fold images are lazy and exactly one photo hero is high priority", () => {
  const html = `<!doctype html><html><head><title>Bakery</title></head><body>
<header><img class="brand-logo" src="/logo.svg" alt="Logo" width="160" height="50"></header>
<section class="hero"><img src="/hero.jpg" alt="Fresh bread"></section>
<main><img src="/gallery.jpg" alt="Counter"><img src="/sized.jpg" alt="Sized" width="640" height="480"></main>
</body></html>`;
  const dims = new Map([["/hero.jpg", { width: 1600, height: 900 }], ["/gallery.jpg", { width: 800, height: 600 }]]);
  const report = {};
  const out = normalizeImagesHtml(html, { baseUrl: base, dimensions: dims, report });
  const hero = tagFor(out, "/hero.jpg");
  assert.match(hero, /width="1600" height="900"/);
  assert.match(hero, /decoding="async"/);
  assert.match(hero, /loading="eager"/);
  assert.match(hero, /fetchpriority="high"/);
  assert.doesNotMatch(hero, /loading="lazy"/);
  const gallery = tagFor(out, "/gallery.jpg");
  assert.match(gallery, /width="800" height="600"/);
  assert.match(gallery, /loading="lazy"/);
  assert.match(gallery, /decoding="async"/);
  assert.doesNotMatch(gallery, /fetchpriority="high"/);
  assert.equal(countHigh(out), 1, "exactly one high-priority image");
  assert.equal((out.match(/loading="lazy"/g) || []).length, 1, "lazy only below the fold");
  assert.match(tagFor(out, "/logo.svg"), /^<img class="brand-logo" src="\/logo\.svg" alt="Logo" width="160" height="50">$/);
  assert.match(tagFor(out, "/sized.jpg"), /^<img src="\/sized\.jpg" alt="Sized" width="640" height="480">$/);
  assert.equal(report.highPriority, 1);
  assert.equal(report.skippedReasons.svg, 1);
  assert.equal(report.skippedReasons["already-sized"], 1);
});

test("SVG logos, icons and already-sized images stay untouched", () => {
  const html = `<!doctype html><html><body>
<header><img class="logo" src="/logo.svg" alt="Logo"></header>
<main>
<img class="icon" src="/icons/menu.png" alt="Menu">
<img src="/photo.jpg" alt="Photo" width="800" height="600">
<section class="hero"><img src="/hero.jpg" alt="Hero"></section>
<img src="/below.jpg" alt="Below">
</main></body></html>`;
  const dims = new Map([["/hero.jpg", { width: 1200, height: 800 }], ["/below.jpg", { width: 320, height: 240 }]]);
  const report = {};
  const out = normalizeImagesHtml(html, { dimensions: dims, report });
  assert.ok(out.includes('<img class="logo" src="/logo.svg" alt="Logo">'));
  assert.ok(out.includes('<img class="icon" src="/icons/menu.png" alt="Menu">'));
  assert.ok(out.includes('<img src="/photo.jpg" alt="Photo" width="800" height="600">'));
  assert.match(tagFor(out, "/hero.jpg"), /width="1200" height="800" loading="eager" fetchpriority="high" decoding="async"|width="1200" height="800".*decoding="async"/);
  assert.match(tagFor(out, "/below.jpg"), /loading="lazy"/);
  assert.match(tagFor(out, "/below.jpg"), /decoding="async"/);
  assert.equal(countHigh(out), 1);
  assert.equal(report.skippedReasons.svg, 1);
  assert.equal(report.skippedReasons["logo-or-icon"], 1);
  assert.equal(report.skippedReasons["already-sized"], 1);
  assert.doesNotMatch(out, /\bsrcset=|\bsizes=/i, "normalize never invents srcset or sizes");
});

test("real resized copies keep honest srcset and sizes, and no variants are invented", () => {
  const source = `<!doctype html><html lang="en"><head><title>A bakery in Leeds</title>
<meta name="description" content="Fresh bread and pastries baked every morning in Leeds."></head><body>
<header><img src="/logo.png" alt="Bakery logo" width="120" height="40"></header>
<main><h1>Bloom Bakery</h1><p>Fresh bread every day in Leeds.</p>
<img src="/hero.jpg" alt="Fresh bread" width="1200" height="800"
  srcset="/hero-600.jpg 600w, /hero-1200.jpg 1200w" sizes="(max-width: 700px) 100vw, 60vw">
<img src="/counter.jpg" alt="Counter" width="800" height="600">
</main></body></html>`;
  const report = buildUpgradeReport({ html: source, url: base });
  const hero = tagFor(report.html, `${base}hero.jpg`);
  assert.match(hero, /srcset="https:\/\/baeckerei\.example\/hero-600\.jpg 600w, https:\/\/baeckerei\.example\/hero-1200\.jpg 1200w"/);
  assert.match(hero, /sizes="\(max-width: 700px\) 100vw, 60vw"/);
  assert.match(hero, /fetchpriority="high"/);
  assert.match(hero, /decoding="async"/);
  const counter = tagFor(report.html, `${base}counter.jpg`);
  assert.doesNotMatch(counter, /\bsrcset=|\bsizes=/i);
  assert.match(counter, /loading="lazy"/);
  assert.equal(countHigh(report.html), 1);
});

test("a broken upload is skipped without failing the build and keeps the file bytes", () => {
  const broken = Buffer.from([1, 2, 3, 4]).toString("base64");
  const site = createSite({
    brief: "a bakery in Leipzig, dark bread",
    style: "brand",
    language: "en",
    image: { name: "broken.png", type: "image/png", data: broken },
  });
  for (const file of PAGE_FILES) {
    const html = site.files[file];
    const img = html.match(/<img\b[^>]*>/i)?.[0] || "";
    assert.doesNotMatch(img, /\swidth="/i, `${file}: no guessed width`);
    assert.doesNotMatch(img, /\sheight="/i, `${file}: no guessed height`);
    assert.match(img, /decoding="async"/);
  }
  assert.equal(site.files["assets/upload.png"], broken, "customer upload bytes stay identical");
  assert.ok(site.imageReport.unreadable >= 1, "unreadable image is counted");
  assert.deepEqual(site.imageReport.unreadableImages.length, site.imageReport.unreadable);
});

test("the builder keeps upload bytes identical and reports fixed image counts", () => {
  const bytes = Buffer.from(png(1440, 960));
  const site = createSite({
    brief: "a bakery in Leipzig, dark bread",
    style: "brand",
    language: "en",
    image: { name: "bread.png", type: "image/png", data: bytes.toString("base64") },
  });
  assert.equal(createHash("sha256").update(Buffer.from(site.files["assets/upload.png"], "base64")).digest("hex"), createHash("sha256").update(bytes).digest("hex"));
  assert.equal(site.imageReport.fixed, PAGE_FILES.length);
  assert.equal(site.imageReport.highPriority, PAGE_FILES.length);
  for (const file of PAGE_FILES) {
    const html = site.files[file];
    const img = html.match(/<img\b[^>]*>/i)?.[0] || "";
    assert.match(img, /width="1440" height="960"/);
    assert.match(img, /loading="eager"/);
    assert.match(img, /fetchpriority="high"/);
    assert.match(img, /decoding="async"/);
    assert.doesNotMatch(html, /\bsrcset=|\bsizes=/i, `${file}: no invented srcset`);
  }
});
