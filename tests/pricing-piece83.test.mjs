// Uplift piece 83 — the pricing page tells the truth about three prices.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseHTML } from "linkedom";
import { CODE_PRICE, PLANS } from "../shared/plans.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");
const clean = (value) => String(value || "").replace(/\s+/g, " ").trim();

const competitors = [
  "wix", "squarespace", "shopify", "webflow", "framer", "wordpress", "jimbo", "jimdo",
  "ionos", "hostinger", "godaddy", "lovable", "replit", "durable", "10web", "weebly", "tilda",
];

test("three plans sit in order with the exact prices and limits", async () => {
  const html = await read("docs/pricing.html");
  const { document } = parseHTML(html);
  const cards = [...document.querySelectorAll("[data-plan-card]")];
  assert.deepEqual(cards.map((card) => card.getAttribute("data-plan-card")), ["free", "premium", "max"]);

  const expected = {
    free: { name: "Free", price: "0 €", cadence: "forever", limit: "One build a month" },
    premium: { name: "Premium", price: "24.99 €", cadence: "a month", limit: "Five builds a month" },
    max: { name: "Max", price: "49.99 €", cadence: "a month", limit: "No build limit" },
  };
  for (const card of cards) {
    const key = card.getAttribute("data-plan-card");
    const text = clean(card.textContent);
    assert.ok(text.includes(expected[key].name), `${key}: name`);
    assert.ok(text.includes(expected[key].price), `${key}: price`);
    assert.ok(text.includes(expected[key].cadence), `${key}: cadence`);
    assert.ok(text.includes(expected[key].limit), `${key}: limit`);
  }
  assert.equal(PLANS.premium.price, 24.99);
  assert.equal(PLANS.max.price, 49.99);
  assert.equal(CODE_PRICE, 19);
  assert.match(clean(document.body.textContent), /The code for one site: 19 € once\./);
  assert.ok(html.indexOf("data-plan-card=\"free\"") < html.indexOf("data-plan-card=\"premium\""));
  assert.ok(html.indexOf("data-plan-card=\"premium\"") < html.indexOf("data-plan-card=\"max\""));
  assert.ok(html.indexOf("data-plan-card=\"max\"") < html.indexOf("class=\"wrap code-line glass\""));
});

test("the Free card names what Free really includes and does not claim the code is free", async () => {
  const html = await read("docs/pricing.html");
  const { document } = parseHTML(html);
  const free = document.querySelector('[data-plan-card="free"]');
  const text = clean(free.textContent);
  assert.ok(text.includes("1 site on your Uplift address"));
  assert.ok(text.includes("The “Made with Uplift” badge stays"));
  assert.ok(text.includes("Share page and wall"));
  assert.ok(text.includes("No code download; the code is 19 EUR once"));
  assert.ok(text.includes("0 €"));
  assert.ok(text.includes("forever"));
  assert.doesNotMatch(text, /code is included/i, "Free does not claim the included code that Premium has");
  assert.ok(text.includes("keep the code for 19 EUR"), "Free points to the 19 EUR code path");
});

test("every plan limit has its reason in the same breath", async () => {
  const html = await read("docs/pricing.html");
  const { document } = parseHTML(html);
  for (const key of ["free", "premium", "max"]) {
    const card = document.querySelector(`[data-plan-card="${key}"]`);
    const limit = clean(card.querySelector(`[data-copy="plan.${key}.limit"]`)?.textContent);
    const reason = clean(card.querySelector(`[data-copy="plan.${key}.reason"]`)?.textContent);
    assert.ok(limit.length > 0, `${key}: limit line`);
    assert.ok(reason.length > 0, `${key}: reason sentence`);
    assert.notEqual(limit, reason);
    assert.ok(reason.includes("A build is one full page set."), `${key}: defines a build`);
    assert.ok(reason.includes("Relooking at the same site does not use one."), `${key}: says what does not count`);
  }
  const freeReason = clean(document.querySelector('[data-copy="plan.free.reason"]').textContent);
  assert.match(freeReason, /Premium gives you five builds a month/, "Free says how to get more");
  const premiumReason = clean(document.querySelector('[data-copy="plan.premium.reason"]').textContent);
  assert.match(premiumReason, /Max has no build limit/, "Premium says how to get more");
  const maxReason = clean(document.querySelector('[data-copy="plan.max.reason"]').textContent);
  assert.match(maxReason, /no cap/i, "Max explains its no-limit promise");
});

test("Max says Everything in Premium, plus no build limit", async () => {
  const html = await read("docs/pricing.html");
  const { document } = parseHTML(html);
  const card = document.querySelector('[data-plan-card="max"]');
  const line = clean(card.querySelector('[data-copy="plan.max.everything"]')?.textContent);
  assert.equal(line, "Everything in Premium, plus no build limit.");
  assert.ok(line.startsWith("Everything in Premium, plus"));
  const free = clean(document.querySelector('[data-plan-card="free"]').textContent);
  const premium = clean(document.querySelector('[data-plan-card="premium"]').textContent);
  const max = clean(card.textContent);
  assert.match(premium, /5 builds a month and the code/);
  assert.match(premium, /Download the code and keep it/);
  assert.match(max, /The code is included/);
  assert.doesNotMatch(max, /5 builds a month and the code/, "Max replaces the five-build limit with no limit");
  assert.ok(!free.includes("All builder features and languages"));
});

test("the three billing facts sit above the plans without icons", async () => {
  const html = await read("docs/pricing.html");
  const { document } = parseHTML(html);
  const block = document.querySelector("[data-trust-block]");
  assert.ok(block, "trust block exists");
  assert.ok(html.indexOf("data-trust-block") < html.indexOf('class="wrap plan-grid"'), "block is above the plans");
  const items = [...block.querySelectorAll("li")].map((item) => clean(item.textContent));
  assert.deepEqual(items, [
    "Pay monthly, cancel when you want.",
    "No 12 or 48 months up front.",
    "The code is yours either way.",
  ]);
  assert.equal(block.querySelectorAll("img, svg, picture, i, button, script").length, 0, "no icons or scripts");
});

test("one honest market paragraph sits below the plans and names no company", async () => {
  const html = await read("docs/pricing.html");
  const { document } = parseHTML(html);
  const note = document.querySelector(".market-note");
  assert.ok(note, "market note exists");
  assert.ok(html.indexOf('class="wrap plan-grid"') < html.indexOf('class="wrap market-note"'), "market note is below plans");
  const text = clean(note.textContent);
  assert.match(text, /pay for a year or four up front/i);
  assert.match(text, /will not give you the files/i);
  assert.match(text, /price is monthly/i);
  assert.match(text, /download the code/i);
  assert.match(text, /No fake discount, no crossed-out price, no countdown/i);
  const lower = text.toLowerCase();
  for (const name of competitors) assert.ok(!lower.includes(name), `market note names ${name}`);
});

test("the cancel question is first in the FAQ, then build, limit, code and VAT", async () => {
  const html = await read("docs/pricing.html");
  const { document } = parseHTML(html);
  const rows = [...document.querySelectorAll(".faq-list details")];
  const questions = rows.map((row) => clean(row.querySelector("summary")?.textContent));
  assert.equal(questions[0], "Can I cancel whenever I want?");
  assert.deepEqual(questions, [
    "Can I cancel whenever I want?",
    "What counts as a build?",
    "What happens when I hit the limit?",
    "Does the code keep working after I stop paying?",
    "Is VAT included?",
  ]);
  const cancel = clean(rows[0].querySelector("p")?.textContent);
  assert.ok(cancel.startsWith("Yes."), "answer starts with yes");
  assert.match(cancel, /published page/i, "says what happens to the site");
  assert.match(cancel, /code/i, "says what happens to the code");
  assert.match(clean(rows[1].querySelector("p").textContent), /A build is one full page set/);
  assert.match(clean(rows[2].querySelector("p").textContent), /Premium gives you five builds a month, Max has no build limit/);
  assert.match(clean(rows[3].querySelector("p").textContent), /keeps working wherever you host it/i);
  assert.match(clean(rows[4].querySelector("p").textContent), /includes VAT/i);
});

test("no crossed-out price or fake discount markup exists anywhere on the page", async () => {
  const html = await read("docs/pricing.html");
  const css = await read("docs/assets/css/pricing.css");
  const minCss = await read("docs/assets/css/pricing.min.css");
  const { document } = parseHTML(html);
  assert.equal(document.querySelectorAll("s, del, strike, ins").length, 0, "no strike or old-price tags");
  assert.equal(document.querySelectorAll("[data-countdown], [class*='countdown' i], [class*='discount' i], [class*='strike' i], [class*='old-price' i]").length, 0);
  assert.doesNotMatch(css, /line-through/i);
  assert.doesNotMatch(minCss, /line-through/i);
  const copy = html.replace(/<[^>]+>/g, " ");
  assert.doesNotMatch(copy, /(?:was|statt|antes|avant|önce)\s*€?\s*\d+[.,]\d{2}/i, "no fake was-price");
  assert.doesNotMatch(copy, /\b\d{1,2}\s*%\s*(?:off|rabatt|descuento|remise|indirim)/i, "no percent-off claim");
  assert.match(copy, /No fake discount, no crossed-out price, no countdown/);
});

test("the page states there is no card, checkout or trial today", async () => {
  const html = await read("docs/pricing.html");
  const { document } = parseHTML(html);
  const text = clean(document.body.textContent);
  assert.match(text, /No card, no checkout and no trial today/);
  for (const key of ["free", "premium", "max"]) {
    const card = clean(document.querySelector(`[data-plan-card="${key}"]`).textContent);
    assert.match(card, /no card/i, `${key} says no card`);
  }
});
