// Uplift — piece 85: local shop parts from brief facts only.
import test from "node:test";
import assert from "node:assert/strict";
import { createSite, parseBrief, PAGE_FILES } from "../shared/build.js";
import { extractFacts } from "../shared/facts.js";
import { checkFacts } from "../shared/facts-check.js";
import { buildFactVisibleText } from "../shared/build-facts.js";
import { parseOpeningHours } from "../shared/opening-hours.js";

const BRIEFS = {
  bakery: {
    en: "a bakery in Leipzig, dark bread, Lindenstraße 14, 04105 Leipzig, Mon-Fri 6:30-18:00, Sat 7:00-13:00, phone 0341 123456, since 1992, 15 sorts, 3 branches",
    de: "eine Bäckerei in Leipzig, dunkles Brot, Lindenstraße 14, 04105 Leipzig, Mo-Fr 6:30-18:00, Sa 7:00-13:00, Telefon 0341 123456, seit 1992, 15 Sorten, 3 Filialen",
  },
  law: {
    en: "a law firm in Leipzig, contract law and family law, email hello@kanzlei.example",
    de: "eine Anwaltskanzlei in Leipzig, Vertragsrecht und Familienrecht, E-Mail hallo@kanzlei.example",
  },
  gym: {
    en: "a gym in Dresden, strength training and monthly pass, phone 0351 987654, open 6:00 to 22:00",
    de: "ein Fitnessstudio in Dresden, Krafttraining und Monatskarte, Telefon 0351 987654, geöffnet 6:00 bis 22:00",
  },
  none: {
    en: "a bakery in Leipzig, dark bread",
    de: "eine Bäckerei in Leipzig, dunkles Brot",
  },
};

const site = (name, lang, briefOverride = "") => createSite({
  brief: briefOverride || BRIEFS[name][lang],
  style: "brand",
  language: lang,
});

const header = (html) => html.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0] || "";
const footer = (html) => html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0] || "";
const contact = (html) => html.match(/<section\b[^>]*data-block="contact"[\s\S]*?<\/section>/)?.[0] || "";

test("the top bar action follows the brief contact details and never becomes a menu", () => {
  for (const lang of ["en", "de"]) {
    const phoneSite = site("bakery", lang);
    const phoneHeader = header(phoneSite.files["index.html"]);
    assert.match(phoneHeader, /<a class="header-action" data-header-action="phone" href="tel:0341123456">/);
    assert.match(phoneHeader, lang === "de" ? />Zum Bestellen anrufen<\/a>/ : />Call to order<\/a>/);
    assert.doesNotMatch(phoneHeader, /<button|aria-expanded|menu/i, `${lang}: no menu button in the top bar`);

    const emailSite = site("law", lang);
    const emailHeader = header(emailSite.files["index.html"]);
    const emailAddress = lang === "de" ? "hallo@kanzlei.example" : "hello@kanzlei.example";
    assert.match(emailHeader, new RegExp(`<a class="header-action" data-header-action="email" href="mailto:${emailAddress.replace(".", "\\.")}">`));
    assert.match(emailHeader, lang === "de" ? />E-Mail schreiben<\/a>/ : />Email us<\/a>/);
    assert.doesNotMatch(emailHeader, /tel:|<button|menu/i);

    const noneSite = site("none", lang);
    const noneHeader = header(noneSite.files["index.html"]);
    assert.doesNotMatch(noneHeader, /header-action|data-header-action|<button|menu/i);
    assert.match(noneHeader, /<nav class="site-nav"/, `${lang}: current navigation stays`);

    assert.match(noneSite.files["assets/style.css"], /\.header-action\s*\{[^}]*min-height:\s*44px/);
  }
  const lawEmail = site("law", "en");
  assert.match(header(lawEmail.files["index.html"]), /Email us/);
  assert.doesNotMatch(header(lawEmail.files["index.html"]), /Call us|Call to order/);
});

test("the hours table uses one row per known day and does not invent a missing day", () => {
  for (const lang of ["en", "de"]) {
    const html = site("bakery", lang).files["index.html"];
    const table = html.match(/<table class="hours-table">[\s\S]*?<\/table>/)?.[0] || "";
    assert.ok(table, `${lang}: hours table exists`);
    const rows = [...table.matchAll(/<tr[^>]*><th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><\/tr>/g)].map((match) => [match[1], match[2]]);
    assert.deepEqual(rows.map((row) => row[0]), lang === "de"
      ? ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"]
      : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
    assert.equal(rows.length, 6, `${lang}: Sunday is missing from the brief, so no Sunday row`);
    assert.ok(rows.every((row) => row[1] === "6:30–18:00" || row[1] === "7:00–13:00"));
    assert.doesNotMatch(table, /Sunday|Sonntag/, `${lang}: no invented day`);
  }
  const parsed = parseOpeningHours("a bakery, Mon-Fri 6:30-18:00, Sat 7:00-13:00", "en");
  assert.deepEqual(parsed.rows.map((row) => row.key), ["mon", "tue", "wed", "thu", "fri", "sat"]);
});

test("a closed day shows as Closed and a plain time range invents no weekdays", () => {
  const closedEn = site("bakery", "en", "a bakery in Leipzig, Mon-Sat 6:30-18:00, Sun closed").files["index.html"];
  assert.match(closedEn, /<tr class="is-closed"><th scope="row">Sunday<\/th><td>Closed<\/td><\/tr>/);
  const closedDe = site("bakery", "de", "eine Bäckerei in Leipzig, Mo-Sa 6:30-18:00, So geschlossen").files["index.html"];
  assert.match(closedDe, /<tr class="is-closed"><th scope="row">Sonntag<\/th><td>Geschlossen<\/td><\/tr>/);

  const plain = site("gym", "en").files["index.html"];
  const table = plain.match(/<table class="hours-table">[\s\S]*?<\/table>/)?.[0] || "";
  assert.match(table, /<th scope="row">Hours<\/th><td>6:00–22:00<\/td>/);
  assert.doesNotMatch(table, /Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday/);
});

test("the location block exists only with an address and its route link encodes the address", () => {
  for (const lang of ["en", "de"]) {
    const withAddress = site("bakery", lang);
    const home = withAddress.files["index.html"];
    assert.match(home, /<div class="location-block" data-location id="location">/);
    assert.match(home, /Lindenstraße 14, 04105 Leipzig/);
    const link = home.match(/<a class="route-link" href="([^"]+)"[^>]*>(?:Open route|Route öffnen)<\/a>/);
    assert.ok(link, `${lang}: route link exists`);
    assert.ok(link[1].includes("query=Lindenstra%C3%9Fe%2014%2C%2004105%20Leipzig"), `${lang}: address is URL-encoded`);
    assert.match(link[1], /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=/);
    assert.doesNotMatch(home, /<iframe|maps\.googleapis|google\.com\/maps\/embed/i, `${lang}: no map loads before a click`);

    for (const name of ["law", "gym", "none"]) {
      const html = site(name, lang).files["index.html"];
      assert.doesNotMatch(html, /class="location-block"|data-location|class="route-link"/, `${name}/${lang}: no address means no location block`);
    }
  }
});

test("the footer repeats address, phone, email and hours on every page", () => {
  for (const lang of ["en", "de"]) {
    const bakery = site("bakery", lang);
    for (const file of PAGE_FILES) {
      const foot = footer(bakery.files[file]);
      assert.match(foot, new RegExp(lang === "de" ? "Adresse" : "Address"));
      assert.match(foot, /Lindenstraße 14, 04105 Leipzig/);
      assert.match(foot, /href="tel:0341123456"/);
      assert.match(foot, /0341 123456/);
      assert.match(foot, lang === "de" ? /Montag/ : /Monday/);
      assert.match(foot, /6:30–18:00/);
      assert.match(foot, lang === "de" ? /Samstag/ : /Saturday/);
    }
    const bakeryHome = bakery.files["index.html"];
    assert.match(bakeryHome, /class="footer-hours"/);

    const law = site("law", lang).files["index.html"];
    assert.match(footer(law), new RegExp(`href="mailto:${(lang === "de" ? "hallo@kanzlei.example" : "hello@kanzlei.example").replace(".", "\\.")}"`));
    assert.doesNotMatch(footer(law), /href="tel:|class="footer-hours"/);

    const gym = site("gym", lang).files["index.html"];
    assert.match(footer(gym), /href="tel:0351987654"/);
    assert.match(footer(gym), /6:00–22:00/);
    assert.doesNotMatch(footer(gym), /class="location-block"/);

    const none = site("none", lang).files["index.html"];
    assert.doesNotMatch(footer(none), /footer-contact|footer-hours|placeholder/i, `${lang}: no invented footer details`);
  }
});

test("counts are shown in plain words only when the brief gives them", () => {
  for (const lang of ["en", "de"]) {
    const withCounts = site("bakery", lang).files["index.html"];
    const strip = withCounts.match(/<ul class="brief-counts"[\s\S]*?<\/ul>/)?.[0] || "";
    assert.ok(strip, `${lang}: count strip exists`);
    if (lang === "en") {
      assert.match(strip, /<li>since 1992<\/li>/);
      assert.match(strip, /<li>15 sorts<\/li>/);
      assert.match(strip, /<li>3 branches<\/li>/);
    } else {
      assert.match(strip, /<li>seit 1992<\/li>/);
      assert.match(strip, /<li>15 Sorten<\/li>/);
      assert.match(strip, /<li>3 Filialen<\/li>/);
    }
    const none = site("none", lang).files["index.html"];
    assert.doesNotMatch(none, /class="brief-counts"|since \d{4}|seit \d{4}|\d+\s+(?:sorts?|Sorten|branches|Filialen)/, `${lang}: no invented count`);
  }
  const onlyOne = site("bakery", "en", "a bakery in Leipzig, 15 sorts of bread").files["index.html"];
  assert.match(onlyOne, /<li>15 sorts<\/li>/);
  assert.doesNotMatch(onlyOne, /since 1992|3 branches/);
});

test("reviews appear only when the brief supplies text, name and source", () => {
  for (const lang of ["en", "de"]) {
    const none = site("none", lang).files["index.html"];
    assert.doesNotMatch(none, /class="brief-review"|data-review|blockquote/i, `${lang}: no review without a supplied one`);
  }
  const supplied = site("none", "en", 'a bakery in Leipzig, dark bread, review by Anna Müller from Google: "Best bread in town."');
  assert.match(supplied.files["index.html"], /<figure class="brief-review" data-review>/);
  assert.match(supplied.files["index.html"], /Best bread in town\./);
  assert.match(supplied.files["index.html"], /— Anna Müller, Google/);

  const quoted = site("none", "en", 'a bakery in Leipzig, dark bread. "Best bread in town." — Anna Müller, Google');
  assert.match(quoted.files["index.html"], /— Anna Müller, Google/);

  const incomplete = site("none", "en", 'a bakery in Leipzig, dark bread, review: "Best bread in town."');
  assert.doesNotMatch(incomplete.files["index.html"], /class="brief-review"/, "a quote without a name and source is not a review");
});

test("the new parts stay inside the 44 KB home budget and keep brief facts", () => {
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const built = site(name, lang);
      const home = built.files["index.html"];
      assert.ok(Buffer.byteLength(home) <= 44 * 1024, `${name}/${lang}: home is ${Buffer.byteLength(home)} bytes`);
      const results = checkFacts(extractFacts(BRIEFS[name][lang]), buildFactVisibleText(built.files));
      assert.ok(results.every((fact) => fact.status === "kept"), `${name}/${lang}: every brief fact is kept`);
    }
  }
  const reviewSite = site("none", "en", 'a bakery in Leipzig, dark bread, review by Anna Müller from Google: "Best bread in town."');
  assert.ok(Buffer.byteLength(reviewSite.files["index.html"]) <= 44 * 1024);
  assert.equal(parseBrief("a bakery in Leipzig, dark bread", "en").counts.length, 0);
});
