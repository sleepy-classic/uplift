// Uplift — share metadata on generated customer pages. Every generated page
// names its own title, description and business, gets one summary card, and
// claims a canonical only when it has a known absolute address.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createSite, PAGE_FILES } from "../shared/build.js";
import { buildUpgradeReport } from "../shared/upgrade.js";
import { shareMetaTags } from "../shared/meta.js";

const root = process.cwd();
const DE_BRIEF = "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen";
const EN_BRIEF = "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders";

function headOf(html) {
  return /<head[\s\S]*?<\/head>/i.exec(html)?.[0] || "";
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

function tags(html, kind, attrName, key) {
  const pattern = kind === "link" ? /<link\b[^>]*>/gi : /<meta\b[^>]*>/gi;
  return [...String(html).matchAll(pattern)]
    .map((match) => match[0])
    .filter((tag) => attr(tag, attrName).toLowerCase() === key.toLowerCase());
}

function meta(html, attrName, key) {
  return tags(html, "meta", attrName, key).map((tag) => attr(tag, "content"));
}

function canonical(html) {
  return tags(html, "link", "rel", "canonical").map((tag) => attr(tag, "href"));
}

function titleOf(head) {
  return decode(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1] || "").replace(/\s+/g, " ").trim();
}

function descriptionOf(head) {
  const tag = /<meta\b[^>]*\bname="description"[^>]*>/i.exec(head)?.[0] || "";
  return attr(tag, "content").replace(/\s+/g, " ").trim();
}

function assertShareSet(html, { text = "", title = "", description = "", siteName = "", url = "" } = {}) {
  const head = headOf(html);
  const pageTitle = title || titleOf(head);
  const pageDescription = description || descriptionOf(head);
  assert.equal(meta(head, "property", "og:title").length, 1, `${text}: one og:title`);
  assert.equal(meta(head, "property", "og:description").length, 1, `${text}: one og:description`);
  assert.equal(meta(head, "property", "og:type").length, 1, `${text}: one og:type`);
  assert.equal(meta(head, "name", "twitter:card").length, 1, `${text}: one twitter:card`);
  assert.equal(meta(head, "name", "twitter:title").length, 1, `${text}: one twitter:title`);
  assert.equal(meta(head, "name", "twitter:description").length, 1, `${text}: one twitter:description`);
  assert.equal(meta(head, "property", "og:title")[0], pageTitle, `${text}: og:title matches title`);
  assert.equal(meta(head, "property", "og:description")[0], pageDescription, `${text}: og:description matches description`);
  assert.equal(meta(head, "name", "twitter:title")[0], pageTitle, `${text}: twitter:title matches title`);
  assert.equal(meta(head, "name", "twitter:description")[0], pageDescription, `${text}: twitter:description matches description`);
  assert.equal(meta(head, "property", "og:type")[0], "website", `${text}: og:type`);
  assert.equal(meta(head, "name", "twitter:card")[0], "summary", `${text}: twitter:card`);
  if (siteName) {
    assert.equal(meta(head, "property", "og:site_name").length, 1, `${text}: one og:site_name`);
    assert.equal(meta(head, "property", "og:site_name")[0], siteName, `${text}: site name is the visible business`);
  }
  if (url) {
    assert.equal(canonical(head).length, 1, `${text}: one canonical`);
    assert.equal(canonical(head)[0], url, `${text}: canonical address`);
    assert.equal(meta(head, "property", "og:url").length, 1, `${text}: one og:url`);
    assert.equal(meta(head, "property", "og:url")[0], url, `${text}: og:url matches canonical`);
  } else {
    assert.equal(canonical(head).length, 0, `${text}: no canonical without a known URL`);
    assert.equal(meta(head, "property", "og:url").length, 0, `${text}: no og:url without a known URL`);
  }
}

test("all built pages carry one complete share block and no invented canonical", () => {
  const site = createSite({ brief: DE_BRIEF, style: "brand", language: "de" });
  assert.deepEqual(Object.keys(site.pages).sort(), [...PAGE_FILES].sort());
  for (const file of PAGE_FILES) {
    const html = site.files[file];
    assertShareSet(html, { text: `build ${file}`, siteName: "Bäckerei Leipzig" });
    for (const [attrName, key] of [
      ["property", "og:title"],
      ["property", "og:description"],
      ["property", "og:type"],
      ["property", "og:site_name"],
      ["name", "twitter:card"],
      ["name", "twitter:title"],
      ["name", "twitter:description"],
    ]) {
      assert.equal(tags(headOf(html), "meta", attrName, key).length, 1, `${file}: one ${key}`);
    }
  }
});

test("a built site with a known address gets a canonical and og:url on every page", () => {
  const site = createSite({ brief: EN_BRIEF, style: "brand", language: "en", url: "https://bakery.example/" });
  const expected = {
    "index.html": "https://bakery.example/",
    "services.html": "https://bakery.example/services.html",
    "about.html": "https://bakery.example/about.html",
    "contact.html": "https://bakery.example/contact.html",
    "impressum.html": "https://bakery.example/impressum.html",
    "datenschutz.html": "https://bakery.example/datenschutz.html",
    "accessibility.html": "https://bakery.example/accessibility.html",
  };
  for (const file of PAGE_FILES) {
    assertShareSet(site.files[file], { text: `url ${file}`, siteName: site.name, url: expected[file] });
  }
  const local = createSite({ brief: EN_BRIEF, style: "brand", language: "en", url: "not a url" });
  assert.equal(canonical(local.files["index.html"]).length, 0);
});

test("rebuilt and preview pages carry share tags, and canonical only with a known site URL", () => {
  const source = `<!doctype html><html lang="de"><head><title>Bäckerei Sommer — Brot aus Leipzig</title><meta name="description" content="Frische Brötchen und Brot aus der eigenen Backstube in Leipzig. Kommen Sie vorbei, wir freuen uns auf Sie."></head><body><h1>Bäckerei Sommer</h1><p>Lindenstraße 14, 04105 Leipzig</p><p>Mo–Fr 9:00–18:00</p><a href="tel:+493415551234">+49 341 555 1234</a><p>Wir backen jeden Morgen frisches Brot und Brötchen in Leipzig.</p></body></html>`;
  const preview = buildUpgradeReport({ html: source, url: "https://baeckerei-sommer.de/", answers: { lang: "de" } });
  assertShareSet(preview.html, { text: "preview", siteName: "Bäckerei Sommer" });
  assert.equal(canonical(preview.html).length, 0, "a preview has no canonical");
  const known = buildUpgradeReport({
    html: source,
    url: "https://baeckerei-sommer.de/",
    answers: { lang: "de" },
    canonicalUrl: "https://uplift.example/s/baeckerei-sommer/",
  });
  assertShareSet(known.html, {
    text: "known rebuild",
    siteName: "Bäckerei Sommer",
    url: "https://uplift.example/s/baeckerei-sommer/",
  });
});

test("quotes, ampersands, umlauts and Turkish letters stay safe and intact in attributes", () => {
  const title = 'Müller "Bäckerei" & Şehir — Çay';
  const description = "Frisches Brot & Brötchen für İstanbul und İzmir. „Guten Morgen“.";
  const siteName = 'Müller "Bäckerei" & Şehir';
  const block = shareMetaTags({ title, description, siteName, url: "https://bakery.example/" });
  assert.match(block, /content="Müller &quot;Bäckerei&quot; &amp; Şehir — Çay"/);
  assert.match(block, /content="Frisches Brot &amp; Brötchen für İstanbul und İzmir\. „Guten Morgen“\."/);
  assert.equal(meta(block, "property", "og:title")[0], title);
  assert.equal(meta(block, "property", "og:description")[0], description);
  assert.equal(meta(block, "property", "og:site_name")[0], siteName);
  assert.doesNotMatch(block, /content="[^"]*"[^>]*content="/, "a quote never closes an attribute early");
});

test("generated output has no duplicate tags and is deterministic", () => {
  const first = createSite({ brief: DE_BRIEF, style: "brand", language: "de", url: "https://bakery.example/" });
  const second = createSite({ brief: DE_BRIEF, style: "brand", language: "de", url: "https://bakery.example/" });
  assert.deepEqual(first.files, second.files, "two builds are byte-identical");
  for (const file of PAGE_FILES) {
    const head = headOf(first.files[file]);
    for (const [attrName, key] of [
      ["property", "og:title"],
      ["property", "og:description"],
      ["property", "og:type"],
      ["property", "og:site_name"],
      ["property", "og:url"],
      ["name", "twitter:card"],
      ["name", "twitter:title"],
      ["name", "twitter:description"],
    ]) {
      assert.equal(tags(head, "meta", attrName, key).length, 1, `${file}: duplicate ${key}`);
    }
    assert.equal(canonical(head).length, 1, `${file}: duplicate canonical`);
  }
  const source = `<!doctype html><html lang="en"><head><title>A small bakery in town</title><meta name="description" content="Fresh bread every morning in the old town, baked by hand and sold warm."></head><body><h1>Bloom Bakery</h1><p>We bake fresh bread every morning for the old town and sell it warm.</p></body></html>`;
  const one = buildUpgradeReport({ html: source, url: "https://bloom.example/" });
  const two = buildUpgradeReport({ html: source, url: "https://bloom.example/" });
  assert.equal(one.html, two.html, "two rebuilds are byte-identical");
  assertShareSet(one.html, { text: "rebuilt" });
});

test("regenerated preview pages carry share tags without canonical or duplicates", async () => {
  for (const name of ["free", "keep", "new-shop"]) {
    const html = await readFile(path.join(root, `docs/preview/${name}.html`), "utf8");
    assertShareSet(html, { text: `docs/preview/${name}.html`, siteName: "Bäckerei Sommer in Leipzig" });
    assert.equal(meta(html, "property", "og:image").length, 1, `${name}: one og:image kept`);
    assert.equal(meta(html, "name", "twitter:card")[0], "summary", `${name}: card is summary`);
  }
});
