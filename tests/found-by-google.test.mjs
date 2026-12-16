// Uplift — the "found by Google" audit group. Honest checks from the page's
// own HTML: pass, fail or cannot tell. Never a ranking promise.
import test from "node:test";
import assert from "node:assert/strict";
import { analyzeHtml } from "../shared/audit.js";
import { FOUND_BY_GOOGLE_WORDING } from "../docs/assets/js/found.js";

const page = (body, head = "") => `<!doctype html>
<html lang="en">
<head>
  <title>Bäckerei Sommer — Bread in Leipzig</title>
  <meta name="description" content="Bäckerei Sommer bakes fresh bread every morning in Leipzig and delivers to nearby shops.">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${head}
</head>
<body>${body}</body>
</html>`;

const NAP_BODY = `
  <h1>Bäckerei Sommer</h1>
  <p>Lindenstraße 14, 04105 Leipzig</p>
  <p>Telefon: +49 341 555 1234</p>
  <p>Wir backen jeden Morgen frisches Brot und Brötchen für unsere Nachbarn.</p>`;

const SCHEMA_HEAD = (types, extra = {}) => `<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": types,
  "name": "Bäckerei Sommer",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "Lindenstraße 14",
    "postalCode": "04105",
    "addressLocality": "Leipzig",
  },
  ...extra,
})}</script>`;

const groupOf = (html, options = {}) => analyzeHtml(html, options).foundByGoogle;
const checkOf = (html, id, options = {}) => groupOf(html, options).checks.find((entry) => entry.id === id);

test("item a: name, address and phone as plain text pass and fail", () => {
  const pass = checkOf(page(NAP_BODY), "nap-plain-text");
  assert.equal(pass.status, "pass");
  assert.equal(pass.id, "nap-plain-text");

  const onlyImage = page(`<h1>Willkommen</h1><img src="kontakt.jpg" alt="Bäckerei Sommer, Lindenstraße 14, 04105 Leipzig, Telefon +49 341 555 1234">`);
  const fail = checkOf(onlyImage, "nap-plain-text");
  assert.equal(fail.status, "fail");
  assert.deepEqual(fail.missing, ["name", "address", "phone"]);
});

test("item b: one clear heading per service pass and fail", () => {
  const pass = checkOf(page(`<h1>Salon</h1><h2>Haircut</h2><p>Cut and finish.</p><h2>Colour</h2><p>Full colour and highlights.</p><h2>Styling</h2><p>Wash and style.</p>`), "service-headings");
  assert.equal(pass.status, "pass");

  const list = Array.from({ length: 8 }, (_, index) => `<li>Service ${index + 1}</li>`).join("");
  const fail = checkOf(page(`<h1>Salon</h1><h2>Services</h2><ul>${list}</ul>`), "service-headings");
  assert.equal(fail.status, "fail");
  assert.equal(fail.count, 8);
});

test("item c: specific LocalBusiness structured data pass and fail", () => {
  const body = `${NAP_BODY}<p>Restaurant am Markt, Lindenstraße 14, 04105 Leipzig.</p>`;
  for (const type of ["Restaurant", "HairSalon", "Plumber", "Dentist", "Store"]) {
    const pass = checkOf(page(`${NAP_BODY}<p>Unser Betrieb in Leipzig.</p>`, SCHEMA_HEAD(type)), "localbusiness-schema");
    assert.equal(pass.status, "pass", type);
    assert.equal(pass.type, type);
  }

  const generic = checkOf(page(NAP_BODY, SCHEMA_HEAD("LocalBusiness")), "localbusiness-schema");
  assert.equal(generic.status, "fail");
  assert.deepEqual(generic.reasons, ["type"]);

  const hidden = checkOf(page(`<h1>Bäckerei Sommer</h1><p>Telefon: +49 341 555 1234</p>`, SCHEMA_HEAD("Bakery", {
    address: { "@type": "PostalAddress", "streetAddress": "Andere Straße 99", "postalCode": "99999", "addressLocality": "Dresden" },
  })), "localbusiness-schema");
  assert.equal(hidden.status, "fail");
  assert.ok(hidden.reasons.includes("marked-up"));
});

test("item d: a real photo pass and fail", () => {
  const pass = checkOf(page(`${NAP_BODY}<img src="team.jpg" alt="Our team in the bakery">`), "real-photo");
  assert.equal(pass.status, "pass");

  const fail = checkOf(page(`${NAP_BODY}<img src="https://images.unsplash.com/photo-12345" alt="Bakery counter">`), "real-photo");
  assert.equal(fail.status, "fail");

  const noPhoto = checkOf(page(NAP_BODY), "real-photo");
  assert.equal(noPhoto.status, "fail");
});

test("item e: no town-name clone pages pass and fail", () => {
  const pass = checkOf(page(`<a href="/about">About</a><a href="/services">Services</a><a href="/contact">Contact</a>`), "town-clone-pages", { url: "https://baeckerei.example/" });
  assert.equal(pass.status, "pass");

  const fail = checkOf(page(`<a href="/plumber-leeds">Plumber Leeds</a><a href="/plumber-manchester">Plumber Manchester</a><a href="/plumber-sheffield">Plumber Sheffield</a>`), "town-clone-pages", { url: "https://plumber.example/" });
  assert.equal(fail.status, "fail");
  assert.equal(fail.count, 3);
});

test("the group is named found by Google and holds five honest checks", () => {
  const group = groupOf(page(NAP_BODY));
  assert.equal(group.id, "found-by-google");
  assert.equal(group.name, "found by Google");
  assert.equal(group.title, "Found by Google");
  assert.equal(group.note, "Google says there is no way to pay for a better local ranking.");
  assert.deepEqual(group.checks.map((entry) => entry.id), [
    "nap-plain-text",
    "service-headings",
    "localbusiness-schema",
    "real-photo",
    "town-clone-pages",
  ]);
  for (const entry of group.checks) {
    assert.ok(["pass", "fail", "cannot-tell"].includes(entry.status), entry.id);
    assert.ok(entry.title.length > 5, entry.id);
    assert.ok(entry.why.length > 20, entry.id);
    assert.ok(entry.fix.length > 10, entry.id);
  }
});

test("no string in the group contains a ranking promise, in all five languages", () => {
  const promise = /(?:guarantee|promis|page\s*one|page\s*1|first\s+page|top\s+of\s+google|number\s+one|#1|rank\s+(?:higher|first|number)|get\s+you\s+(?:to|on)|we\s+(?:get|put|bring)\s+you|besser\s+rank|erste\s+seite|platz\s+eins|p[áa]gina\s+uno|primera\s+p[áa]gina|page\s+une|premi[èe]re\s+page|ilk\s+sayfa|birinci\s+s[ıi]ra)/i;
  const strings = [];
  const collect = (value) => {
    if (typeof value === "string") strings.push(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === "object") Object.values(value).forEach(collect);
  };
  collect(FOUND_BY_GOOGLE_WORDING);
  for (const html of [
    page(NAP_BODY),
    page(`<h1>Salon</h1><ul>${Array.from({ length: 8 }, () => "<li>Service</li>").join("")}</ul>`),
    page(`<h1>Bäckerei Sommer</h1><img src="https://images.unsplash.com/photo-1" alt="Shop">`),
  ]) {
    const group = groupOf(html);
    collect(group.checks.map(({ id, title, status, why, fix }) => ({ id, title, status, why, fix })));
    strings.push(group.name, group.title, group.note);
  }
  assert.ok(strings.length > 100);
  for (const line of strings) {
    assert.equal(promise.test(line), false, `ranking promise in: ${line}`);
  }
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    const words = FOUND_BY_GOOGLE_WORDING[lang];
    assert.ok(words.heading && words.lede && words.note, lang);
    assert.equal(Object.keys(words.rules).length, 5, lang);
    for (const [id, rule] of Object.entries(words.rules)) {
      assert.ok(rule.title && rule.pass && rule.fail && rule.fix && rule.cannot && rule.cannotFix, `${lang}:${id}`);
    }
    if (lang !== "en") {
      assert.notEqual(words.heading, FOUND_BY_GOOGLE_WORDING.en.heading, `${lang} heading`);
      assert.notEqual(words.note, FOUND_BY_GOOGLE_WORDING.en.note, `${lang} note`);
    }
  }
});

test("a missing star rating never lowers the score and never flags a problem", () => {
  const withoutRating = page(`${NAP_BODY}<img src="team.jpg" alt="Our team in the bakery">`, SCHEMA_HEAD("Restaurant"));
  const withRating = page(`${NAP_BODY}<img src="team.jpg" alt="Our team in the bakery">`, SCHEMA_HEAD("Restaurant", {
    aggregateRating: { "@type": "AggregateRating", ratingValue: "4.9", reviewCount: "27" },
  }));
  const a = analyzeHtml(withoutRating, { url: "https://baeckerei.example/" });
  const b = analyzeHtml(withRating, { url: "https://baeckerei.example/" });
  assert.equal(a.score, b.score);
  const schema = a.foundByGoogle.checks.find((entry) => entry.id === "localbusiness-schema");
  assert.equal(schema.status, "pass");
  assert.equal(a.foundByGoogle.checks.some((entry) => /rating|stars?|reviews?/i.test(JSON.stringify(entry))), false);
  assert.equal(a.findings.some((entry) => /rating|stars?|reviews?/i.test(`${entry.id} ${entry.title} ${entry.why} ${entry.fix}`)), false);
});

test("cannot tell carries one check line and does not lower the score", () => {
  const ambiguous = checkOf(page(`${NAP_BODY}<img src="https://cdn.example.com/photo.jpg" alt="Shop">`), "real-photo");
  assert.equal(ambiguous.status, "cannot-tell");
  assert.match(ambiguous.fix, /check|check the photo|Open the page/i);
  assert.ok(ambiguous.fix.length > 20);

  const twoPlaces = page(`${NAP_BODY}<a href="/standorte/leipzig">Leipzig</a><a href="/standorte/dresden">Dresden</a><a href="/contact">Kontakt</a>`);
  const basePage = page(`${NAP_BODY}<a href="/contact">Kontakt</a>`);
  const base = analyzeHtml(basePage, { url: "https://baeckerei.example/" });
  const withCannotTell = analyzeHtml(twoPlaces, { url: "https://baeckerei.example/" });
  const town = withCannotTell.foundByGoogle.checks.find((entry) => entry.id === "town-clone-pages");
  assert.equal(town.status, "cannot-tell");
  assert.ok(town.fix.length > 20);
  // The group never changes the 100-point score; a cannot-tell is never a deduction.
  assert.deepEqual(withCannotTell.findings.map((entry) => entry.id), base.findings.map((entry) => entry.id));
  assert.equal(base.score, withCannotTell.score);
});
