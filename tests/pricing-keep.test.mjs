// Uplift piece 83 — the three billing facts block above the plans.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { COPY as PRICING_COPY, LANGS as PRICING_LANGS } from "../docs/assets/js/pricing-copy.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const ITEM_KEYS = ["trust.1", "trust.2", "trust.3"];
const EN = {
  "trust.1": "Pay monthly, cancel when you want.",
  "trust.2": "No 12 or 48 months up front.",
  "trust.3": "The code is yours either way.",
};

test("the three billing facts exist in all five languages with real translations", () => {
  assert.deepEqual(PRICING_LANGS, ["en", "de", "es", "fr", "tr"]);
  for (const key of ITEM_KEYS) assert.equal(PRICING_COPY.en[key], EN[key], `English ${key} is exact`);
  for (const lang of PRICING_LANGS) {
    for (const key of ITEM_KEYS) {
      const value = PRICING_COPY[lang][key];
      assert.ok(typeof value === "string" && value.trim().length > 0, `${lang}:${key} is present`);
      if (lang !== "en") assert.notEqual(value, EN[key], `${lang}:${key} is not left in English`);
      const words = value.trim().split(/\s+/).length;
      assert.ok(words <= 10, `${lang}:${key} has ${words} words`);
    }
  }
});

test("the trust block is static HTML above the plans and needs no script or icons", async () => {
  const html = await read("docs/pricing.html");
  const start = html.indexOf('<section class="wrap keep-strip glass" data-trust-block');
  assert.ok(start > -1, "pricing HTML has the trust block");
  const end = html.indexOf("</section>", start);
  assert.ok(end > start, "trust block closes");
  const block = html.slice(start, end + "</section>".length);
  assert.ok(start < html.indexOf('class="wrap plan-grid"'), "trust block comes above the plans");
  assert.equal((block.match(/<li\b/g) || []).length, 3, "block has three items");
  for (const key of ITEM_KEYS) {
    assert.match(block, new RegExp(`data-copy="${key.replace(".", "\\.")}">${EN[key].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}<`));
  }
  assert.doesNotMatch(block, /<(?:script|img|svg|picture|source|noscript|button)\b/i, "block has no script or image");
  assert.doesNotMatch(block, /\b(?:onclick|onload|data-open-plan|hidden)\b/i, "block needs no script to show");
});

test("the trust block uses the existing glass, accent and type tokens with the three layouts", async () => {
  const css = await read("docs/assets/css/pricing.css");
  const start = css.indexOf("/* ------------------------------------------------------------ keep strip */");
  const end = css.indexOf("/* --------------------------------------------------------------- code line */");
  assert.ok(start > -1 && end > start, "pricing CSS has a keep strip block");
  const block = css.slice(start, end);
  assert.match(block, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(block, /var\(--accent\)/);
  assert.match(block, /var\(--panel-tint\)/);
  assert.match(block, /var\(--t-small\)/);
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i, "no new raw colour");
  assert.doesNotMatch(block, /font-family\s*:/i, "no new font");
  assert.doesNotMatch(block, /@keyframes|\banimation\s*:|\btransition\s*:/i, "no new animation");
  assert.match(css, /@media \(max-width: 900px\)\s*\{[\s\S]*?\.keep-strip__list\s*\{[\s\S]*?grid-template-columns:\s*1fr/);
});

test("pricing copy names no competitor anywhere", () => {
  const competitors = [
    "wix", "squarespace", "shopify", "webflow", "framer", "wordpress", "jimdo",
    "ionos", "hostinger", "godaddy", "lovable", "replit", "durable", "10web", "weebly", "tilda",
  ];
  for (const lang of PRICING_LANGS) {
    for (const [key, value] of Object.entries(PRICING_COPY[lang])) {
      const lower = String(value).toLowerCase();
      for (const name of competitors) {
        assert.ok(!lower.includes(name), `${lang}:${key} names competitor ${name}`);
      }
    }
  }
});
