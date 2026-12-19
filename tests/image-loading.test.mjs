// Uplift — images load fast: the hero first, everything else lazily, and every
// known picture carries real width and height so the page does not jump.
import test from "node:test";
import assert from "node:assert/strict";
import {
  fetchImageDimensions,
  fixTemplateHtml,
  fixTemplateHtmlAsync,
  generatedBasics,
  normalizeImagesHtml,
  readImageDimensions,
} from "../shared/template-fixes.js";
import { buildUpgradeReport } from "../shared/upgrade.js";
import { extractFacts, sanitizeAiPage } from "../shared/ai.js";
import { createSite } from "../shared/build.js";

const png = (width, height) => Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52,
  (width >>> 24) & 255, (width >>> 16) & 255, (width >>> 8) & 255, width & 255,
  (height >>> 24) & 255, (height >>> 16) & 255, (height >>> 8) & 255, height & 255,
]);

const gif = (width, height) => Uint8Array.from([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61,
  width & 255, (width >>> 8) & 255,
  height & 255, (height >>> 8) & 255,
  0, 0, 0,
]);

const jpeg = (width, height) => Uint8Array.from([
  0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0xff, 0xc0, 0, 0x11, 0x08,
  (height >>> 8) & 255, height & 255,
  (width >>> 8) & 255, width & 255,
  0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0,
]);

const webpVp8x = (width, height) => {
  const w = width - 1;
  const h = height - 1;
  return Uint8Array.from([
    82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 88,
    10, 0, 0, 0, 0, 0, 0, 0,
    w & 255, (w >>> 8) & 255, (w >>> 16) & 255,
    h & 255, (h >>> 8) & 255, (h >>> 16) & 255,
  ]);
};

const base = "https://baeckerei.example/";

test("PNG, JPEG, WebP and GIF dimensions come from headers only", () => {
  assert.deepEqual(readImageDimensions(png(800, 600)), { width: 800, height: 600 });
  assert.deepEqual(readImageDimensions(jpeg(1200, 800)), { width: 1200, height: 800 });
  assert.deepEqual(readImageDimensions(gif(320, 240)), { width: 320, height: 240 });
  assert.deepEqual(readImageDimensions(webpVp8x(480, 360)), { width: 480, height: 360 });
  assert.deepEqual(readImageDimensions({ type: "Buffer", data: [] }) || readImageDimensions(new Uint8Array([1, 2, 3])), null);
});

test("the hero becomes eager and high priority, other images lazy and async", () => {
  const html = `<!doctype html><html><head><title>Test</title></head><body>
<header><img class="logo" src="/logo.png" alt="Logo"></header>
<section class="hero"><img class="hero-img" src="/hero.jpg" alt="Bread" loading="lazy" decoding="async"></section>
<main><img src="/a.jpg" alt="A" loading="eager" decoding="sync"><img src="/b.jpg" alt="B"></main>
</body></html>`;
  const dims = new Map([
    [`${base}logo.png`, { width: 180, height: 60 }],
    [`${base}hero.jpg`, { width: 1200, height: 800 }],
    [`${base}a.jpg`, { width: 800, height: 600 }],
    [`${base}b.jpg`, { width: 640, height: 480 }],
  ]);
  const out = normalizeImagesHtml(html, { baseUrl: base, dimensions: dims });
  const hero = out.match(/<img[^>]*hero\.jpg[^>]*>/)[0];
  assert.match(hero, /loading="eager"/);
  assert.match(hero, /fetchpriority="high"/);
  assert.match(hero, /decoding="async"/);
  assert.match(hero, /width="1200" height="800"/);
  assert.equal((out.match(/fetchpriority="high"/g) || []).length, 1, "exactly one high-priority image");
  const logo = out.match(/<img[^>]*logo\.png[^>]*>/)[0];
  assert.match(logo, /class="logo" src="\/logo\.png" alt="Logo"/);
  assert.doesNotMatch(logo, /loading=|decoding=|width=|height=/);
  const eager = out.match(/<img[^>]*a\.jpg[^>]*>/)[0];
  assert.match(eager, /loading="eager"/, "a customer's eager image stays eager");
  assert.match(eager, /decoding="async"/);
  assert.match(eager, /width="800" height="600"/);
  const b = out.match(/<img[^>]*b\.jpg[^>]*>/)[0];
  assert.match(b, /loading="lazy"/);
  assert.match(b, /decoding="async"/);
  assert.match(b, /width="640" height="480"/);
  assert.match(out, /img\{max-width:100%;height:auto\}/);
});

test("without a marked hero the first large content image wins", () => {
  const html = `<!doctype html><html><head></head><body>
<header><img src="/logo.png" alt="Logo"></header>
<main><img src="/small.png" alt="Small"><img src="/big.jpg" alt="Big"></main>
</body></html>`;
  const dims = new Map([
    [`${base}logo.png`, { width: 100, height: 40 }],
    [`${base}small.png`, { width: 100, height: 100 }],
    [`${base}big.jpg`, { width: 800, height: 600 }],
  ]);
  const out = normalizeImagesHtml(html, { baseUrl: base, dimensions: dims });
  const big = out.match(/<img[^>]*big\.jpg[^>]*>/)[0];
  assert.match(big, /loading="eager"/);
  assert.match(big, /fetchpriority="high"/);
  assert.match(big, /decoding="async"/);
  assert.match(big, /width="800" height="600"/);
  const small = out.match(/<img[^>]*small\.png[^>]*>/)[0];
  assert.match(small, /loading="lazy"/);
  assert.match(small, /decoding="async"/);
  assert.match(small, /width="100" height="100"/);
  assert.match(out.match(/<img[^>]*logo\.png[^>]*>/)[0], /class="logo"|src="\/logo\.png" alt="Logo"/);
  assert.equal((out.match(/fetchpriority="high"/g) || []).length, 1);
});

test("SVG logos and already-sized gallery images stay untouched", () => {
  const html = `<!doctype html><html><head><title>Shop</title></head><body>
<header><img class="brand-logo" src="/logo.svg" alt="Logo" width="180" height="60" decoding="async"></header>
<main><h1>Shop</h1><div class="gallery"><img src="/bread.jpg" alt="Bread" width="800" height="600" loading="lazy" decoding="async" data-gallery-img><img src="/shop.jpg" alt="Shop" width="800" height="600" loading="lazy" decoding="async" data-gallery-img></div></main>
</body></html>`;
  const out = normalizeImagesHtml(html);
  const tags = [...html.matchAll(/<img\b[^>]*>/gi)].map((match) => match[0]);
  for (const tag of tags) assert.ok(out.includes(tag), `image stays untouched: ${tag}`);
  assert.doesNotMatch(out, /fetchpriority="high"/, "an SVG logo is not a photo hero");
});

test("a CSS background hero is left alone and reported as cannot-tell", () => {
  const html = `<!doctype html><html><head><style>.hero{background-image:url('/hero.jpg');min-height:70vh}</style></head><body>
<section class="hero"></section><main><img src="/gallery.jpg" alt="Gallery"></main>
</body></html>`;
  const report = {};
  const dims = new Map([[`${base}gallery.jpg`, { width: 800, height: 600 }]]);
  const out = normalizeImagesHtml(html, { baseUrl: base, dimensions: dims, report });
  assert.match(out, /\.hero\{background-image:url\('\/hero\.jpg'\);min-height:70vh\}/, "the CSS hero is unchanged");
  assert.match(out, /<section class="hero"><\/section>/, "no hack is injected into the hero");
  assert.doesNotMatch(out, /preload/);
  assert.doesNotMatch(out, /fetchpriority="high"/);
  const gallery = out.match(/<img[^>]*gallery\.jpg[^>]*>/)[0];
  assert.match(gallery, /loading="lazy"/);
  assert.match(gallery, /decoding="async"/);
  assert.match(gallery, /width="800" height="600"/);
  assert.equal(report.cssBackgroundHero, true);
  const check = generatedBasics(out).checks.find((item) => item.id === "hero-image");
  assert.equal(check.status, "cannot-tell");
});

test("dimensions are fetched within a short budget and cached by URL", async () => {
  let calls = 0;
  const fetchImpl = async (url) => {
    calls += 1;
    const bytes = url.includes("hero") ? jpeg(800, 600) : png(320, 180);
    return new Response(bytes, { status: 200, headers: { "content-type": "image/jpeg" } });
  };
  const cache = new Map();
  const first = await fetchImageDimensions(["hero.jpg", "logo.png"], { base, fetchImpl, cache });
  assert.deepEqual(first.get("hero.jpg"), { width: 800, height: 600 });
  assert.deepEqual(first.get("logo.png"), { width: 320, height: 180 });
  assert.equal(calls, 2);
  const second = await fetchImageDimensions(["hero.jpg"], { base, fetchImpl, cache });
  assert.deepEqual(second.get("hero.jpg"), { width: 800, height: 600 });
  assert.equal(calls, 2, "the second lookup comes from the per-build cache");

  const started = Date.now();
  const hanging = await fetchImageDimensions([`${base}slow.jpg`], {
    base,
    fetchImpl: () => new Promise(() => {}),
    timeoutMs: 40,
    budgetMs: 80,
  });
  assert.equal(hanging.size, 0);
  assert.ok(Date.now() - started < 500, "a slow image never blocks the build");
});

test("AI pages get hero priority, lazy images and real dimensions from fetched bytes", async () => {
  const source = `<!doctype html><html lang="en"><head><title>Bloom Bakery</title></head><body>
<header><img src="/logo.png" alt="Bloom Bakery Logo" width="100" height="40"></header>
<main><h1>Bloom Bakery</h1><p>Fresh bread every day in Leeds.</p>
<section class="hero"><img src="/hero.jpg" alt="Fresh bread" loading="lazy" decoding="async"></section>
<img src="/gallery.gif" alt="Our counter"><a href="/contact">Contact</a></main></body></html>`;
  const facts = extractFacts(source, base, base);
  const fetched = new Map([
    [`${base}logo.png`, { width: 100, height: 40 }],
    [`${base}hero.jpg`, { width: 800, height: 600 }],
    [`${base}gallery.gif`, { width: 320, height: 240 }],
  ]);
  const raw = source.replace("/hero.jpg", `${base}hero.jpg`).replace("/gallery.gif", `${base}gallery.gif`).replace("/logo.png", `${base}logo.png`).replace('loading="lazy" decoding="async"', "");
  const page = sanitizeAiPage(raw, facts, { imageDimensions: fetched, baseUrl: base });
  const hero = page.match(/<img[^>]*hero\.jpg[^>]*>/)[0];
  assert.match(hero, /loading="eager"/);
  assert.match(hero, /fetchpriority="high"/);
  assert.match(hero, /decoding="async"/);
  assert.match(hero, /width="800" height="600"/);
  const gallery = page.match(/<img[^>]*gallery\.gif[^>]*>/)[0];
  assert.match(gallery, /loading="lazy"/);
  assert.match(gallery, /decoding="async"/);
  assert.match(gallery, /width="320" height="240"/);
  const logo = page.match(/<img[^>]*logo\.png[^>]*>/)[0];
  assert.match(logo, /width="100" height="40"/);
  assert.doesNotMatch(logo, /loading="lazy"/);
});

test("fixed templates keep image attributes, add sizes and CSS, and fetch async", async () => {
  const source = `<!doctype html><html><head><style>.hero img{display:block}</style></head><body>
<header><img class="logo" src="/logo.png" alt="Logo" width="100" height="40"></header>
<section class="hero"><img src="/hero.jpg" alt="Hero" loading="lazy" decoding="async"></section>
<main><img src="/gallery.png" alt="Gallery"></main></body></html>`;
  const fetchImpl = async (url) => new Response(url.includes("hero") ? jpeg(800, 600) : png(300, 200), { status: 200 });
  const fixed = await fixTemplateHtmlAsync(source, { baseUrl: base, fetchImpl });
  const hero = fixed.html.match(/<img[^>]*hero\.jpg[^>]*>/)[0];
  assert.match(hero, /loading="eager"/);
  assert.match(hero, /fetchpriority="high"/);
  assert.match(hero, /decoding="async"/);
  assert.match(hero, /width="800" height="600"/);
  const gallery = fixed.html.match(/<img[^>]*gallery\.png[^>]*>/)[0];
  assert.match(gallery, /loading="lazy"/);
  assert.match(gallery, /decoding="async"/);
  assert.match(gallery, /width="300" height="200"/);
  assert.match(fixed.html, /img,svg,video\{max-width:100%;height:auto\}/);
  const sync = fixTemplateHtml(source);
  assert.match(sync.html.match(/<img[^>]*hero\.jpg[^>]*>/)[0], /loading="eager"/);
  assert.match(sync.html.match(/<img[^>]*hero\.jpg[^>]*>/)[0], /fetchpriority="high"/);
});

test("the builder writes uploaded image dimensions and hero attributes", () => {
  const site = createSite({
    brief: "a bakery in Leipzig, dark bread",
    style: "brand",
    language: "en",
    image: { name: "bread.png", type: "image/png", data: Buffer.from(png(1200, 800)).toString("base64") },
  });
  const page = site.files["index.html"];
  const img = page.match(/<img[^>]*assets\/upload\.png[^>]*>/)[0];
  assert.match(img, /loading="eager"/);
  assert.match(img, /fetchpriority="high"/);
  assert.match(img, /width="1200" height="800"/);
  assert.match(img, /decoding="async"/);
  assert.equal((page.match(/fetchpriority="high"/g) || []).length, 1);
});

test("the upgrade report carries the hero check without changing scores", () => {
  const source = `<!doctype html><html lang="en"><head><title>Bloom Bakery</title></head><body>
<header><img src="/logo.png" alt="Logo" width="100" height="40"></header>
<main><h1>Bloom Bakery</h1><p>Fresh bread every day in Leeds.</p><img src="/hero.jpg" alt="Fresh bread" width="800" height="600"></main></body></html>`;
  const report = buildUpgradeReport({
    html: source,
    url: base,
    imageDimensions: new Map([[`${base}hero.jpg`, { width: 800, height: 600 }]]),
  });
  const check = report.basics.checks.find((item) => item.id === "hero-image");
  assert.equal(check.status, "pass");
  assert.equal(report.basics.certified, false);
});
