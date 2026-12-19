// Uplift — the pricing page "what you keep" strip.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { COPY as PRICING_COPY, LANGS as PRICING_LANGS } from "../docs/assets/js/pricing-copy.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const ITEM_KEYS = ["keep.1", "keep.2", "keep.3", "keep.4"];
const KEEP_KEYS = [...ITEM_KEYS, "keep.note"];
const EN = {
  "keep.1": "Your web address stays yours",
  "keep.2": "Your code is yours, download it any time",
  "keep.3": "One fixed price, no credit meter",
  "keep.4": "No renewal price",
  "keep.note": "Prices are fixed monthly, and the code alone is 19 EUR one time.",
};

test("the four keep items and the note exist in all five languages with real translations", () => {
  assert.deepEqual(PRICING_LANGS, ["en", "de", "es", "fr", "tr"]);
  for (const key of KEEP_KEYS) {
    assert.equal(PRICING_COPY.en[key], EN[key], `English ${key} is exact`);
  }
  for (const lang of PRICING_LANGS) {
    for (const key of KEEP_KEYS) {
      const value = PRICING_COPY[lang][key];
      assert.ok(typeof value === "string" && value.trim().length > 0, `${lang}:${key} is present`);
      if (lang !== "en") {
        assert.notEqual(value, EN[key], `${lang}:${key} is not left in English`);
      }
    }
  }
});

test("each keep item stays short and the note uses the existing price numbers", () => {
  for (const lang of PRICING_LANGS) {
    for (const key of ITEM_KEYS) {
      const words = PRICING_COPY[lang][key].trim().split(/\s+/).length;
      assert.ok(words <= 8, `${lang}:${key} has ${words} words`);
    }
    assert.match(PRICING_COPY[lang]["keep.note"], /\b19\b/, `${lang}: note carries the 19 price`);
    assert.match(PRICING_COPY[lang]["keep.note"], /(EUR|€)/, `${lang}: note names the currency`);
  }
  const prices = {
    en: ["0 €", "24.99 €", "49.99 €", "The code for one site: 19 € once."],
    de: ["0 €", "24,99 €", "49,99 €", "Der Code für eine Seite: einmalig 19 €."],
    es: ["0 €", "24,99 €", "49,99 €", "El código de un sitio: 19 € una vez."],
    fr: ["0 €", "24,99 €", "49,99 €", "Le code pour un site : 19 € une fois."],
    tr: ["0 €", "24,99 €", "49,99 €", "Bir sitenin kodu: 19 € tek seferlik."],
  };
  for (const lang of PRICING_LANGS) {
    assert.deepEqual(
      [
        PRICING_COPY[lang]["plan.free.price"],
        PRICING_COPY[lang]["plan.premium.price"],
        PRICING_COPY[lang]["plan.max.price"],
        PRICING_COPY[lang]["code.title"],
      ],
      prices[lang],
      `${lang}: existing price strings did not change`,
    );
  }
});

test("the keep strip is static HTML under the plans and needs no script", async () => {
  const html = await read("docs/pricing.html");
  const start = html.indexOf('<section class="wrap keep-strip glass" data-keep-strip>');
  assert.ok(start > -1, "pricing HTML has the keep strip");
  const end = html.indexOf("</section>", start);
  assert.ok(end > start, "keep strip closes");
  const strip = html.slice(start, end + "</section>".length);
  assert.ok(html.indexOf('class="wrap plan-grid"') < start, "strip comes after the plans");
  assert.ok(html.indexOf('class="wrap code-line glass"') > end, "strip comes before the code line");

  assert.equal((strip.match(/<li\b/g) || []).length, 4, "strip has four items");
  for (const key of ITEM_KEYS) {
    assert.match(strip, new RegExp(`data-copy="${key.replace(".", "\\.")}">${EN[key].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}<`));
  }
  assert.doesNotMatch(strip, /<(?:script|img|svg|picture|source|noscript|button)\b/i, "strip has no script or image");
  assert.doesNotMatch(strip, /\b(?:onclick|onload|data-open-plan|hidden)\b/i, "strip needs no script to show");
  const note = html.slice(end + "</section>".length, html.indexOf("</p>", end) + 4);
  assert.match(note, /<p class="wrap keep-strip__note" data-copy="keep\.note">/);
  assert.ok(note.includes(EN["keep.note"]), "note has readable static English text");
});

test("the keep strip uses the existing glass, gold and type tokens with the three layouts", async () => {
  const css = await read("docs/assets/css/pricing.css");
  const start = css.indexOf("/* ------------------------------------------------------------ keep strip */");
  const end = css.indexOf("/* --------------------------------------------------------------- code line */");
  assert.ok(start > -1 && end > start, "pricing CSS has a keep strip block");
  const block = css.slice(start, end);
  assert.match(block, /grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(block, /var\(--accent\)/);
  assert.match(block, /var\(--panel-tint\)/);
  assert.match(block, /var\(--t-small\)/);
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i, "no new raw colour");
  assert.doesNotMatch(block, /font-family\s*:/i, "no new font");
  assert.doesNotMatch(block, /@keyframes|\banimation\s*:|\btransition\s*:/i, "no new animation");

  assert.match(css, /@media \(max-width: 900px\)\s*\{[\s\S]*?\.keep-strip__list\s*\{[\s\S]*?repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /@media \(max-width: 640px\)\s*\{[\s\S]*?\.keep-strip__list\s*\{[\s\S]*?grid-template-columns:\s*1fr/);
});

test("the new copy names no competitor", () => {
  const competitors = [
    "wix", "squarespace", "shopify", "webflow", "framer", "wordpress", "jimdo",
    "ionos", "hostinger", "godaddy", "lovable", "replit", "durable", "10web", "weebly", "tilda",
  ];
  for (const lang of PRICING_LANGS) {
    for (const key of KEEP_KEYS) {
      const value = PRICING_COPY[lang][key].toLowerCase();
      for (const name of competitors) {
        assert.ok(!value.includes(name), `${lang}:${key} names competitor ${name}`);
      }
    }
  }
});
