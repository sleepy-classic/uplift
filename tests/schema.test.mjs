// Uplift — valid LocalBusiness JSON-LD on generated customer home pages only,
// built from facts the visitor can see.
import test from "node:test";
import assert from "node:assert/strict";
import { createSite } from "../shared/build.js";
import { buildUpgradeReport } from "../shared/upgrade.js";
import { localBusinessJsonLd } from "../shared/schema.js";
import { analyzeHtml } from "../shared/audit.js";

const JSON_LD = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
const jsonLdBlocks = (html) => [...html.matchAll(JSON_LD)].map((match) => match[1]);

function parseSchema(html) {
  const blocks = jsonLdBlocks(html);
  assert.equal(blocks.length, 1, "one JSON-LD script");
  return JSON.parse(blocks[0]);
}

const FORBIDDEN = /aggregateRating|"review"|"reviews"|FAQPage|HowTo/i;

test("generated home page gets one LocalBusiness JSON-LD with only visible facts", () => {
  const site = createSite({
    brief: "eine Bäckerei in Leipzig, Lindenstraße 14, 04105 Leipzig, Telefon +49 341 555 1234, geöffnet 6:30 bis 18:00",
    language: "de",
  });
  for (const [file, html] of Object.entries(site.files)) {
    if (!file.endsWith(".html")) continue;
    const count = jsonLdBlocks(html).length;
    assert.equal(count, file === "index.html" ? 1 : 0, `${file} carries the block only on the home page`);
  }
  const html = site.files["index.html"];
  const schema = parseSchema(html);
  assert.deepEqual(Object.keys(schema), ["@context", "@type", "name", "address", "telephone", "openingHours"]);
  assert.equal(schema["@context"], "https://schema.org");
  assert.equal(schema["@type"], "LocalBusiness");
  assert.equal(schema.name, "Bäckerei Leipzig");
  assert.deepEqual(schema.address, {
    "@type": "PostalAddress",
    streetAddress: "Lindenstraße 14",
    postalCode: "04105",
    addressLocality: "Leipzig",
  });
  assert.equal(schema.telephone, "+49 341 555 1234");
  assert.match(schema.openingHours, /^6:30-18:00$/);
  assert.doesNotMatch(JSON.stringify(schema), FORBIDDEN);
  assert.equal("url" in schema, false, "no URL is known for a local site");
  assert.equal("priceRange" in schema, false);
  assert.equal("image" in schema, false);
  const visible = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");
  assert.ok(visible.includes(schema.name), "name is visible on the page");
  assert.ok(visible.includes("Lindenstraße 14"), "street is visible on the page");
  assert.ok(visible.includes("+49 341 555 1234"), "phone is visible on the page");
  assert.ok(visible.includes("6:30"), "hours are visible on the page");
});

test("missing facts are omitted and never invented", () => {
  const site = createSite({ brief: "eine Bäckerei in Leipzig, dunkles Brot", language: "de" });
  const schema = parseSchema(site.files["index.html"]);
  assert.deepEqual(Object.keys(schema), ["@context", "@type", "name"]);
  assert.equal(schema.name, "Bäckerei Leipzig");
  for (const field of ["address", "telephone", "openingHours", "url", "priceRange", "image"]) {
    assert.equal(field in schema, false, `${field} is omitted when absent`);
  }
  assert.doesNotMatch(JSON.stringify(schema), FORBIDDEN);
});

test("the German fixture still scores 100 and parses valid JSON-LD", () => {
  const site = createSite({ brief: "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen", language: "de" });
  for (const file of ["index.html", "services.html", "about.html", "contact.html", "impressum.html", "datenschutz.html", "accessibility.html"]) {
    const audit = analyzeHtml(site.files[file]);
    assert.equal(audit.score, 100, `${file} still scores 100`);
  }
  const schema = parseSchema(site.files["index.html"]);
  assert.equal(schema.name, "Bäckerei Leipzig");
  assert.equal(schema.openingHours, "6:30-18:00");
  assert.doesNotMatch(JSON.stringify(schema), FORBIDDEN);
});

test("an upgraded page gets LocalBusiness from visible name, address, phone, hours and URL", () => {
  const source = `<!doctype html><html lang="de"><head><title>Bäckerei Sommer — Brot aus Leipzig</title><meta name="description" content="Frische Brötchen und Brot aus der eigenen Backstube in Leipzig."></head><body><h1>Bäckerei Sommer</h1><p>Lindenstraße 14, 04105 Leipzig</p><p>Mo–Fr 9:00–18:00</p><a href="tel:+493415551234">+49 341 555 1234</a><p>Wir backen jeden Morgen frisches Brot und Brötchen in Leipzig.</p></body></html>`;
  const report = buildUpgradeReport({ html: source, url: "https://baeckerei.example/", answers: { lang: "de" } });
  const schema = parseSchema(report.html);
  assert.equal(schema["@type"], "LocalBusiness");
  assert.equal(schema.name, "Bäckerei Sommer");
  assert.deepEqual(schema.address, {
    "@type": "PostalAddress",
    streetAddress: "Lindenstraße 14",
    postalCode: "04105",
    addressLocality: "Leipzig",
  });
  assert.equal(schema.telephone, "+49 341 555 1234");
  assert.equal(schema.openingHours, "Mo-Fr 9:00-18:00");
  assert.equal(schema.url, "https://baeckerei.example/");
  assert.doesNotMatch(JSON.stringify(schema), FORBIDDEN);
  assert.equal("aggregateRating" in schema, false);
  assert.equal("review" in schema, false);
  assert.equal("priceRange" in schema, false);
  assert.equal("image" in schema, false);
});

test("an upgraded page with no visible address, phone or hours gets only name and known URL", () => {
  const source = `<!doctype html><html lang="en"><head><title>Salon Muster — Haircuts</title><meta name="description" content="A small salon with simple haircuts for people in town."></head><body><h1>Salon Muster</h1><p>We cut and style hair with care.</p><p>Ask us for an appointment.</p></body></html>`;
  const report = buildUpgradeReport({ html: source, url: "https://salon.example/", answers: { lang: "en" } });
  const schema = parseSchema(report.html);
  assert.deepEqual(Object.keys(schema), ["@context", "@type", "name", "url"]);
  assert.equal(schema.name, "Salon Muster");
  assert.equal(schema.url, "https://salon.example/");
  for (const field of ["address", "telephone", "openingHours"]) {
    assert.equal(field in schema, false, `${field} is omitted when absent`);
  }
});

test("quotes, umlauts, Turkish letters and closing script tags are escaped safely", () => {
  const name = 'Müller "Bäckerei" </script> & Şehir';
  const block = localBusinessJsonLd({ name });
  const inner = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(block)?.[1] ?? "";
  assert.ok(inner);
  assert.equal(inner.includes("</script>"), false, "no raw closing script tag inside the JSON");
  assert.ok(inner.includes("\\u003c/script\\u003e"), "the closing tag is escaped");
  assert.equal(JSON.parse(inner).name, name, "the original characters survive JSON parsing");

  const source = `<!doctype html><html lang="de"><head><title>${name} — Brot</title><meta name="description" content="Wir backen Brot und Brötchen für Leipzig jeden Morgen."></head><body><h1>${name}</h1><p>Wir backen Brot und Brötchen für Leipzig jeden Morgen.</p></body></html>`;
  const report = buildUpgradeReport({ html: source, url: "https://bakery.example/", answers: { lang: "de" } });
  const blocks = jsonLdBlocks(report.html);
  assert.equal(blocks.length, 1);
  assert.equal(JSON.parse(blocks[0]).name, name);
  assert.equal(blocks[0].includes("</script>"), false);
});

test("the JSON-LD output is deterministic with a stable key order", () => {
  const input = {
    brief: "eine Bäckerei in Leipzig, Lindenstraße 14, 04105 Leipzig, Telefon +49 341 555 1234, geöffnet 6:30 bis 18:00",
    language: "de",
  };
  const first = createSite(input).files["index.html"];
  const second = createSite(input).files["index.html"];
  assert.equal(first, second, "two builds give the same page");
  const schema = parseSchema(first);
  assert.deepEqual(Object.keys(schema), ["@context", "@type", "name", "address", "telephone", "openingHours"]);
  assert.deepEqual(Object.keys(schema.address), ["@type", "streetAddress", "postalCode", "addressLocality"]);
  const block = localBusinessJsonLd({
    name: "Bäckerei Sommer",
    address: "Lindenstraße 14, 04105 Leipzig",
    telephone: "+49 341 555 1234",
    openingHours: "Mo–Fr 9:00–18:00",
    url: "https://baeckerei.example/",
  });
  assert.equal(block, localBusinessJsonLd({
    name: "Bäckerei Sommer",
    address: "Lindenstraße 14, 04105 Leipzig",
    telephone: "+49 341 555 1234",
    openingHours: "Mo–Fr 9:00–18:00",
    url: "https://baeckerei.example/",
  }));
});
