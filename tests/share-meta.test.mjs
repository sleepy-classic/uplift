// Uplift — share metadata on own pages. Every own page names itself once, with
// a canonical URL and the title and description a crawler sees in the HTML.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const docs = path.join(root, "docs");
const ORIGIN = "https://uplift-nro00c.freebuff.site";
const GENERATED = ["demo/", "demos/", "example/", "preview/", "showcase/", "p17/"];

async function walk(dir, skip = null) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(docs, full).replaceAll("\\", "/");
    if (entry.isDirectory()) {
      if (skip && skip.includes(entry.name)) continue;
      out.push(...(await walk(full, skip)));
    } else if (entry.name.endsWith(".html")) {
      out.push(rel);
    }
  }
  return out;
}

const ownerPages = [
  ...(await readdir(docs)).filter((name) => name.endsWith(".html")).map((name) => name),
  "ai/index.html",
  ...(await readdir(path.join(docs, "for"))).map((slug) => `for/${slug}/index.html`),
];

// Generated customer pages and preview pages stay untouched by this metadata.
const generatedPages = (await walk(docs, null)).filter((rel) =>
  GENERATED.some((prefix) => rel.startsWith(prefix)),
);

function headOf(html) {
  return /<head[\s\S]*?<\/head>/i.exec(html)?.[0] || "";
}

function decode(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function titleOf(head) {
  const raw = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1] || "";
  return decode(raw.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
}

function descriptionOf(head) {
  const tag = /<meta\b[^>]*\bname="description"[^>]*>/i.exec(head)?.[0] || "";
  const raw = /\bcontent="([^"]*)"/i.exec(tag)?.[1] || "";
  return decode(raw.replace(/\s+/g, " ").trim());
}

function metas(head, attr, key) {
  const pattern = new RegExp(`<meta\\b[^>]*\\b${attr}="${key}"[^>]*>`, "gi");
  return [...head.matchAll(pattern)].map((match) => {
    const content = /\bcontent="([^"]*)"/i.exec(match[0])?.[1];
    return content ?? "";
  });
}

function canonicals(head) {
  return [...head.matchAll(/<link\b[^>]*\brel="canonical"[^>]*>/gi)].map((match) => {
    return /\bhref="([^"]*)"/i.exec(match[0])?.[1] ?? "";
  });
}

function expectedUrl(rel) {
  if (rel === "index.html") return `${ORIGIN}/`;
  if (rel.endsWith("/index.html")) return `${ORIGIN}/${rel.slice(0, -"index.html".length)}`;
  return `${ORIGIN}/${rel}`;
}

test("every own page has one canonical and one complete set of share tags", async () => {
  const problems = [];
  for (const rel of ownerPages) {
    const html = await readFile(path.join(docs, rel), "utf8");
    const head = headOf(html);
    const title = titleOf(head);
    const desc = descriptionOf(head);
    const url = expectedUrl(rel);
    const canonical = canonicals(head);
    const count = (attr, key) => metas(head, attr, key).length;

    if (canonical.length !== 1) problems.push(`${rel}: ${canonical.length} canonicals`);
    if (canonical[0] !== url) problems.push(`${rel}: canonical ${canonical[0]} != ${url}`);
    for (const [attr, key] of [
      ["property", "og:title"],
      ["property", "og:description"],
      ["property", "og:url"],
      ["property", "og:type"],
      ["property", "og:site_name"],
      ["property", "og:image"],
      ["property", "og:image:width"],
      ["property", "og:image:height"],
      ["property", "og:image:type"],
      ["property", "og:image:alt"],
      ["name", "twitter:card"],
      ["name", "twitter:title"],
      ["name", "twitter:description"],
      ["name", "twitter:image"],
    ]) {
      if (count(attr, key) !== 1) problems.push(`${rel}: ${count(attr, key)} ${key}`);
    }
    if (count("property", "og:title") === 1 && metas(head, "property", "og:title")[0] !== title) {
      problems.push(`${rel}: og:title does not match the page title`);
    }
    if (count("property", "og:description") === 1 && metas(head, "property", "og:description")[0] !== desc) {
      problems.push(`${rel}: og:description does not match the page description`);
    }
    if (count("name", "twitter:title") === 1 && metas(head, "name", "twitter:title")[0] !== title) {
      problems.push(`${rel}: twitter:title does not match the page title`);
    }
    if (count("name", "twitter:description") === 1 && metas(head, "name", "twitter:description")[0] !== desc) {
      problems.push(`${rel}: twitter:description does not match the page description`);
    }
    if (count("property", "og:url") === 1 && metas(head, "property", "og:url")[0] !== url) {
      problems.push(`${rel}: og:url does not match ${url}`);
    }
    if (count("property", "og:type") === 1 && metas(head, "property", "og:type")[0] !== "website") {
      problems.push(`${rel}: og:type is not website`);
    }
    if (count("property", "og:site_name") === 1 && metas(head, "property", "og:site_name")[0] !== "Uplift") {
      problems.push(`${rel}: og:site_name is not Uplift`);
    }
    if (count("name", "twitter:card") === 1 && metas(head, "name", "twitter:card")[0] !== "summary_large_image") {
      problems.push(`${rel}: twitter:card is not summary_large_image`);
    }
    if (count("property", "og:image:width") === 1 && metas(head, "property", "og:image:width")[0] !== "1200") problems.push(`${rel}: image width is not 1200`);
    if (count("property", "og:image:height") === 1 && metas(head, "property", "og:image:height")[0] !== "630") problems.push(`${rel}: image height is not 630`);
    if (count("property", "og:image:type") === 1 && metas(head, "property", "og:image:type")[0] !== "image/png") problems.push(`${rel}: image type is not image/png`);
    if (count("property", "og:image:alt") === 1 && !metas(head, "property", "og:image:alt")[0].trim()) problems.push(`${rel}: empty image alt`);
    for (const key of ["og:image", "twitter:image"]) {
      const attr = key.startsWith("og:") ? "property" : "name";
      const value = metas(head, attr, key)[0] || "";
      if (!/^https:\/\//.test(value)) problems.push(`${rel}: ${key} is not absolute https`);
    }
    if (metas(head, "property", "og:image")[0] !== metas(head, "name", "twitter:image")[0]) problems.push(`${rel}: twitter:image differs from og:image`);
    if (!title || !desc) problems.push(`${rel}: missing static title or description`);
  }
  assert.deepEqual(problems, []);
});

test("generated customer pages and preview pages never take Uplift's own canonical or site name", async () => {
  assert.ok(generatedPages.length > 0, "expected generated pages in docs");
  for (const rel of generatedPages) {
    const html = await readFile(path.join(docs, rel), "utf8");
    const head = headOf(html);
    assert.equal(canonicals(head).length, 0, `${rel}: generated page has a canonical`);
    assert.equal(metas(head, "property", "og:url").length, 0, `${rel}: generated page has og:url`);
    assert.equal(metas(head, "property", "og:site_name").includes("Uplift"), false, `${rel}: generated page names Uplift as its site`);
  }
});
