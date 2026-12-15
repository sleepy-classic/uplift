// Uplift — the share picture. A pasted link shows the card of that page, never
// a grey box and never a broken path.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const docs = path.join(root, "docs");

async function pages(dir = docs) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await pages(full)));
    else if (entry.name.endsWith(".html")) found.push(full);
  }
  return found;
}

function pngSize(buffer) {
  // The width and height sit in the first block of a PNG.
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const all = await pages();

test("every page announces a card with an absolute URL and its size", async () => {
  const problems = [];
  for (const file of all) {
    const html = await readFile(file, "utf8");
    const name = path.relative(root, file);
    const image = /property="og:image"\s+content="([^"]+)"/.exec(html)?.[1];
    if (!image) {
      problems.push(`${name}: no og:image`);
      continue;
    }
    if (!/^https:\/\//.test(image)) problems.push(`${name}: og:image is not absolute (${image})`);
    if (!/property="og:image:width"\s+content="1200"/.test(html)) problems.push(`${name}: width is not 1200`);
    if (!/property="og:image:height"\s+content="630"/.test(html)) problems.push(`${name}: height is not 630`);
    if (!/property="og:image:alt"\s+content="[^"]+"/.test(html)) problems.push(`${name}: no alt text`);
    if (!/name="twitter:card"\s+content="summary_large_image"/.test(html)) problems.push(`${name}: no large twitter card`);
  }
  assert.deepEqual(problems, []);
});

test("each card named in the head is a real PNG of the right size", async () => {
  for (const file of all) {
    const html = await readFile(file, "utf8");
    const image = /property="og:image"\s+content="([^"]+)"/.exec(html)?.[1] || "";
    const url = new URL(image.replaceAll("&amp;", "&"));
    if (url.pathname.startsWith("/card")) continue; // drawn per result at the edge
    const local = path.join(docs, url.pathname.replace(/^\//, ""));
    const png = await readFile(local).catch(() => null);
    assert.ok(png, `${path.relative(root, file)}: ${url.pathname} is not there`);
    const size = pngSize(png);
    assert.equal(size.width, 1200, `${url.pathname} width`);
    assert.equal(size.height, 630, `${url.pathname} height`);
  }
});

test("the named pages carry their own card, drawn and small", async () => {
  const own = {
    "index.html": "home.png",
    "pricing.html": "pricing.png",
    "bot.html": "bot.png",
    "account.html": "account.png",
    "build.html": "build.png",
    "for/gastronomie/index.html": "for-gastronomie.png",
    "for/handwerk/index.html": "for-handwerk.png",
    "for/friseur/index.html": "for-friseur.png",
    "for/praxis/index.html": "for-praxis.png",
    "for/shop/index.html": "for-shop.png",
  };
  for (const [page, card] of Object.entries(own)) {
    const html = await readFile(path.join(docs, page), "utf8");
    assert.match(html, new RegExp(`og:image" content="https://[^"]+/assets/og/${card.replace(".", "\\.")}"`), page);
    const png = await readFile(path.join(docs, "assets/og", card));
    assert.ok(png.length > 20 * 1024 && png.length < 300 * 1024, `${card} is ${png.length} bytes`);
  }
});

test("the card script takes its words from the page list", async () => {
  const script = await readFile(path.join(root, "scripts/make-og.mjs"), "utf8");
  for (const word of ["satori", "@resvg/resvg-js", "fraunces.ttf", "manrope.ttf"]) {
    assert.ok(script.includes(word), `the card build needs ${word}`);
  }
  assert.match(script, /width: "1200px"/);
  assert.match(script, /height: "630px"/);
});
