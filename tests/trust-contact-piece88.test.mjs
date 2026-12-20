// Uplift — piece 88: a trust block and a body contact block built only from brief facts.
import test from "node:test";
import assert from "node:assert/strict";
import { createSite, parseBrief } from "../shared/build.js";
import { extractFacts } from "../shared/facts.js";
import { checkFacts } from "../shared/facts-check.js";
import { buildFactVisibleText } from "../shared/build-facts.js";

const BRIEFS = {
  bakery: {
    en: "Bakery Sommer, dark bread, Lindenstraße 14, 04105 Leipzig, Mon-Fri 6:30-18:00, Sat 7:00-13:00, phone 0341 123456, since 1992",
    de: "Bäckerei Müller, dunkles Brot, Lindenstraße 14, 04105 Leipzig, Mo-Fr 6:30-18:00, Sa 7:00-13:00, Telefon 0341 123456, seit 1992",
  },
  heating: {
    en: "Heizung Schmidt, boiler service, in Dresden, own staff, since 1985, phone 0351 987654",
    de: "Heizung Schmidt, Heizungsservice, in Dresden, eigenes Team, seit 1985, Telefon 0351 987654",
  },
  gym: {
    en: "a gym in Hamburg, strength training",
    de: "ein Fitnessstudio in Hamburg, Krafttraining",
  },
  law: {
    en: "Kanzlei Weber, contract law, email hello@weber.example",
    de: "Kanzlei Weber, Vertragsrecht, E-Mail hallo@weber.example",
  },
  thin: {
    en: "Bakery Sommer, dark bread",
    de: "Bäckerei Sommer, dunkles Brot",
  },
};

const ALL_SIGNALS = {
  en: "Bakery Sommer, loaf 5 EUR, in Leipzig, own staff, since 1992, same-day reply",
  de: "Bäckerei Sommer, Laib 5 EUR, in Leipzig, eigenes Team, seit 1992, Antwort am selben Tag",
};

const site = (brief, lang, extra = {}) => createSite({ brief, style: "brand", language: lang, ...extra });

function strip(html) {
  return String(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const trustHtml = (html) => html.match(/<div class="trust-block" data-block="trust">[\s\S]*?<\/dl><\/div>/)?.[0] || "";
const contactHtml = (html) => html.match(/<dl class="contact-block" data-block="contact-details">[\s\S]*?<\/dl>/)?.[0] || "";

function trustItems(html) {
  return [...trustHtml(html).matchAll(/<div class="trust-item" data-trust="([^"]+)"><dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd><\/div>/g)]
    .map((match) => ({ key: match[1], name: strip(match[2]), text: strip(match[3]) }));
}

function contactRows(html) {
  return [...contactHtml(html).matchAll(/<div class="contact-row" data-contact-row="([^"]+)"><dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd><\/div>/g)]
    .map((match) => ({ key: match[1], label: strip(match[2]), html: match[3], text: strip(match[3]) }));
}

function surfacesOf(html) {
  return [...html.matchAll(/<section\b[^>]*class="([^"]*)"[^>]*>/g)]
    .map((match) => match[1].split(/\s+/).find((token) => /^surface-[ab]$/.test(token)) || "")
    .filter(Boolean);
}

function sentencesOf(text) {
  const cleaned = String(text)
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "EMAIL")
    .replace(/\b\d{1,2}:\d{2}\b/g, "TIME");
  return cleaned.split(/[.!?]+(?:\s|$)/).map((part) => part.trim()).filter((part) => /[A-Za-zÄÖÜäöüß]/.test(part));
}

function syllableCount(word) {
  let value = String(word).toLowerCase().replace(/[^a-zäöüß]/g, "");
  if (!value) return 0;
  if (value.length <= 3) return 1;
  value = value.replace(/[^laeiouyäöü]e$/, "").replace(/^y/, "");
  const groups = value.match(/[aeiouyäöü]+/g);
  return Math.max(1, groups ? groups.length : 1);
}

function readingStats(text) {
  const clean = String(text)
    .replace(/\b\d{1,2}:\d{2}(?:[–-]\d{1,2}:\d{2})?\b/g, "TIME")
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "EMAIL");
  const sentences = sentencesOf(clean);
  const words = clean.match(/[A-Za-zÄÖÜäöüß]+(?:[-’'][A-Za-zÄÖÜäöüß]+)*/g) || [];
  const syllables = words.reduce((total, word) => total + syllableCount(word), 0);
  const grade = 0.39 * (words.length / Math.max(1, sentences.length)) + 11.8 * (syllables / Math.max(1, words.length)) - 15.59;
  const longShare = words.filter((word) => syllableCount(word) >= 3).length / Math.max(1, words.length);
  return { grade, avgSentence: words.length / Math.max(1, sentences.length), longShare };
}

test("the trust block appears only with at least two brief promises and stays four at most", () => {
  for (const lang of ["en", "de"]) {
    const bakery = trustItems(site(BRIEFS.bakery[lang], lang).files["index.html"]);
    assert.deepEqual(bakery.map((item) => item.key), ["since", "local"], `${lang} bakery: only year and place`);
    assert.equal(bakery[0].name, lang === "de" ? "Seit 1992" : "Since 1992");
    assert.equal(bakery[1].name, lang === "de" ? "Vor Ort" : "Local");
    assert.ok(bakery.every((item) => sentencesOf(item.text).length >= 1 && sentencesOf(item.text).length <= 2));

    const heating = trustItems(site(BRIEFS.heating[lang], lang).files["index.html"]);
    assert.deepEqual(heating.map((item) => item.key), ["staff", "since", "local"], `${lang} heating: staff, year, place`);
    assert.equal(heating[0].name, lang === "de" ? "Eigenes Team" : "Own staff");

    const all = trustItems(site(ALL_SIGNALS[lang], lang).files["index.html"]);
    assert.deepEqual(all.map((item) => item.key), ["staff", "since", "local", "reply"], `${lang}: four promises maximum`);
    assert.equal(all.length, 4);
    assert.equal(all[3].name, lang === "de" ? "Antwort am selben Tag" : "Same-day reply");
    for (const item of all) {
      const count = sentencesOf(item.text).length;
      assert.ok(count >= 1 && count <= 2, `${lang} ${item.key}: one or two sentences`);
    }

    const two = trustItems(site(lang === "de" ? "eine Bäckerei in Leipzig, seit 2001" : "a bakery in Leipzig, since 2001", lang).files["index.html"]);
    assert.deepEqual(two.map((item) => item.key), ["since", "local"], `${lang}: two supported promises make a block`);

    for (const name of ["gym", "law", "thin"]) {
      const html = site(BRIEFS[name][lang], lang).files["index.html"];
      assert.equal(trustHtml(html), "", `${name}/${lang}: no trust block without two promises`);
      assert.doesNotMatch(html, /data-block="trust"|class="trust-block"/, `${name}/${lang}: no trust markup`);
    }
  }
});

test("the trust block never claims a promise type the brief did not give", () => {
  for (const lang of ["en", "de"]) {
    const bakery = trustHtml(site(BRIEFS.bakery[lang], lang).files["index.html"]);
    assert.match(bakery, /since 1992|seit 1992/i);
    assert.doesNotMatch(bakery, /data-trust="staff"|data-trust="reply"/, `${lang}: no own staff or reply promise without the fact`);
    assert.doesNotMatch(bakery, /guarantee|garantiert|insured|versichert|certified|zertifiziert|award|preisgekrönt/i, `${lang}: no invented claim`);

    const law = trustHtml(site(BRIEFS.law[lang], lang).files["index.html"]);
    assert.equal(law, "", `${lang}: email alone is not a promise`);
    const thin = trustHtml(site(BRIEFS.thin[lang], lang).files["index.html"]);
    assert.equal(thin, "", `${lang}: name and service give no promise`);

    const pickup = lang === "de"
      ? "eine Bäckerei in Leipzig, seit 2001, Abholung am selben Tag"
      : "a bakery in Leipzig, since 2001, same-day pickup";
    assert.doesNotMatch(trustHtml(site(pickup, lang).files["index.html"]), /data-trust="reply"/, `${lang}: same-day pickup is not a reply promise`);

    const staff = lang === "de"
      ? "eine Bäckerei in Leipzig, seit 2001, wir erledigen die Arbeit selbst"
      : "a bakery in Leipzig, since 2001, we do the work ourselves";
    assert.match(trustHtml(site(staff, lang).files["index.html"]), /data-trust="staff"/, `${lang}: the business doing the work is own staff`);

    const reply = lang === "de"
      ? "eine Bäckerei in Leipzig, seit 2001, wir antworten innerhalb von 2 Stunden"
      : "a bakery in Leipzig, since 2001, we reply within 2 hours";
    const replyTrust = trustHtml(site(reply, lang).files["index.html"]);
    assert.match(replyTrust, /data-trust="reply"/, `${lang}: a promised reply time is used`);
    assert.match(replyTrust, lang === "de" ? /2 Stunden/ : /2 hours/);
  }
});

test("the contact block shows one labelled row per fact the brief gives", () => {
  for (const lang of ["en", "de"]) {
    const de = lang === "de";
    const cases = [
      { name: "bakery", keys: ["business", "address", "phone", "hours"], business: de ? "Bäckerei Müller" : "Bakery Sommer" },
      { name: "heating", keys: ["business", "phone"], business: "Heizung Schmidt" },
      { name: "gym", keys: ["business"], business: de ? "Fitnessstudio Hamburg" : "Gym in Hamburg" },
      { name: "law", keys: ["business", "email"], business: "Kanzlei Weber" },
      { name: "thin", keys: ["business"], business: de ? "Bäckerei Sommer" : "Bakery Sommer" },
    ];
    for (const item of cases) {
      const html = site(BRIEFS[item.name][lang], lang).files["index.html"];
      const rows = contactRows(html);
      assert.ok(rows.length >= 1, `${item.name}/${lang}: contact block exists`);
      assert.deepEqual(rows.map((row) => row.key), item.keys, `${item.name}/${lang}: rows follow the facts`);
      assert.equal(rows[0].text, item.business, `${item.name}/${lang}: business row uses the brief name`);
      for (const row of rows) {
        assert.ok(row.label.length >= 2, `${item.name}/${lang}: ${row.key} has a label`);
        assert.ok(row.text.length > 0, `${item.name}/${lang}: ${row.key} has a value`);
      }
    }

    const bakeryHtml = site(BRIEFS.bakery[lang], lang).files["index.html"];
    const bakeryRows = contactRows(bakeryHtml);
    const address = bakeryRows.find((row) => row.key === "address");
    assert.match(address.text, /Lindenstraße 14, 04105 Leipzig/);
    assert.match(address.html, /class="location-block" data-location id="location"/);
    assert.match(address.html, /class="route-link"/);
    assert.doesNotMatch(bakeryHtml, /data-contact-row="email"/, `${lang}: no email row without an email`);

    const phone = bakeryRows.find((row) => row.key === "phone");
    const phoneLabel = de ? `Anrufen: 0341 123456` : `Call 0341 123456`;
    assert.ok(phone.html.includes(`href="tel:0341123456"`), `${lang}: phone is a tap link`);
    assert.ok(phone.html.includes(`aria-label="${phoneLabel}"`), `${lang}: phone link states the action`);
    assert.match(phone.text, /0341 123456/);

    const lawHtml = site(BRIEFS.law[lang], lang).files["index.html"];
    const email = contactRows(lawHtml).find((row) => row.key === "email");
    const emailAddress = de ? "hallo@weber.example" : "hello@weber.example";
    const emailLabel = de ? `E-Mail an ${emailAddress}` : `Email ${emailAddress}`;
    assert.ok(email.html.includes(`href="mailto:${emailAddress}"`), `${lang}: email is a link`);
    assert.ok(email.html.includes(`aria-label="${emailLabel}"`), `${lang}: email link states the action`);
    assert.equal(email.text, emailAddress);

    for (const name of ["gym", "thin"]) {
      const html = site(BRIEFS[name][lang], lang).files["index.html"];
      assert.doesNotMatch(html, /data-contact-row="(?:address|email|phone|hours)"/, `${name}/${lang}: no contact row without the fact behind it`);
    }
    const heatingHtml = site(BRIEFS.heating[lang], lang).files["index.html"];
    assert.doesNotMatch(heatingHtml, /data-contact-row="address"/, `${lang}: heating firm has no address row without an address`);
    assert.match(heatingHtml, /data-contact-row="phone"/, `${lang}: heating firm still shows its phone`);
  }
});

test("the contact hours line matches the hours table and the brief summary", () => {
  for (const lang of ["en", "de"]) {
    const brief = BRIEFS.bakery[lang];
    const html = site(brief, lang).files["index.html"];
    const hoursRow = contactRows(html).find((row) => row.key === "hours");
    const parsed = parseBrief(brief, lang);
    assert.equal(hoursRow.text, parsed.hours, `${lang}: hours row uses the parsed brief summary`);
    assert.equal(hoursRow.text, lang === "de"
      ? "Montag–Freitag 6:30–18:00, Samstag 7:00–13:00"
      : "Monday–Friday 6:30–18:00, Saturday 7:00–13:00");
    const table = html.match(/<table class="hours-table">[\s\S]*?<\/table>/)?.[0] || "";
    assert.ok(table, `${lang}: hours table stays in the body`);
    const tableRows = [...table.matchAll(/<tr[^>]*><th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><\/tr>/g)]
      .map((match) => ({ day: match[1], time: match[2] }));
    assert.ok(tableRows.length >= 6, `${lang}: table has the known days`);
    for (const time of new Set(tableRows.map((row) => row.time))) {
      assert.ok(hoursRow.text.includes(time), `${lang}: hours line includes table time ${time}`);
    }
    for (const time of hoursRow.text.match(/\d{1,2}:\d{2}–\d{1,2}:\d{2}/g) || []) {
      assert.ok(tableRows.some((row) => row.time === time), `${lang}: hours line time ${time} comes from the table`);
    }
  }
});

test("the blocks sit in the right order, keep rhythm, stay separate from the footer and fit the budget", () => {
  for (const lang of ["en", "de"]) {
    for (const name of Object.keys(BRIEFS)) {
      const brief = BRIEFS[name][lang];
      const built = site(brief, lang);
      const html = built.files["index.html"];
      assert.ok(Buffer.byteLength(html) <= 44 * 1024, `${name}/${lang}: home stays inside 44 KB`);

      const facts = checkFacts(extractFacts(brief), buildFactVisibleText(built.files));
      assert.ok(facts.every((fact) => fact.status === "kept"), `${name}/${lang}: all brief facts stay on the site`);

      const surfaces = surfacesOf(html);
      assert.equal(surfaces[0], "surface-a", `${name}/${lang}: starts on surface a`);
      assert.equal(surfaces[surfaces.length - 1], "surface-a", `${name}/${lang}: final CTA closes on surface a`);
      for (let index = 1; index < surfaces.length; index += 1) {
        assert.notEqual(surfaces[index], surfaces[index - 1], `${name}/${lang}: surfaces alternate`);
      }
      assert.equal((html.match(/class="button"/g) || []).length, 1, `${name}/${lang}: one main button`);
      for (const match of html.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
        assert.ok((match[2].match(/class="accent-word"/g) || []).length <= 1, `${name}/${lang}: at most one accent word in a headline`);
      }

      const faqAt = html.indexOf('data-block="faq"');
      const contactAt = html.indexOf('data-block="contact-details"');
      const ctaAt = html.indexOf('data-block="cta"');
      assert.ok(faqAt >= 0 && contactAt > faqAt && ctaAt > contactAt, `${name}/${lang}: contact block sits after FAQ and before final CTA`);
      const matterAt = html.indexOf('data-block="matters"');
      const trustAt = html.indexOf('data-block="trust"');
      const nextAt = Math.min(...[html.indexOf('data-block="compare"'), faqAt].filter((value) => value >= 0));
      if (trustAt >= 0) assert.ok(matterAt < trustAt && trustAt < nextAt, `${name}/${lang}: trust block sits after the three things and before compare or FAQ`);

      const footerAt = html.indexOf('<footer class="site-footer">');
      assert.ok(contactAt < footerAt, `${name}/${lang}: body contact block is separate from the footer`);
      const footer = html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0] || "";
      assert.ok(footer, `${name}/${lang}: footer stays`);

      const blocks = `${trustHtml(html)}${contactHtml(html)}`;
      assert.doesNotMatch(blocks, /<img|<svg|class="[^"]*icon/i, `${name}/${lang}: no icons in the new blocks`);
      assert.doesNotMatch(blocks, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, `${name}/${lang}: no emoji in the new blocks`);

      const main = html.replace(/^[\s\S]*?<main\b[^>]*>/, "").replace(/<\/main>[\s\S]*$/, "");
      const prose = strip(main.replace(/<form\b[\s\S]*?<\/form>/g, ""));
      const stats = readingStats(prose);
      assert.ok(stats.avgSentence <= 12, `${name}/${lang}: average sentence stays short (${stats.avgSentence.toFixed(1)})`);
      assert.ok(stats.longShare <= 0.18, `${name}/${lang}: most words stay short (${(stats.longShare * 100).toFixed(0)}%)`);
      assert.ok(stats.grade <= 7.5, `${name}/${lang}: reading grade stays at 7th grade or lower (${stats.grade.toFixed(1)})`);
    }

    const all = site(ALL_SIGNALS[lang], lang).files["index.html"];
    const order = [...all.matchAll(/data-block="([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(order, ["hero", "problem", "matters", "trust", "compare", "faq", "contact", "contact-details", "cta"], `${lang}: full block order`);
    const allFooter = all.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0] || "";
    assert.ok(allFooter.includes("Bakery Sommer") || allFooter.includes("Bäckerei Sommer"), `${lang}: footer still names the business`);
  }
});
