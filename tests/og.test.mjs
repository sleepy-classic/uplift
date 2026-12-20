// Uplift — the share picture. Each page family carries one real 1200x630 PNG
// and a complete share block, with no relative image URL and no empty alt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const docs = path.join(root, "docs");
const ORIGIN = "https://uplift-nro00c.freebuff.site";
const GENERATED = ["demo/", "demos/", "example/", "preview/", "showcase/", "p17/"];

const FAMILY = {
  "index.html": "home.png",
  "pricing.html": "pricing.png",
  "build.html": "build.png",
  "best.html": "best.png",
  "404.html": "fallback.png",
  "result.html": "fallback.png",
};
const IMAGES = {
  "home.png": "Paste your site. Get a better one.",
  "pricing.png": "Free to look. 19 EUR to keep.",
  "build.png": "A new site from one line.",
  "best.png": "Demo pages, scored by rules.",
  "fallback.png": "A better page from your words.",
};

async function pages(dir = docs) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await pages(full)));
    else if (entry.name.endsWith(".html")) found.push(full);
  }
  return found;
}

function headOf(html) {
  return /<head[\s\S]*?<\/head>/i.exec(html)?.[0] || "";
}

function pngSize(buffer) {
  // The width and height sit in the first block of a PNG.
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function decode(value) {
  return String(value ?? "")
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function attr(tag, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag);
  return decode(match?.[1] ?? match?.[2] ?? "");
}

function tags(html, kind) {
  return [...String(html).matchAll(kind === "link" ? /<link\b[^>]*>/gi : /<meta\b[^>]*>/gi)].map((match) => match[0]);
}

function metas(head, attrName, key) {
  return tags(head, "meta")
    .filter((tag) => attr(tag, attrName).toLowerCase() === key.toLowerCase())
    .map((tag) => attr(tag, "content"));
}

const all = await pages();
const owner = all.filter((file) => !GENERATED.some((prefix) => path.relative(docs, file).replaceAll("\\", "/").startsWith(prefix)));

test("every page announces an absolute image with real 1200x630 dimensions", async () => {
  const problems = [];
  for (const file of all) {
    const html = await readFile(file, "utf8");
    const head = headOf(html);
    const name = path.relative(root, file);
    const image = metas(head, "property", "og:image")[0] || "";
    if (!image) {
      problems.push(`${name}: no og:image`);
      continue;
    }
    if (!/^https:\/\//.test(image)) problems.push(`${name}: og:image is not absolute (${image})`);
    if (metas(head, "property", "og:image:width")[0] !== "1200") problems.push(`${name}: width is not 1200`);
    if (metas(head, "property", "og:image:height")[0] !== "630") problems.push(`${name}: height is not 630`);
    if (!metas(head, "property", "og:image:alt")[0]?.trim()) problems.push(`${name}: no alt text`);
    if (!/^summary(?:_large_image)?$/.test(metas(head, "name", "twitter:card")[0] || "")) problems.push(`${name}: no twitter card`);
  }
  assert.deepEqual(problems, []);
});

test("each family page has the full share block and the family PNG", async () => {
  for (const [page, image] of Object.entries(FAMILY)) {
    const html = await readFile(path.join(docs, page), "utf8");
    const head = headOf(html);
    const imageUrl = `${ORIGIN}/assets/og/${image}`;
    for (const [attrName, key, expected] of [
      ["property", "og:type", "website"],
      ["property", "og:site_name", "Uplift"],
      ["property", "og:image", imageUrl],
      ["property", "og:image:width", "1200"],
      ["property", "og:image:height", "630"],
      ["property", "og:image:type", "image/png"],
      ["name", "twitter:card", "summary_large_image"],
      ["name", "twitter:image", imageUrl],
    ]) {
      const found = metas(head, attrName, key);
      assert.equal(found.length, 1, `${page}: one ${key}`);
      assert.equal(found[0], expected, `${page}: ${key}`);
    }
    for (const [attrName, key] of [
      ["property", "og:title"],
      ["property", "og:description"],
      ["property", "og:url"],
      ["property", "og:image:alt"],
      ["name", "twitter:title"],
      ["name", "twitter:description"],
    ]) {
      assert.equal(metas(head, attrName, key).length, 1, `${page}: one ${key}`);
      assert.ok(metas(head, attrName, key)[0].trim(), `${page}: ${key} is not empty`);
    }
    assert.match(metas(head, "property", "og:url")[0], /^https:\/\//, `${page}: absolute og:url`);
    assert.match(metas(head, "property", "og:image")[0], /^https:\/\//, `${page}: absolute image URL`);
    assert.equal(metas(head, "property", "og:title")[0], metas(head, "name", "twitter:title")[0], `${page}: title matches`);
    assert.equal(metas(head, "property", "og:description")[0], metas(head, "name", "twitter:description")[0], `${page}: description matches`);

    const png = await readFile(path.join(docs, "assets/og", image));
    assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], `${image}: real PNG`);
    const size = pngSize(png);
    assert.equal(size.width, Number(metas(head, "property", "og:image:width")[0]), `${page}: PNG width matches the tag`);
    assert.equal(size.height, Number(metas(head, "property", "og:image:height")[0]), `${page}: PNG height matches the tag`);
    assert.ok(png.length < 600 * 1024, `${image}: ${png.length} bytes is under 600 KB`);
    assert.match(metas(head, "property", "og:image:alt")[0], /Uplift share card: .+\./, `${page}: alt is a real sentence`);
  }
});

test("all five family images exist at their exact paths, are PNG and stay under 600 KB", async () => {
  for (const [image, line] of Object.entries(IMAGES)) {
    const file = path.join(docs, "assets/og", image);
    const info = await stat(file);
    const png = await readFile(file);
    assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], `${image}: PNG signature`);
    const size = pngSize(png);
    assert.equal(size.width, 1200, `${image}: width`);
    assert.equal(size.height, 630, `${image}: height`);
    assert.ok(info.size < 600 * 1024, `${image}: ${info.size} bytes`);
    const script = await readFile(path.join(root, "scripts/make-og.mjs"), "utf8");
    assert.ok(script.includes(line), `${image}: generator has the short line`);
  }
});

test("every owner page uses the large card, https image URLs and a non-empty sentence alt", async () => {
  const problems = [];
  for (const file of owner) {
    const rel = path.relative(docs, file).replaceAll("\\", "/");
    const head = headOf(await readFile(file, "utf8"));
    const image = metas(head, "property", "og:image")[0] || "";
    const twitterImage = metas(head, "name", "twitter:image")[0] || "";
    if (!/^https:\/\//.test(image)) problems.push(`${rel}: relative og:image`);
    if (!/^https:\/\//.test(twitterImage)) problems.push(`${rel}: relative twitter:image`);
    if (image !== twitterImage) problems.push(`${rel}: twitter:image differs from og:image`);
    if (metas(head, "name", "twitter:card")[0] !== "summary_large_image") problems.push(`${rel}: card is not summary_large_image`);
    if (metas(head, "property", "og:image:type")[0] !== "image/png") problems.push(`${rel}: no image/png type`);
    if (!metas(head, "property", "og:image:alt")[0]?.trim()) problems.push(`${rel}: empty alt`);
    const local = path.join(docs, new URL(image).pathname.replace(/^\//, ""));
    const exists = await stat(local).then(() => true, () => false);
    if (!exists) problems.push(`${rel}: ${image} is not at the named path`);
  }
  assert.deepEqual(problems, []);
});

test("the generator uses the committed HTML template and Playwright Chromium, not SVG", async () => {
  const script = await readFile(path.join(root, "scripts/make-og.mjs"), "utf8");
  const template = await readFile(path.join(root, "scripts/og-card.html"), "utf8");
  assert.match(script, /from "playwright"/);
  assert.match(script, /chromium\.launch/);
  assert.match(script, /scripts\/og-card\.html/);
  assert.match(script, /docs\/assets\/og/);
  assert.match(script, /width: 1200/);
  assert.match(script, /height: 630/);
  assert.doesNotMatch(script, /satori|@resvg\/resvg-js/);
  assert.match(script, /page "home"|page: "home"/);
  assert.match(script, /page: "pricing"/);
  assert.match(script, /page: "build"/);
  assert.match(script, /page: "best"/);
  assert.match(script, /page: "fallback"/);
  assert.match(template, /#08090b/, "dark ink ground");
  assert.match(template, /\.arch/, "gold glass arch");
  assert.match(template, /<svg[\s\S]*viewBox="0 0 32 32"/, "U logo");
  assert.match(template, /data-line/, "one short line");
  assert.match(template, /\.line__accent/, "gold accent line");
  assert.doesNotMatch(template, /emoji|pixel/i);
});

test("result pages share the page name and one line from the brief, with the family image", async () => {
  const js = await readFile(path.join(root, "docs/assets/js/result.js"), "utf8");
  const html = await readFile(path.join(root, "docs/result.html"), "utf8");
  assert.match(js, /function briefShareLine\(\)/);
  assert.match(js, /upgrade\.answers\?\.brief/);
  assert.match(js, /readSavedAnswers\(\)\?\.brief/);
  assert.match(js, /const shareTitle = `\$\{pageTitle\(\) \|\| host\} — Uplift`;/);
  assert.match(js, /const shareDescription = briefShareLine\(\) \|\|/);
  assert.match(js, /\[els\.ogTitle, shareTitle\]/);
  assert.match(js, /\[els\.ogDescription, shareDescription\]/);
  assert.match(js, /\[els\.twitterTitle, shareTitle\]/);
  assert.match(js, /\[els\.twitterDescription, shareDescription\]/);
  assert.match(js, /for \(const \[node, value\] of shareMetas\) node\?\.setAttribute\("content", value\);/);
  assert.doesNotMatch(js, /els\.ogImage\.setAttribute\("content", new URL\(url/);
  const head = headOf(html);
  assert.equal(metas(head, "property", "og:image")[0], `${ORIGIN}/assets/og/fallback.png`);
  assert.equal(metas(head, "name", "twitter:image")[0], `${ORIGIN}/assets/og/fallback.png`);
});
