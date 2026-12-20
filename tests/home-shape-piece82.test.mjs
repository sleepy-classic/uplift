// Uplift — piece 82: the home page is shaped to sell, from brief facts only.
// Order, comparison only with numbers, a real question list, routing fields,
// plain reading level and the 44 KB home budget.
import test from "node:test";
import assert from "node:assert/strict";
import { createSite } from "../shared/build.js";
import { extractFacts, findCities } from "../shared/facts.js";
import { checkFacts } from "../shared/facts-check.js";
import { buildFactVisibleText } from "../shared/build-facts.js";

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
    en: "a gym in Dresden, strength training and monthly pass, open 6:00 to 22:00",
    de: "ein Fitnessstudio in Dresden, Krafttraining und Monatskarte, geöffnet 6:00 bis 22:00",
  },
  price: {
    en: "a barber in Leipzig, haircut 25 EUR, beard trim 15 EUR, open 9:00 to 18:00",
    de: "ein Friseur in Leipzig, Haarschnitt 25 EUR, Bartpflege 15 EUR, geöffnet 9:00 bis 18:00",
  },
  none: {
    en: "a bakery, dark bread, friendly service",
    de: "eine Bäckerei, dunkles Brot, freundlicher Service",
  },
  duration: {
    en: "a gym in Dresden, day pass 1 day, monthly pass 30 days, open 6:00 to 22:00",
    de: "ein Fitnessstudio in Dresden, Tageskarte 1 Tag, Monatskarte 30 Tage, geöffnet 6:00 bis 22:00",
  },
  size: {
    en: "a bakery in Leipzig, loaf 500 g, cake 1 kg, open 6:30 to 18:00",
    de: "eine Bäckerei in Leipzig, Laib 500 g, Kuchen 1 kg, geöffnet 6:30 bis 18:00",
  },
  single: {
    en: "a barber in Leipzig, haircut 25 EUR, open 9:00 to 18:00",
    de: "ein Friseur in Leipzig, Haarschnitt 25 EUR, geöffnet 9:00 bis 18:00",
  },
};

const NUMBER_BRIEFS = new Set(["price", "duration", "size", "single"]);

function strip(html) {
  return String(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function sectionByBlock(html, name) {
  const re = new RegExp(`<section\\b[^>]*data-block="${name}"[^>]*>[\\s\\S]*?<\\/section>`);
  const match = html.match(re);
  assert.ok(match, `section ${name} exists`);
  return match[0];
}

function faqItems(html) {
  const section = sectionByBlock(html, "faq");
  return [...section.matchAll(/<article class="faq-item"><h3>([\s\S]*?)<\/h3><p>([\s\S]*?)<\/p><\/article>/g)]
    .map((match) => ({ q: strip(match[1]), qHtml: match[1], aHtml: match[2], a: strip(match[2]) }));
}

function sentencesOf(text) {
  const cleaned = String(text)
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "EMAIL")
    .replace(/\b\d{1,2}:\d{2}\b/g, "TIME");
  return cleaned.split(/[.!?]+(?:\s|$)/).map((part) => part.trim()).filter((part) => /[A-Za-zÄÖÜäöüß]/.test(part));
}

function digitGroups(text) {
  return [...String(text).matchAll(/\d+/g)].map((match) => match[0]);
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
  return { sentences: sentences.length, words: words.length, grade, avgSentence: words.length / Math.max(1, sentences.length), longShare };
}

function homeFor(name, lang, extra = {}) {
  return createSite({ brief: BRIEFS[name][lang], style: "brand", language: lang, ...extra });
}

function assertNoInventedNumbers(sectionText, brief, label) {
  const allowed = new Set(digitGroups(brief));
  for (const group of digitGroups(sectionText)) {
    assert.ok(allowed.has(group), `${label}: number ${group} comes from the brief`);
  }
}

test("home pages follow the selling order, with comparison only when the brief has a number", () => {
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const site = homeFor(name, lang);
      const html = site.files["index.html"];
      const blocks = [...html.matchAll(/data-block="([^"]+)"/g)].map((match) => match[1]);
      const expected = NUMBER_BRIEFS.has(name)
        ? ["hero", "problem", "matters", "compare", "faq", "contact", "contact-details", "cta"]
        : ["hero", "problem", "matters", "faq", "contact", "contact-details", "cta"];
      assert.deepEqual(blocks, expected, `${name}/${lang}: block order`);
      const hasCompare = blocks.includes("compare");
      assert.equal(hasCompare, NUMBER_BRIEFS.has(name), `${name}/${lang}: comparison only with a price, duration or size`);
      const surfaces = [...html.matchAll(/<section\b[^>]*class="([^"]*\bsurface-[ab]\b[^"]*)"[^>]*>/g)]
        .map((match) => (/\bsurface-a\b/.test(match[1]) ? "surface-a" : "surface-b"));
      assert.equal(surfaces[0], "surface-a", `${name}/${lang}: starts on surface a`);
      assert.equal(surfaces[surfaces.length - 1], "surface-a", `${name}/${lang}: ends on surface a`);
      for (let index = 1; index < surfaces.length; index += 1) {
        assert.notEqual(surfaces[index], surfaces[index - 1], `${name}/${lang}: surfaces alternate`);
      }
      assert.equal(surfaces.length, hasCompare ? 7 : 5, `${name}/${lang}: outer section count`);
      if (hasCompare) {
        const cta = sectionByBlock(html, "cta");
        assert.match(cta, /\bsurface-a\b/, `${name}/${lang}: final CTA is on the start surface`);
      } else {
        const contact = sectionByBlock(html, "contact");
        assert.match(contact, /\bsurface-a\b/, `${name}/${lang}: merged contact and CTA stay on surface a`);
        assert.match(contact, /<div class="cta-block" data-block="cta">/, `${name}/${lang}: final CTA sits inside the contact block`);
      }
      assert.match(html, /<a class="button" href="contact\.html">/, `${name}/${lang}: one final button to contact`);
      assert.equal((html.match(/class="button"/g) || []).length, 1, `${name}/${lang}: exactly one main button`);
    }
  }
});

test("the first block is a headline and one lede sentence that names the offer and answers an objection", () => {
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const brief = BRIEFS[name][lang];
      const site = homeFor(name, lang);
      const html = site.files["index.html"];
      const hero = sectionByBlock(html, "hero");
      const copy = hero.match(/<div class="hero-copy">([\s\S]*?)<\/div>/)?.[1] || "";
      assert.equal((copy.match(/<h1\b/g) || []).length, 1, `${name}/${lang}: one h1`);
      assert.equal((copy.match(/<p class="lede"/g) || []).length, 1, `${name}/${lang}: one lede paragraph`);
      assert.equal(strip(copy).replace(strip(copy.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/)?.[0] || ""), "").trim().split(/\s+/).filter(Boolean).length > 0, true);
      assert.doesNotMatch(copy, /<p(?! class="lede")/, `${name}/${lang}: no extra paragraph in the hero copy`);
      assert.doesNotMatch(hero, /fact-card|class="actions"/, `${name}/${lang}: no extra hero card or action links`);
      const lede = strip(copy.match(/<p class="lede">([\s\S]*?)<\/p>/)?.[1] || "");
      assert.equal(sentencesOf(lede).length, 1, `${name}/${lang}: the lede is one sentence`);
      assert.ok(lede.split(/\s+/).length >= 7, `${name}/${lang}: the lede says something useful`);
      assert.match(lede, /\s(?:so|damit)\s/i, `${name}/${lang}: the lede names the pay-off or objection it kills`);
      assertNoInventedNumbers(lede, brief, `${name}/${lang} lede`);
    }
  }
});

test("the problem block is a choice plus one question and never names the business", () => {
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const site = homeFor(name, lang);
      const html = site.files["index.html"];
      const problem = sectionByBlock(html, "problem");
      const text = strip(problem);
      assert.match(text, lang === "de" ? /^Zwei Möglichkeiten:/ : /^Two choices:/, `${name}/${lang}: starts with a two-choice line`);
      assert.match(text, lang === "de" ? / oder / : / or /, `${name}/${lang}: names both choices`);
      assert.equal((text.match(/\?/g) || []).length, 1, `${name}/${lang}: one question line`);
      assert.ok(text.endsWith("?"), `${name}/${lang}: the question closes the block`);
      assert.doesNotMatch(text, new RegExp(site.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), `${name}/${lang}: problem block does not name the business`);
      assert.doesNotMatch(problem, /<img|<svg|class="[^"]*icon/i, `${name}/${lang}: no icons in the problem block`);
    }
  }
});

test("the three things that matter most are three short titles and one sentence each, with no icons", () => {
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const site = homeFor(name, lang);
      const html = site.files["index.html"];
      const matters = sectionByBlock(html, "matters");
      assert.doesNotMatch(matters, /<img|<svg|class="[^"]*icon/i, `${name}/${lang}: no icons in the three things`);
      const items = [...matters.matchAll(/<article class="matter"><h3>([\s\S]*?)<\/h3><p>([\s\S]*?)<\/p><\/article>/g)];
      assert.equal(items.length, 3, `${name}/${lang}: three things`);
      for (const [, rawTitle, rawText] of items) {
        const title = strip(rawTitle);
        const text = strip(rawText);
        assert.ok(title.endsWith("?"), `${name}/${lang}: matter title is a visitor question: ${title}`);
        assert.ok(title.split(/\s+/).length <= 6, `${name}/${lang}: matter title is short: ${title}`);
        assert.equal(sentencesOf(text).length, 1, `${name}/${lang}: matter text is one sentence: ${text}`);
        assertNoInventedNumbers(text, BRIEFS[name][lang], `${name}/${lang} matter`);
      }
    }
  }
});

test("the comparison shows two options, exact brief examples and one assumption, without inventing a number", () => {
  for (const name of ["price", "duration", "size", "single", "none", "bakery", "law", "gym"]) {
    for (const lang of ["en", "de"]) {
      const brief = BRIEFS[name][lang];
      const site = homeFor(name, lang);
      const html = site.files["index.html"];
      if (!NUMBER_BRIEFS.has(name)) {
        assert.doesNotMatch(html, /data-block="compare"|class="compare-section"/, `${name}/${lang}: no comparison without a price, duration or size`);
        continue;
      }
      const compare = sectionByBlock(html, "compare");
      const text = strip(compare);
      assert.match(strip(compare.match(/<h2>([\s\S]*?)<\/h2>/)?.[1] || ""), /\?$/, `${name}/${lang}: comparison heading is a question`);
      const options = [...compare.matchAll(/<article class="compare-option">([\s\S]*?)<\/article>/g)];
      assert.equal(options.length, 2, `${name}/${lang}: two options side by side`);
      const labels = options.map(([, inner]) => strip(inner.match(/<p class="compare-label">([\s\S]*?)<\/p>/)?.[1] || ""));
      assert.deepEqual(labels, lang === "de" ? ["Wahl A", "Wahl B"] : ["Choice A", "Choice B"], `${name}/${lang}: plain option labels without digits`);
      const examples = options.map(([, inner]) => strip(inner.match(/<p class="compare-example">([\s\S]*?)<\/p>/)?.[1] || ""));
      assert.ok(examples[0], `${name}/${lang}: first exact example under the choice`);
      assert.ok(examples[1], `${name}/${lang}: second exact example under the choice`);
      assertNoInventedNumbers(text, brief, `${name}/${lang} comparison`);
      assert.equal((compare.match(/class="assumption"/g) || []).length, 1, `${name}/${lang}: one assumption line`);
      const assumption = strip(compare.match(/<p class="assumption">([\s\S]*?)<\/p>/)?.[1] || "");
      assert.match(assumption, lang === "de" ? /^Annahme:/ : /^Assumption:/, `${name}/${lang}: assumption is plain`);
      assert.equal(digitGroups(assumption).length, 0, `${name}/${lang}: assumption invents no number`);
    }
  }
  const priceEn = sectionByBlock(homeFor("price", "en").files["index.html"], "compare");
  assert.match(priceEn, /haircut 25 EUR/, "exact price example shown");
  assert.match(priceEn, /beard trim 15 EUR/, "second exact price example shown");
  assert.doesNotMatch(priceEn, /%|save|saving|spar|prozent/i, "no percentage or saving is invented");
  const single = sectionByBlock(homeFor("single", "en").files["index.html"], "compare");
  assert.match(single, /haircut 25 EUR/, "single price is exact");
  assert.match(single, /href="contact\.html">Ask us<\/a>/, "missing second price says Ask us with the contact link");
  assertNoInventedNumbers(strip(single), BRIEFS.single.en, "single price comparison");
});

test("the question list has at least six real questions, short answers and no invented facts", () => {
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const site = homeFor(name, lang);
      const html = site.files["index.html"];
      const brief = BRIEFS[name][lang];
      const items = faqItems(html);
      assert.ok(items.length >= 6, `${name}/${lang}: at least six questions`);
      assert.equal(new Set(items.map((item) => item.q.toLowerCase())).size, items.length, `${name}/${lang}: questions are distinct`);
      const briefDigits = new Set(digitGroups(brief));
      const briefCities = new Set(findCities(brief, { strict: true }).map((city) => city.toLowerCase()));
      for (const item of items) {
        assert.ok(item.q.endsWith("?"), `${name}/${lang}: FAQ heading is a question: ${item.q}`);
        assert.ok(item.q.split(/\s+/).length >= 3, `${name}/${lang}: FAQ heading is not a bare label: ${item.q}`);
        const count = sentencesOf(item.a).length;
        assert.ok(count >= 1 && count <= 2, `${name}/${lang}: answer is one or two sentences (${count}): ${item.a}`);
        for (const group of digitGroups(item.a)) {
          assert.ok(briefDigits.has(group), `${name}/${lang}: answer uses only brief numbers (${group}): ${item.a}`);
        }
        for (const city of findCities(item.a, { strict: true })) {
          assert.ok(briefCities.has(city.toLowerCase()), `${name}/${lang}: answer uses no city missing from the brief (${city})`);
        }
        if (/\bAsk us\b|\bFragen Sie uns\b/.test(item.a)) {
          assert.match(item.aHtml, /<a href="contact\.html">(?:Ask us|Fragen Sie uns)<\/a>/, `${name}/${lang}: Ask us carries the contact link`);
        }
        assert.doesNotMatch(item.a, /guarantee|garantiert|award|preisgekrönt|family-run|familienbetrieb|cheapest|günstigste|best in|beste\b|seit \d{4}|since \d{4}/i, `${name}/${lang}: no invented claim in an answer`);
      }
      const facts = checkFacts(extractFacts(brief), buildFactVisibleText(site.files));
      assert.ok(facts.every((fact) => fact.status === "kept"), `${name}/${lang}: every brief fact is kept on the built site`);
    }
  }
  const priceEn = faqItems(homeFor("price", "en").files["index.html"]);
  const priceAnswer = priceEn.find((item) => /cost/i.test(item.q));
  assert.match(priceAnswer.a, /haircut 25 EUR/, "price answer quotes the brief price");
  assert.match(priceAnswer.a, /beard trim 15 EUR/, "price answer quotes the second brief price");
  const bakeryEn = faqItems(homeFor("bakery", "en").files["index.html"]);
  assert.ok(bakeryEn.some((item) => item.a.includes("6:30–18:00")), "bakery answers use the brief hours");
  assert.ok(bakeryEn.some((item) => item.a.includes("Lindenstraße 14")), "bakery answers use the brief address");
  assert.ok(bakeryEn.some((item) => item.a.includes("0341 123456")), "bakery answers use the brief phone");
  const lawEn = faqItems(homeFor("law", "en").files["index.html"]);
  const visit = lawEn.find((item) => /come by/i.test(item.q));
  assert.match(visit.a, /Please note: No walk-ins\./, "law answer states the no walk-ins fact safely");
  assert.match(visit.aHtml, /href="contact\.html"/, "law unknown visit answer links to contact");
  const noneEn = faqItems(homeFor("none", "en").files["index.html"]);
  const unknown = noneEn.filter((item) => /do not list|do not offer/i.test(item.a));
  assert.ok(unknown.length >= 4, "a brief without facts uses Ask us answers");
  for (const item of unknown) {
    assert.match(item.aHtml, /<a href="contact\.html">Ask us<\/a>/, "every unknown answer links Ask us");
    assert.equal(digitGroups(item.a).length, 0, "a brief without numbers never gains a number in an answer");
  }
  const noneDe = faqItems(homeFor("none", "de").files["index.html"]);
  assert.ok(noneDe.some((item) => /nennen/.test(item.a) && /<a href="contact\.html">Fragen Sie uns<\/a>/.test(item.aHtml)), "German unknown answer links Fragen Sie uns");
});

test("the contact form asks the routing question first, shows one path and marks optional fields optional", () => {
  for (const name of ["bakery", "law", "gym", "price", "none", "duration", "size"]) {
    for (const lang of ["en", "de"]) {
      const site = homeFor(name, lang);
      const html = site.files["index.html"];
      const contact = sectionByBlock(html, "contact");
      const form = contact.match(/<form class="contact-form"[^>]*>[\s\S]*?<\/form>/)?.[0] || "";
      assert.ok(form, `${name}/${lang}: contact block has a form`);
      const hasTwoRoutes = name !== "none";
      if (hasTwoRoutes) {
        assert.match(form, /<fieldset class="route-choice"><legend>[^<]+\?<\/legend>/, `${name}/${lang}: routing question comes first`);
        assert.ok(form.indexOf("route-choice") < form.indexOf("route-fields"), `${name}/${lang}: question before the fields`);
        assert.ok(form.indexOf("type=\"radio\"") < form.indexOf("type=\"text\""), `${name}/${lang}: routing radios before text fields`);
        assert.equal((form.match(/type="radio"/g) || []).length, 2, `${name}/${lang}: two customer routes`);
        assert.equal((form.match(/ checked>/g) || []).length, 1, `${name}/${lang}: first route starts selected`);
        const groups = [...form.matchAll(/<div class="route-fields" data-route="([^"]+)"( hidden)?>([\s\S]*?)<\/div>\s*(?=<div class="route-fields"|<button)/g)];
        assert.equal(groups.length, 2, `${name}/${lang}: two path field groups`);
        assert.equal(groups[0][2], undefined, `${name}/${lang}: first path is visible`);
        assert.equal(Boolean(groups[1][2]), true, `${name}/${lang}: second path is hidden initially`);
        const labelsA = [...groups[0][3].matchAll(/<label for="[^"]+">([^<]+)<\/label>/g)].map((match) => match[1]);
        const labelsB = [...groups[1][3].matchAll(/<label for="[^"]+">([^<]+)<\/label>/g)].map((match) => match[1]);
        assert.notDeepEqual(labelsA, labelsB, `${name}/${lang}: each path shows its own fields`);
        assert.match(labelsA.join(" "), /\(optional\)/, `${name}/${lang}: path A optional field is marked`);
        assert.match(labelsB.join(" "), /\(optional\)/, `${name}/${lang}: path B optional field is marked`);
      } else {
        assert.doesNotMatch(form, /route-choice|type="radio"/, `${name}/${lang}: one customer kind asks no routing question`);
        assert.equal((form.match(/class="route-fields"/g) || []).length, 1, `${name}/${lang}: one field group`);
        assert.match(form, /Your message \(optional\)|Ihre Nachricht \(optional\)/, `${name}/${lang}: optional message is marked`);
      }
      const labels = new Map([...form.matchAll(/<label\b[^>]*for="([^"]+)"[^>]*>([\s\S]*?)<\/label>/g)].map((match) => [match[1], strip(match[2])]));
      const fields = [...form.matchAll(/<(input|textarea)\b([^>]*)>/g)];
      for (const [, tag, attributes] of fields) {
        if (/type="radio"/.test(attributes)) continue;
        const id = attributes.match(/id="([^"]+)"/)?.[1];
        assert.ok(id && labels.has(id), `${name}/${lang}: every field has a label`);
        const label = labels.get(id);
        const required = /\brequired\b/.test(attributes);
        if (required) assert.doesNotMatch(label, /optional/i, `${name}/${lang}: required field is not marked optional`);
        else assert.match(label, /\(optional\)/, `${name}/${lang}: optional field is marked optional: ${label}`);
        if (tag === "input") assert.match(attributes, /type="text"/, `${name}/${lang}: simple text field`);
      }
      assert.ok(form.indexOf("class=\"form-submit\"") > form.lastIndexOf("route-fields"), `${name}/${lang}: submit comes after fields`);
      const js = site.files["assets/site.js"];
      assert.match(js, /data-route-form/, "script handles the routing form");
      assert.match(js, /group\.hidden = !active/, "script hides the inactive path");
      assert.match(site.files["assets/style.css"], /:has\(input\[value="route-b"\]:checked\)/, "stylesheet can switch paths without scripting");
    }
  }
  const lawEn = sectionByBlock(homeFor("law", "en").files["index.html"], "contact");
  assert.match(lawEn, />\s*Contract law<\/label>/, "law path A uses the brief offer");
  assert.match(lawEn, />\s*Family law<\/label>/, "law path B uses the brief offer");
  const priceDe = sectionByBlock(homeFor("price", "de").files["index.html"], "contact");
  assert.match(priceDe, />\s*Haarschnitt<\/label>/, "German price path A uses the brief offer");
  assert.match(priceDe, />\s*Bartpflege<\/label>/, "German price path B uses the brief offer");
});

test("every heading is a visitor question or a plain claim, never a bare label", () => {
  const banned = /^(?:our features|features|our offer|what we offer|services|service|about|about us|a little about us|contact|come by or get in touch|offer|pricing|faq)$/i;
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const html = homeFor(name, lang).files["index.html"];
      const headings = [...html.matchAll(/<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/g)].map((match) => ({ level: Number(match[1][1]), text: strip(match[2]) }));
      assert.ok(headings.length >= 10, `${name}/${lang}: a text-led page has plenty of real headings`);
      for (const heading of headings) {
        assert.ok(heading.text.length > 0, `${name}/${lang}: heading is not empty`);
        assert.ok(!banned.test(heading.text.replace(/[.!?]+$/, "")), `${name}/${lang}: heading is not a bare label: ${heading.text}`);
        if (heading.level === 1) {
          assert.match(heading.text, /[.?]$/, `${name}/${lang}: h1 is a claim or question: ${heading.text}`);
          assert.ok(heading.text.split(/\s+/).length >= 2, `${name}/${lang}: h1 is not a bare word: ${heading.text}`);
        } else {
          assert.ok(heading.text.endsWith("?"), `${name}/${lang}: h${heading.level} is a visitor question: ${heading.text}`);
          assert.ok(heading.text.split(/\s+/).length >= 3, `${name}/${lang}: heading is not a bare label: ${heading.text}`);
        }
      }
    }
  }
});

test("generated home copy stays at a plain 5th to 7th grade reading level", () => {
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const html = homeFor(name, lang).files["index.html"];
      const main = html.replace(/^[\s\S]*?<main\b[^>]*>/, "").replace(/<\/main>[\s\S]*$/, "");
      const prose = strip(main.replace(/<form\b[\s\S]*?<\/form>/g, ""));
      const stats = readingStats(prose);
      assert.ok(stats.words > 120, `${name}/${lang}: enough copy to measure`);
      assert.ok(stats.avgSentence <= 12, `${name}/${lang}: average sentence is short (${stats.avgSentence.toFixed(1)} words)`);
      assert.ok(stats.longShare <= 0.18, `${name}/${lang}: most words are short (${(stats.longShare * 100).toFixed(0)}% long)`);
      assert.ok(stats.grade <= 7.5, `${name}/${lang}: reading grade is 7th grade or lower (${stats.grade.toFixed(1)})`);
      const sentences = sentencesOf(prose);
      const longest = Math.max(...sentences.map((sentence) => (sentence.match(/[A-Za-zÄÖÜäöüß]+/g) || []).length));
      assert.ok(longest <= 24, `${name}/${lang}: no sentence is a run-on (${longest} words)`);
    }
  }
});

test("the built home page stays inside the 44 KB budget and uses no added pictures", () => {
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const site = homeFor(name, lang);
      const bytes = new TextEncoder().encode(site.files["index.html"]).length;
      assert.ok(bytes <= 44 * 1024, `${name}/${lang}: home is ${bytes} bytes, inside 44 KB`);
      const html = site.files["index.html"];
      assert.doesNotMatch(html, /<img\b/, `${name}/${lang}: no picture is added to the home body`);
      assert.doesNotMatch(html, /<svg\b/, `${name}/${lang}: no icon is added to the home body`);
    }
  }
  for (const style of ["brand", "aurora", "neon", "solar", "chrome"]) {
    const bytes = new TextEncoder().encode(homeFor("bakery", "en", { style }).files["index.html"]).length;
    assert.ok(bytes <= 44 * 1024, `style ${style}: home inside 44 KB`);
  }
});
