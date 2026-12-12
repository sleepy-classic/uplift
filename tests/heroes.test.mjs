// Uplift — the gold glass pictures. Two widths per picture, all under 180 KB,
// empty alt text, lazy loading off the home hero, and motion that stops.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const docs = path.join(root, "docs");
const names = ["hero", "gastronomie", "handwerk", "friseur", "praxis", "shop"];

function webpSize(buffer) {
  assert.equal(buffer.toString("ascii", 0, 4), "RIFF");
  assert.equal(buffer.toString("ascii", 8, 12), "WEBP");
  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const type = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const data = offset + 8;
    if (type === "VP8X") {
      return { width: buffer.readUIntLE(data + 4, 3) + 1, height: buffer.readUIntLE(data + 7, 3) + 1 };
    }
    if (type === "VP8 ") {
      const start = buffer.indexOf(Buffer.from([0x9d, 0x01, 0x2a]), data);
      assert.ok(start > data && start < data + 12, "VP8 start code");
      return { width: buffer.readUInt16LE(start + 3) & 0x3fff, height: buffer.readUInt16LE(start + 5) & 0x3fff };
    }
    if (type === "VP8L") {
      const bits = buffer.readUInt32LE(data + 1);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    offset = data + size + (size % 2);
  }
  throw new Error("no WebP frame");
}

test("every picture has a 1600 px and an 800 px WebP under 180 KB", async () => {
  for (const name of names) {
    for (const width of [1600, 800]) {
      const file = path.join(docs, "assets/img/heroes", `${name}-${width}.webp`);
      const buffer = await readFile(file);
      assert.ok(buffer.byteLength <= 180 * 1024, `${name}-${width} is ${buffer.byteLength} bytes`);
      const size = webpSize(buffer);
      assert.equal(size.width, width, `${name}-${width} width`);
      assert.ok(size.height > 0);
    }
  }
});

test("the home page loads one hero picture and keeps its picture weight low", async () => {
  const html = await readFile(path.join(docs, "index.html"), "utf8");
  const small = (await readFile(path.join(docs, "assets/img/heroes/hero-800.webp"))).byteLength;
  const large = (await readFile(path.join(docs, "assets/img/heroes/hero-1600.webp"))).byteLength;
  assert.ok(small + large < 500 * 1024, "home picture weight");
  assert.match(html, /<link rel="preload" as="image"[^>]*hero-1600\.webp/);
  assert.match(html, /class="hero hero--photo"/);
  assert.match(html, /<source media="\(max-width: 719px\)" srcset="assets\/img\/heroes\/hero-800\.webp">/);
  assert.match(html, /<img src="assets\/img\/heroes\/hero-1600\.webp" alt="" width="1600" height="864" fetchpriority="high"/);
  assert.doesNotMatch(html, /hero-1600\.webp"[^>]*loading="lazy"/);
});

test("each category page has its own picture, lazy and decorative", async () => {
  for (const name of names.filter((item) => item !== "hero")) {
    const html = await readFile(path.join(docs, "for", name, "index.html"), "utf8");
    assert.match(html, new RegExp(`srcset="/assets/img/heroes/${name}-800\\.webp"`), name);
    assert.match(html, new RegExp(`src="/assets/img/heroes/${name}-1600\\.webp" alt="" width="1600" height="1189" loading="lazy" fetchpriority="low"`), name);
    assert.match(html, /class="for-hero__media" aria-hidden="true"/);
    assert.match(html, /class="for-hero__ink"/);
  }
});

test("the AI page and the builder use a smaller hero band", async () => {
  const ai = await readFile(path.join(docs, "ai/index.html"), "utf8");
  const build = await readFile(path.join(docs, "build.html"), "utf8");
  for (const html of [ai, build]) {
    assert.match(html, /<figure class="photo-band" aria-hidden="true">/);
    assert.match(html, /hero-800\.webp/);
    assert.match(html, /hero-1600\.webp" alt="" width="1600" height="864" loading="lazy"/);
  }
});

test("the hero does not grow past the screen and the motion is small", async () => {
  const css = await readFile(path.join(docs, "assets/css/uplift.css"), "utf8");
  const forCss = await readFile(path.join(docs, "assets/css/for.css"), "utf8");
  assert.match(css, /\.hero--photo \{[\s\S]*?max-height: 100svh/);
  assert.match(forCss, /\.for-hero \{[\s\S]*?max-height: 100svh/);
  assert.match(css, /min\(calc\(var\(--sy, 0\) \* 0\.1px\), 40px\)/);
  assert.match(forCss, /min\(calc\(var\(--sy, 0\) \* 0\.1px\), 40px\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.hero__media img/);
  assert.match(forCss, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.for-hero__media img/);
});
