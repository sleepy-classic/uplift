// Uplift — discovery: structured data, sitemap dates, and llms.txt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const docs = path.join(root, "docs");
const read = (file) => readFile(path.join(docs, file), "utf8");

const jsonLd = (html) =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)].map((m) => JSON.parse(m[1]));

const BUILT = [
  "index.html", "pricing.html", "bot.html", "account.html", "build.html", "result.html",
  "wall.html", "best.html", "ai/index.html", "keep.html", "edit.html", "invite.html",
  "for/shop/index.html", "for/friseur/index.html", "for/gastronomie/index.html",
  "for/handwerk/index.html", "for/praxis/index.html",
];

test("every JSON-LD block on every page parses", async () => {
  for (const file of BUILT) {
    const html = await read(file);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
    for (const block of blocks) {
      assert.doesNotThrow(() => JSON.parse(block[1]), `${file} has a JSON-LD block that does not parse`);
    }
  }
});

test("the home page carries SoftwareApplication with a name and a free price", async () => {
  const blocks = jsonLd(await read("index.html"));
  const app = blocks.find((entry) => entry["@type"] === "SoftwareApplication");
  assert.ok(app, "home has SoftwareApplication");
  assert.equal(typeof app.name, "string");
  assert.ok(app.name.length > 1);
  assert.equal(typeof app.description, "string");
  assert.equal(app.operatingSystem, "Web");
  assert.equal(typeof app.applicationCategory, "string");
  assert.equal(app.offers["@type"], "Offer");
  assert.equal(String(app.offers.price), "0");
  assert.equal(app.offers.priceCurrency, "EUR");
  assert.match(app.url, /^https:\/\/uplift-nro00c\.freebuff\.site\//);
  assert.equal("aggregateRating" in app, false, "no ratings exist, so no aggregateRating");
});

test("the home page carries Organization with a real logo, email and Discord", async () => {
  const blocks = jsonLd(await read("index.html"));
  const org = blocks.find((entry) => entry["@type"] === "Organization");
  assert.ok(org, "home has Organization");
  assert.equal(org.name, "Uplift");
  assert.match(org.url, /^https:\/\//);
  assert.ok(org.logo, "a logo is named");
  assert.match(org.logo.url, /\.png$/);
  assert.ok(org.logo.width >= 112 && org.logo.height >= 112, "the logo is at least 112 by 112");
  assert.equal(org.contactPoint.email, "signtouplift@gmail.com");
  assert.ok(org.sameAs.some((link) => link.includes("discord.gg")), "the Discord invite is listed");
});

test("the logo file in the Organization markup really exists at 512 by 512", async () => {
  const org = jsonLd(await read("index.html")).find((entry) => entry["@type"] === "Organization");
  const file = org.logo.url.replace("https://uplift-nro00c.freebuff.site/", "docs/");
  const bytes = await readFile(path.join(root, file));
  assert.equal(bytes.subarray(1, 4).toString(), "PNG", "the logo is a PNG");
  assert.equal(bytes.readUInt32BE(16), 512, "the logo is 512 px wide");
  assert.equal(bytes.readUInt32BE(20), 512, "the logo is 512 px high");
});

test("pricing and every /for page carry a BreadcrumbList with position, name and item", async () => {
  const pages = ["pricing.html", "for/shop/index.html", "for/friseur/index.html", "for/gastronomie/index.html", "for/handwerk/index.html", "for/praxis/index.html"];
  for (const file of pages) {
    const crumbs = jsonLd(await read(file)).find((entry) => entry["@type"] === "BreadcrumbList");
    assert.ok(crumbs, `${file} has BreadcrumbList`);
    assert.ok(crumbs.itemListElement.length >= 2, `${file} has at least two steps`);
    crumbs.itemListElement.forEach((step, index) => {
      assert.equal(step["@type"], "ListItem");
      assert.equal(step.position, index + 1, `${file} step ${index + 1} has its position`);
      assert.ok(step.name && step.name.length > 1, `${file} step ${index + 1} has a name`);
      assert.match(step.item, /^https:\/\//, `${file} step ${index + 1} has an absolute item`);
    });
  }
});

test("no page carries FAQPage markup", async () => {
  for (const file of BUILT) {
    const html = await read(file);
    assert.equal(/FAQPage/.test(html), false, `${file} must not carry FAQPage`);
  }
});

test("the sitemap lists every built page, each with its own date", async () => {
  const xml = await read("sitemap.xml");
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const dates = [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
  assert.equal(locs.length, dates.length, "every url has a date");
  for (const date of dates) assert.match(date, /^\d{4}-\d{2}-\d{2}$/, "each date is a plain day");
  for (const file of BUILT) {
    const url = file === "index.html"
      ? "https://uplift-nro00c.freebuff.site/"
      : file.endsWith("/index.html")
        ? `https://uplift-nro00c.freebuff.site/${file.slice(0, -"index.html".length)}`
        : `https://uplift-nro00c.freebuff.site/${file}`;
    assert.ok(locs.includes(url), `${file} is in the sitemap`);
  }
});

test("the sitemap dates are the last commit that touched each page, not one build stamp", async () => {
  const { execFileSync } = await import("node:child_process");
  const xml = await read("sitemap.xml");
  const loc = "https://uplift-nro00c.freebuff.site/pricing.html";
  const block = new RegExp(`<loc>${loc}</loc>\\s*<lastmod>([^<]+)`).exec(xml);
  assert.ok(block, "pricing has an entry");
  const fromGit = execFileSync("git", ["log", "-1", "--format=%cs", "--", "docs/pricing.html"], { cwd: root, encoding: "utf8" }).trim();
  assert.equal(block[1], fromGit, "the date matches the last commit on the file");
});

test("llms.txt sits at the site root with three plain lines", async () => {
  const text = await read("llms.txt");
  const lines = text.trim().split("\n").filter(Boolean);
  assert.equal(lines.length, 3, "three lines");
  assert.match(lines[0], /Uplift/, "the first line says what it is");
  assert.match(lines[1], /\/pricing/, "the second line names the main pages");
  assert.match(lines[2], /docs|repository|shared\//i, "the third line says where the docs are");
  for (const banned of ["world-class", "revolutionary", "best-in-class", "game-changing"]) {
    assert.equal(text.toLowerCase().includes(banned), false, `llms.txt must not sell: ${banned}`);
  }
});

test("robots.txt allows every page and names the sitemap", async () => {
  const text = await read("robots.txt");
  assert.match(text, /User-agent:\s*\*/i);
  assert.match(text, /Allow:\s*\/\s*$/m);
  assert.equal(/^Disallow:\s*\/\S/m.test(text), false, "no path is blocked");
  assert.match(text, /Sitemap:\s*https:\/\/uplift-nro00c\.freebuff\.site\/sitemap\.xml/);
});
