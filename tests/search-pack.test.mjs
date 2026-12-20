// Uplift — piece 81: the search pack written next to every published site.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseHTML } from "linkedom";
import { createSite, parseBrief, PAGE_FILES } from "../shared/build.js";
import { applySearchPack } from "../shared/search-pack.js";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => readFile(path.join(root, file), "utf8");
const ADDRESS = "https://preview.test/s/demo-site";
const DATE = "2026-12-20";

const BRIEFS = {
  bakery: {
    en: "a bakery in Leipzig, dark bread, Lindenstraße 14, 04105 Leipzig, open 6:30 to 18:00, phone 0341 123456, pre-orders",
    de: "eine Bäckerei in Leipzig, dunkles Brot, Lindenstraße 14, 04105 Leipzig, geöffnet 6:30 bis 18:00, Telefon 0341 123456, Vorbestellungen",
  },
  law: {
    en: "a law firm in Leipzig, contract law and family law, no walk-ins",
    de: "eine Anwaltskanzlei in Leipzig, Vertragsrecht und Familienrecht, keine Spontanbesuche",
  },
  gym: {
    en: "a gym in Dresden, strength training and monthly pass, open 6:00 to 22:00, phone 0351 987654",
    de: "ein Fitnessstudio in Dresden, Krafttraining und Monatskarte, geöffnet 6:00 bis 22:00, Telefon 0351 987654",
  },
};

function decode(value) {
  return String(value || "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function attr(tag, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag);
  return match ? decode(match[1] ?? match[2] ?? "") : "";
}

function metaTags(html, attrName, key) {
  return [...String(html).matchAll(/<meta\b[^>]*>/gi)]
    .map((match) => match[0])
    .filter((tag) => attr(tag, attrName).toLowerCase() === key.toLowerCase())
    .map((tag) => attr(tag, "content"));
}

function canonicalTags(html) {
  return [...String(html).matchAll(/<link\b[^>]*>/gi)]
    .map((match) => match[0])
    .filter((tag) => attr(tag, "rel").toLowerCase() === "canonical")
    .map((tag) => attr(tag, "href"));
}

function descriptions(html) {
  return metaTags(html, "name", "description");
}

function h1Of(html) {
  const match = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(String(html));
  return match ? decode(match[1].replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim() : "";
}

function normalize(value) {
  return String(value || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function sitemapLocs(xml) {
  return [...String(xml).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => decode(match[1]));
}

function sitemapEntries(xml) {
  return [...String(xml).matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => ({
    loc: decode(/<loc>([^<]+)<\/loc>/.exec(match[1])?.[1] || ""),
    lastmod: decode(/<lastmod>([^<]+)<\/lastmod>/.exec(match[1])?.[1] || ""),
  }));
}

function jsonLdBlocks(html) {
  return [...String(html).matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>\s*/gi)]
    .map((match) => ({ block: match[0], data: JSON.parse(match[1]) }));
}

function keysDeep(value, key, found = []) {
  if (!value || typeof value !== "object") return found;
  if (Object.prototype.hasOwnProperty.call(value, key)) found.push(key);
  for (const child of Object.values(value)) keysDeep(child, key, found);
  return found;
}

function makePacked(name, lang, options = {}) {
  const brief = BRIEFS[name][lang];
  const site = createSite({ brief, style: "brand", language: lang, ...options.site });
  return applySearchPack(site.files, {
    address: ADDRESS,
    brief,
    language: lang,
    lastmod: DATE,
    ...options.pack,
  });
}

function visibleWithoutScripts(html) {
  const stripped = String(html)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ");
  const { document } = parseHTML(stripped);
  return {
    text: (document.body?.textContent || "").replace(/\s+/g, " ").trim(),
    main: (document.querySelector("main")?.textContent || "").replace(/\s+/g, " ").trim(),
    html: stripped,
  };
}

test("a packed site gets sitemap, robots and a real 404, and nothing else is invented", () => {
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const { files, pack } = makePacked(name, lang);
      assert.equal(pack.written, true, `${name}/${lang} pack written`);
      assert.equal(pack.address, ADDRESS);
      assert.equal(files["sitemap.xml"] !== undefined, true, `${name}/${lang} sitemap`);
      assert.equal(files["robots.txt"] !== undefined, true, `${name}/${lang} robots`);
      assert.equal(files["404.html"] !== undefined, true, `${name}/${lang} 404`);

      const entries = sitemapEntries(files["sitemap.xml"]);
      const builtPages = Object.keys(files).filter((file) => file.endsWith(".html") && file !== "404.html").sort();
      assert.deepEqual(entries.map((entry) => entry.loc).sort(), builtPages.map((file) => file === "index.html" ? `${ADDRESS}/` : `${ADDRESS}/${file}`).sort(), `${name}/${lang}: sitemap lists every built page once`);
      assert.ok(entries.every((entry) => entry.lastmod === DATE), `${name}/${lang}: every sitemap entry has lastmod`);
      assert.ok(!entries.some((entry) => entry.loc.endsWith("/404.html")), `${name}/${lang}: 404 is not in the sitemap`);
      assert.ok(entries.every((entry) => entry.loc.startsWith(`${ADDRESS}/`)), `${name}/${lang}: sitemap uses the real address`);

      assert.match(files["robots.txt"], /^User-agent: \*$/m);
      assert.match(files["robots.txt"], /^Allow: \/$/m);
      assert.ok(files["robots.txt"].includes(`Sitemap: ${ADDRESS}/sitemap.xml`), `${name}/${lang}: robots points at the sitemap`);
    }
  }
});

test("the sitemap never lists a page the build did not make", () => {
  const site = createSite({ brief: BRIEFS.bakery.en, style: "brand", language: "en" });
  const partial = { ...site.files };
  delete partial["services.html"];
  delete partial["about.html"];
  delete partial["impressum.html"];
  const { files, pack } = applySearchPack(partial, { address: ADDRESS, brief: BRIEFS.bakery.en, language: "en", lastmod: DATE });
  const locs = sitemapLocs(files["sitemap.xml"]);
  assert.ok(locs.includes(`${ADDRESS}/`));
  assert.ok(locs.includes(`${ADDRESS}/contact.html`));
  assert.ok(!locs.some((loc) => loc.endsWith("/services.html")), "missing services page is not listed");
  assert.ok(!locs.some((loc) => loc.endsWith("/about.html")), "missing about page is not listed");
  assert.ok(!locs.some((loc) => loc.endsWith("/impressum.html")), "missing legal page is not listed");
  assert.equal(locs.length, pack.pages.length);
  assert.ok(!pack.pages.includes("404.html"));
});

test("a missing address or missing home page writes no pack and claims nothing", () => {
  const site = createSite({ brief: BRIEFS.bakery.en, style: "brand", language: "en" });
  const noAddress = applySearchPack(site.files, { brief: BRIEFS.bakery.en, language: "en" });
  assert.equal(noAddress.pack.written, false);
  assert.equal(noAddress.files["sitemap.xml"], undefined);
  assert.equal(noAddress.files["robots.txt"], undefined);
  assert.equal(noAddress.files["404.html"], undefined);
  const noHome = applySearchPack({ "services.html": site.files["services.html"] }, { address: ADDRESS, brief: BRIEFS.bakery.en, language: "en" });
  assert.equal(noHome.pack.written, false);
  assert.equal(noHome.files["sitemap.xml"], undefined);
  assert.equal(noHome.files["404.html"], undefined);
});

test("every packed page has one canonical, one og:url and one 120–155 description", () => {
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const { files } = makePacked(name, lang);
      const htmlFiles = Object.keys(files).filter((file) => file.endsWith(".html"));
      for (const file of htmlFiles) {
        const html = files[file];
        const expected = file === "index.html" ? `${ADDRESS}/` : `${ADDRESS}/${file}`;
        const canonicals = canonicalTags(html);
        const ogUrls = metaTags(html, "property", "og:url");
        const descs = descriptions(html);
        assert.equal(canonicals.length, 1, `${name}/${lang}/${file}: one canonical`);
        assert.equal(canonicals[0], expected, `${name}/${lang}/${file}: canonical address`);
        assert.equal(ogUrls.length, 1, `${name}/${lang}/${file}: one og:url`);
        assert.equal(ogUrls[0], expected, `${name}/${lang}/${file}: og:url matches canonical`);
        assert.equal(descs.length, 1, `${name}/${lang}/${file}: one meta description`);
        assert.ok(descs[0].length >= 120 && descs[0].length <= 155, `${name}/${lang}/${file}: description length is ${descs[0].length}: ${descs[0]}`);
        assert.doesNotMatch(descs[0], /https?:\/\//, `${name}/${lang}/${file}: description is plain words`);
      }
      const home = files["index.html"];
      const headline = normalize(h1Of(home));
      const homeDescription = normalize(descriptions(home)[0]);
      assert.ok(headline.length > 0, `${name}/${lang}: home headline exists`);
      assert.notEqual(homeDescription, headline, `${name}/${lang}: description is not the headline word for word`);
      assert.ok(!homeDescription.includes(headline), `${name}/${lang}: description does not repeat the whole headline`);
    }
  }
});

test("descriptions come from brief facts, also for a very short or a crowded brief", () => {
  const bakery = makePacked("bakery", "de");
  const bakeryHome = descriptions(bakery.files["index.html"])[0];
  assert.match(bakeryHome, /Dunkles Brot/);
  assert.match(bakeryHome, /Leipzig/);
  assert.match(bakeryHome, /6:30–18:00/);
  assert.match(bakeryHome, /Lindenstraße 14/);

  const short = createSite({ brief: "a bakery", style: "brand", language: "en" });
  const shortInfo = parseBrief("a bakery", "en");
  const packedShort = applySearchPack(short.files, { address: ADDRESS, briefInfo: shortInfo, language: "en", lastmod: DATE });
  for (const file of ["index.html", "services.html", "contact.html", "404.html"]) {
    const length = descriptions(packedShort.files[file])[0].length;
    assert.ok(length >= 120 && length <= 155, `short brief ${file}: ${length}`);
  }

  const crowded = "a bakery in Leipzig, dark bread, rolls, cake, coffee, Lindenstraße 14, 04105 Leipzig, open 6:30 to 18:00, phone 0341 123456, email hello@example.de, pre-orders";
  const site = createSite({ brief: crowded, style: "brand", language: "en" });
  const info = parseBrief(crowded, "en");
  const packed = applySearchPack(site.files, { address: ADDRESS, briefInfo: info, language: "en", lastmod: DATE });
  for (const file of Object.keys(packed.files).filter((item) => item.endsWith(".html"))) {
    const length = descriptions(packed.files[file])[0].length;
    assert.ok(length >= 120 && length <= 155, `crowded brief ${file}: ${length}`);
  }
});

test("LocalBusiness JSON-LD uses only real facts, never a price range or an invented address", () => {
  const cases = [
    { name: "bakery", lang: "en", address: true, phone: true, hours: true },
    { name: "bakery", lang: "de", address: true, phone: true, hours: true },
    { name: "law", lang: "en", address: false, phone: false, hours: false },
    { name: "law", lang: "de", address: false, phone: false, hours: false },
    { name: "gym", lang: "en", address: false, phone: true, hours: true },
    { name: "gym", lang: "de", address: false, phone: true, hours: true },
  ];
  for (const row of cases) {
    const { files } = makePacked(row.name, row.lang);
    const blocks = jsonLdBlocks(files["index.html"]);
    const local = blocks.filter((item) => item.data?.["@type"] === "LocalBusiness");
    assert.equal(local.length, 1, `${row.name}/${row.lang}: one LocalBusiness block`);
    assert.equal(blocks.length, 1, `${row.name}/${row.lang}: no other JSON-LD blocks in home`);
    const data = local[0].data;
    assert.equal(data["@context"], "https://schema.org");
    assert.ok(data.name, "business name");
    assert.equal(data.url, `${ADDRESS}/`, "structured data points at the real address");
    assert.equal(keysDeep(data, "priceRange").length, 0, "price range is never present");
    if (row.address) {
      assert.ok(data.address, `${row.name}/${row.lang}: address given`);
      assert.equal(data.address["@type"], "PostalAddress");
      assert.equal(data.address.streetAddress, "Lindenstraße 14");
      assert.equal(data.address.postalCode, "04105");
    } else {
      assert.equal(Object.prototype.hasOwnProperty.call(data, "address"), false, `${row.name}/${row.lang}: missing address stays out`);
    }
    if (row.phone) assert.ok(data.telephone, `${row.name}/${row.lang}: phone given`);
    else assert.equal(Object.prototype.hasOwnProperty.call(data, "telephone"), false, `${row.name}/${row.lang}: missing phone stays out`);
    if (row.hours) assert.ok(data.openingHours, `${row.name}/${row.lang}: hours given`);
    else assert.equal(Object.prototype.hasOwnProperty.call(data, "openingHours"), false, `${row.name}/${row.lang}: missing hours stays out`);
  }
});

test("canonical, sitemap and structured data use the real preview address, not a customer domain", () => {
  const brief = BRIEFS.bakery.de;
  const site = createSite({ brief, style: "brand", language: "de", url: "https://baeckerei-eigene.de/" });
  assert.ok(site.files["index.html"].includes("https://baeckerei-eigene.de/"), "the build itself knew the customer domain");
  const { files } = applySearchPack(site.files, {
    address: "https://preview.test/s/baeckerei",
    brief,
    language: "de",
    lastmod: DATE,
  });
  assert.ok(files["sitemap.xml"].includes("https://preview.test/s/baeckerei/"));
  assert.ok(!files["sitemap.xml"].includes("baeckerei-eigene.de"));
  assert.ok(!files["robots.txt"].includes("baeckerei-eigene.de"));
  for (const file of Object.keys(files).filter((name) => name.endsWith(".html"))) {
    assert.ok(!files[file].includes("baeckerei-eigene.de"), `${file}: old customer domain is gone`);
    assert.ok(!files[file].includes("https://preview.test/s/baeckerei/") || canonicalTags(files[file]).length === 1);
  }
  const data = jsonLdBlocks(files["index.html"])[0].data;
  assert.equal(data.url, "https://preview.test/s/baeckerei/");
});

test("the 404 page uses the site design and language, says noindex and links home", () => {
  for (const lang of ["en", "de"]) {
    const { files } = makePacked("bakery", lang);
    const home = files["index.html"];
    const notFound = files["404.html"];
    const header = /<header\b[\s\S]*?<\/header>/i.exec(home)?.[0] || "";
    assert.ok(header, "home has a header");
    assert.ok(notFound.includes(header.replace(/\saria-current=["']page["']/gi, "")), `${lang}: 404 reuses the site header`);
    assert.doesNotMatch(notFound, /aria-current=["']page["']/i, `${lang}: 404 header does not mark another page as current`);
    assert.match(notFound, lang === "de" ? /<html\b[^>]*\blang="de"/i : /<html\b[^>]*\blang="en"/i);
    assert.ok(notFound.includes('href="assets/style.css"'), `${lang}: 404 uses the site stylesheet`);
    assert.match(notFound, /<meta name="robots" content="noindex, follow">/);
    assert.match(notFound, /<a\b[^>]*href="index\.html"[^>]*>/);
    assert.match(notFound, /class="page-intro shell surface-a"/);
    if (lang === "de") {
      assert.ok(notFound.includes("Diese Seite gibt es nicht"));
      assert.ok(!notFound.includes("This page is not here"));
      assert.ok(notFound.includes("Zur Startseite"));
    } else {
      assert.ok(notFound.includes("This page is not here"));
      assert.ok(!notFound.includes("Diese Seite gibt es nicht"));
      assert.ok(notFound.includes("Back to home"));
    }
    assert.equal(canonicalTags(notFound).length, 1);
    assert.equal(canonicalTags(notFound)[0], `${ADDRESS}/404.html`);
  }
  const raw = applySearchPack({ "index.html": `<!doctype html><html lang="de"><head><title>Test</title><meta name="description" content="Kurzer Text."></head><body><header><a class="site-brand" href="index.html">Testladen</a></header><main><h1>Testladen</h1><p>Text.</p></main></body></html>` }, { address: ADDRESS, language: "de", lastmod: DATE });
  assert.match(raw.files["404.html"], /<html\b[^>]*\blang="de"/);
  assert.ok(raw.files["404.html"].includes("Testladen"));
  assert.equal(raw.files["sitemap.xml"].includes("404.html"), false);
});

test("all page words are in the raw HTML with JavaScript off", () => {
  const expectations = {
    bakery: ["Dark bread", "Lindenstraße 14", "6:30–18:00", "0341 123456"],
    law: ["Contract law and family law", "No walk-ins"],
    gym: ["Strength training", "monthly pass", "0351 987654"],
  };
  const germanExpectations = {
    bakery: ["Dunkles Brot", "Lindenstraße 14", "6:30–18:00", "0341 123456"],
    law: ["Vertragsrecht und Familienrecht"],
    gym: ["Krafttraining", "Monatskarte", "0351 987654"],
  };
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const { files } = makePacked(name, lang);
      for (const file of ["index.html", "services.html", "about.html", "contact.html", "impressum.html", "datenschutz.html", "accessibility.html", "404.html"]) {
        const html = files[file];
        const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
        for (const [, attributes, body] of scripts) {
          const json = /type=["']application\/ld\+json["']/i.test(attributes);
          if (json) assert.ok(JSON.parse(body), `${file}: JSON-LD parses`);
          else assert.match(attributes, /\bsrc=/, `${file}: no inline script renders page content`);
        }
        const visible = visibleWithoutScripts(html);
        assert.ok(visible.main.length > 120, `${name}/${lang}/${file}: main text is in the HTML (${visible.main.length} chars)`);
        assert.ok(visible.text.includes(h1Of(html).slice(0, 18)), `${name}/${lang}/${file}: headline is visible without scripts`);
        assert.ok(visible.html.includes("<nav") || file === "404.html", `${name}/${lang}/${file}: navigation is not script-built`);
      }
      const homeText = visibleWithoutScripts(files["index.html"]).text;
      for (const fact of (lang === "de" ? germanExpectations : expectations)[name]) {
        assert.ok(homeText.includes(fact), `${name}/${lang}: home HTML text includes ${fact}`);
      }
    }
  }
});

test("the builder result line exists in all five languages and shows only after a real pack", async () => {
  const buildHtml = await read("docs/build.html");
  const sourceHtml = await read("scripts/first-screen/build.html");
  const buildJs = await read("docs/assets/js/build.js");
  const publishJs = await read("docs/assets/js/publish.js");
  const extra = await read("docs/assets/js/i18n-build-extra.js");
  const css = await read("docs/assets/css/build.css");
  const exact = "Search engines can read every word of this page, and it ships with a sitemap.";
  for (const html of [sourceHtml, buildHtml]) {
    assert.match(html, /data-result[\s\S]*data-kept-card[\s\S]*data-search-line[^>]*hidden[^>]*>Search engines can read every word of this page, and it ships with a sitemap\./);
  }
  for (const phrase of [
    exact,
    "Suchmaschinen können jedes Wort dieser Seite lesen, und sie wird mit einer Sitemap ausgeliefert.",
    "Los motores de búsqueda pueden leer cada palabra de esta página y se publica con un mapa del sitio.",
    "Les moteurs de recherche peuvent lire chaque mot de cette page, et elle est livrée avec un plan du site.",
    "Arama motorları bu sayfadaki her kelimeyi okuyabilir ve sayfa bir site haritasıyla yayınlanır.",
  ]) {
    assert.ok(extra.includes(phrase), `builder words include: ${phrase}`);
  }
  assert.match(publishJs, /document\.dispatchEvent\(new CustomEvent\("uplift:published", \{ detail: payload \}\)\)/);
  assert.match(buildJs, /document\.addEventListener\("uplift:published"/);
  assert.match(buildJs, /payload\.searchPack === true && state\.build && version === Number\(state\.build\.version\)/);
  assert.match(buildJs, /function renderSearchLine\(\)/);
  assert.match(buildJs, /els\.searchLine\.hidden = !state\.searchPack/);
  assert.match(buildJs, /state\.searchPack = false;/);
  assert.match(css, /\.result-search\s*\{/);
});
