// Uplift — facts in the served HTML for crawlers that do not run scripts.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseHTML } from "linkedom";
import { CODE_PRICE, PLANS } from "../shared/plans.js";

const root = process.cwd();
const docs = path.join(root, "docs");
const read = (file) => readFile(path.join(docs, file), "utf8");

function visibleText(html, selector) {
  const { document } = parseHTML(html);
  document.querySelectorAll("script, noscript, template").forEach((node) => node.remove());
  const root = selector ? document.querySelector(selector) : document.body;
  assert.ok(root, `missing ${selector || "body"}`);
  return root.textContent.replace(/\s+/g, " ").trim();
}

test("the home page raw HTML states what Uplift is, who it is for and what it costs", async () => {
  const html = await read("index.html");
  const source = html.replace(/<script\b[\s\S]*?<\/script>/gi, "");
  const sentence = "Uplift is for small shops: it checks a public web page against 12 rules and shows what to fix; it rebuilds the page with AI and keeps the words and pictures; Free needs no account; Premium is 24.99 EUR a month for 5 sites a month and the code.";
  assert.ok(source.includes(sentence), "the exact plain sentence is in the raw HTML, outside scripts");

  const node = parseHTML(html).document.querySelector("[data-plain-facts]");
  assert.ok(node, "the sentence sits in its own visible paragraph");
  assert.equal(node.closest("[hidden], template, noscript"), null, "the sentence is not hidden");
  assert.equal(node.getAttribute("aria-hidden"), null);
  assert.equal(node.textContent.replace(/\s+/g, " ").trim(), sentence);
  assert.ok(visibleText(html, "main").includes(sentence), "the sentence is visible with scripts removed");

  assert.match(sentence, /12 rules/);
  assert.match(sentence, /small shops/);
  assert.match(sentence, /AI/);
  assert.match(sentence, /words and pictures/);
  assert.match(sentence, /Free needs no account/);
  assert.ok(sentence.includes(`${PLANS.premium.price} EUR`), "the Premium number matches shared/plans.js");
  assert.ok(sentence.includes(`${PLANS.premium.limit} sites a month`), "the Premium site limit matches shared/plans.js");
});

test("the pricing page raw HTML contains all three plans, prices and limits without scripts", async () => {
  const html = await read("pricing.html");
  const { document } = parseHTML(html);
  document.querySelectorAll("script").forEach((node) => node.remove());

  const cards = [...document.querySelectorAll("[data-plan-card]")];
  assert.deepEqual(cards.map((card) => card.getAttribute("data-plan-card")), ["free", "premium", "max"]);
  const expected = {
    free: { name: "Free", price: "0 €", cadence: "forever", limit: "One build a month" },
    premium: { name: "Premium", price: "24.99 €", cadence: "a month", limit: "Five builds a month" },
    max: { name: "Max", price: "49.99 €", cadence: "a month", limit: "No build limit" },
  };
  for (const card of cards) {
    const key = card.getAttribute("data-plan-card");
    const text = card.textContent.replace(/\s+/g, " ");
    assert.ok(text.includes(expected[key].name), `${key} name is text`);
    assert.ok(text.includes(expected[key].price), `${key} price is text`);
    assert.ok(text.includes(expected[key].cadence), `${key} cadence is text`);
    assert.ok(text.includes(expected[key].limit), `${key} limit is text`);
    assert.equal(card.closest("[hidden], template, noscript"), null, `${key} card is visible`);
  }

  const text = document.body.textContent.replace(/\s+/g, " ");
  assert.ok(text.includes(`${CODE_PRICE} € once`), "the one-time code price is text");
  assert.equal((html.match(/data-plan-card=/g) || []).length, 3, "three plan cards in source, no duplicate block");
  assert.ok(text.includes("24.99 €") && text.includes("49.99 €") && text.includes("Five builds a month"));

  assert.equal(PLANS.free.priceLine, "0 €");
  assert.equal(PLANS.premium.priceLine, "24.99 €");
  assert.equal(PLANS.max.priceLine, "49.99 €");
  assert.equal(PLANS.free.limit, 1);
  assert.equal(PLANS.premium.limit, 5);
  assert.equal(PLANS.max.limit, null);

  // The script updates the existing nodes and never appends a second plan block.
  const js = await readFile(path.join(docs, "assets/js/pricing.js"), "utf8");
  assert.match(js, /node\.textContent = copy\(node\.getAttribute\("data-copy"\)\)/);
  assert.doesNotMatch(js, /data-plan-card|insertAdjacentHTML|appendChild/);
});

test("robots.txt allows AI search crawlers, blocks training crawlers and keeps the wildcard rule", async () => {
  const text = await read("robots.txt");
  const groups = new Map();
  let current = [];
  let hasRules = false;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) {
      current = [];
      hasRules = false;
      continue;
    }
    const [field, ...rest] = line.split(":");
    const value = rest.join(":").trim();
    if (/^user-agent$/i.test(field)) {
      if (hasRules) {
        current = [];
        hasRules = false;
      }
      current.push(value);
    } else if (current.length && /^(allow|disallow)$/i.test(field)) {
      hasRules = true;
      for (const agent of current) {
        const rows = groups.get(agent) || [];
        rows.push({ field: field.toLowerCase(), value });
        groups.set(agent, rows);
      }
    }
  }
  for (const agent of ["OAI-SearchBot", "PerplexityBot", "Claude-SearchBot", "Claude-User"]) {
    const rules = groups.get(agent);
    assert.ok(rules, `${agent} has its own group`);
    assert.ok(rules.some((rule) => rule.field === "allow" && rule.value === "/"), `${agent} is allowed`);
    assert.ok(!rules.some((rule) => rule.field === "disallow" && rule.value !== ""), `${agent} is not blocked`);
  }
  for (const agent of ["GPTBot", "ClaudeBot", "Google-Extended", "CCBot"]) {
    const rules = groups.get(agent);
    assert.ok(rules, `${agent} has its own group`);
    assert.ok(rules.some((rule) => rule.field === "disallow" && rule.value === "/"), `${agent} training crawl is disallowed`);
    assert.ok(!rules.some((rule) => rule.field === "allow" && rule.value === "/"), `${agent} training crawl is not allowed`);
  }
  assert.ok(groups.get("*")?.some((rule) => rule.field === "allow" && rule.value === "/"), "the wildcard rule is kept");
  assert.match(text, /^# Training crawlers: not allowed\.$/m);
  assert.match(text, /^Sitemap: https:\/\/uplift-nro00c\.freebuff\.site\/sitemap\.xml$/m);
  assert.doesNotMatch(text, /^Disallow:\s*\/\S/m, "no private page path rule was removed or added");
});
