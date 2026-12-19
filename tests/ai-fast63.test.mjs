// Uplift — piece 63: cacheable prompt prefixes, parallel independent model
// steps, exact response shape, and a compact timing log line.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import {
  clearUpgradeCache,
  extractFacts,
  buildRepairPrompt,
  buildWritePrompt,
  upgradeWithAi,
  REPAIR_STABLE_PROMPT,
  WRITE_STABLE_PROMPT,
} from "../shared/ai.js";
import { buildSectionsPrompt, SECTIONS_STABLE_PROMPT } from "../shared/sections.js";
import { buildUpgradeReport } from "../shared/upgrade.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const PAGE_A = `<!doctype html><html lang="de"><head><title>Bäckerei Alpha in Leipzig</title><meta name="description" content="Frisches Brot aus der eigenen Backstube in Leipzig."></head><body><main><h1>Bäckerei Alpha</h1><p>Wir backen jeden Morgen frische Brötchen und Brot mit regionalem Mehl in Leipzig.</p><p>Lindenstraße 14, 04105 Leipzig</p><ul><li>Sauerteigbrot 4,50 €</li></ul><a href="tel:+493415551234">+49 341 555 1234</a></main></body></html>`;
const PAGE_B = `<!doctype html><html lang="en"><head><title>Harbour Coffee in Bristol</title><meta name="description" content="Fresh coffee, tea and cake on the harbour in Bristol."></head><body><main><h1>Harbour Coffee</h1><p>We roast coffee and bake cake every morning for our neighbours in Bristol.</p><p>Hauptstraße 9, 10115 Berlin</p><ul><li>Filter coffee 3.50 €</li></ul><a href="tel:+441179991234">+44 117 999 1234</a></main></body></html>`;

const URL_A = "https://alpha-bakery.example/";
const URL_B = "https://harbour-coffee.example/";

function firstBytes(value, stable) {
  assert.ok(value.startsWith(stable), "prompt starts with its stable block");
  return Buffer.from(value.slice(0, stable.length), "utf8");
}

test("all prompt types keep a byte-identical stable block with per-visit data last", () => {
  const factsA = extractFacts(PAGE_A, URL_A, URL_A);
  const factsB = extractFacts(PAGE_B, URL_B, URL_B);
  const optionsA = { style: "brand", answers: { colours: "keep", tone: "calm", lang: "de" } };
  const optionsB = { style: "neon", answers: { colours: "new", tone: "bold", lang: "en", brief: "Fresh and bright" } };

  const writeA = buildWritePrompt(factsA, optionsA);
  const writeB = buildWritePrompt(factsB, optionsB);
  assert.ok(firstBytes(writeA, WRITE_STABLE_PROMPT).equals(firstBytes(writeB, WRITE_STABLE_PROMPT)));
  assert.ok(firstBytes(writeA, WRITE_STABLE_PROMPT).equals(Buffer.from(WRITE_STABLE_PROMPT, "utf8")));
  for (const value of ["Bäckerei Alpha", "Lindenstraße 14", "Harbour Coffee", "Hauptstraße 9", "alpha-bakery.example", "harbour-coffee.example", "- Language: de.", "- Language: en."]) {
    assert.equal(WRITE_STABLE_PROMPT.includes(value), false, `per-visit value leaked into write stable block: ${value}`);
    assert.ok(writeA.indexOf(value) === -1 || writeA.indexOf(value) > WRITE_STABLE_PROMPT.length, `write per-visit value appears too early: ${value}`);
    assert.ok(writeB.indexOf(value) === -1 || writeB.indexOf(value) > WRITE_STABLE_PROMPT.length, `write per-visit value appears too early: ${value}`);
  }
  assert.ok(writeA.indexOf("HARD RULES") < writeA.indexOf("THE OWNER'S ANSWERS"));
  assert.ok(writeA.indexOf("DESIGN SYSTEM") < writeA.indexOf("FACTS (truth"));

  const sectionsA = buildSectionsPrompt(factsA, optionsA);
  const sectionsB = buildSectionsPrompt(factsB, optionsB);
  assert.ok(firstBytes(sectionsA, SECTIONS_STABLE_PROMPT).equals(firstBytes(sectionsB, SECTIONS_STABLE_PROMPT)));
  for (const value of ["Bäckerei Alpha", "Lindenstraße 14", "Harbour Coffee", "Hauptstraße 9", "LANGUAGE: de", "LANGUAGE: en"]) {
    assert.equal(SECTIONS_STABLE_PROMPT.includes(value), false, `per-visit value leaked into sections stable block: ${value}`);
    assert.ok(sectionsA.indexOf(value) === -1 || sectionsA.indexOf(value) > SECTIONS_STABLE_PROMPT.length);
    assert.ok(sectionsB.indexOf(value) === -1 || sectionsB.indexOf(value) > SECTIONS_STABLE_PROMPT.length);
  }
  assert.ok(sectionsA.indexOf("Return exactly this shape:") < sectionsA.indexOf("LANGUAGE: de"));

  const repairA = buildRepairPrompt(factsA, [{ kind: "heading", value: "Öffnungszeiten", label: 'heading "Öffnungszeiten"' }], { findings: [{ title: "Hero is short" }] }, "<html><body><main>UNIQUE-PAGE-A</main></body></html>", optionsA);
  const repairB = buildRepairPrompt(factsB, [{ kind: "price", value: "3.50 €", label: 'price "3.50 €"' }], { findings: [{ title: "Contact is missing" }] }, "<html><body><main>UNIQUE-PAGE-B</main></body></html>", optionsB);
  assert.ok(firstBytes(repairA, REPAIR_STABLE_PROMPT).equals(firstBytes(repairB, REPAIR_STABLE_PROMPT)));
  for (const value of ["UNIQUE-PAGE-A", "UNIQUE-PAGE-B", "STYLE SEED: Brand", "STYLE SEED: Neon grid", "Hero is short"]) {
    assert.equal(REPAIR_STABLE_PROMPT.includes(value), false, `per-visit value leaked into repair stable block: ${value}`);
    assert.ok(repairA.indexOf(value) === -1 || repairA.indexOf(value) > REPAIR_STABLE_PROMPT.length);
    assert.ok(repairB.indexOf(value) === -1 || repairB.indexOf(value) > REPAIR_STABLE_PROMPT.length);
  }
  assert.ok(repairA.indexOf("Return ONLY a JSON object") < repairA.indexOf("Page style and relevant fragments"));
});

test("the model is asked only for the fields the code reads, with no score, date or count fields", () => {
  const facts = extractFacts(PAGE_A, URL_A, URL_A);
  const sections = buildSectionsPrompt(facts, { style: "brand" });
  assert.equal(sections.includes('{"sections":[{"type":"services","label":"short small label","headline":"short headline","lines":["line 1","line 2"]}]}'), true);
  assert.doesNotMatch(sections.slice(SECTIONS_STABLE_PROMPT.length), /"(?:score|count|date|total)"/);
  const repair = buildRepairPrompt(facts, [{ kind: "heading", value: "Bäckerei Alpha", label: 'heading "Bäckerei Alpha"' }], { findings: [] }, "<html></html>", { style: "brand" });
  assert.match(repair, /\{"html":"<section>\.\.\.<\/section>"\}/);
  assert.doesNotMatch(repair, /"(?:score|count|date|total)"/i);
});

test("sections and write run at the same time with one awaited join and no extra calls", async () => {
  const html = `<!doctype html><html lang="en"><head><title>Bakery on the Water — fresh bread in Leipzig</title><meta name="description" content="Fresh bread, rolls and cake from our bakery in Leipzig. Open Monday to Saturday with warm service."></head><body><header><h1>Bakery on the Water</h1><nav><a href="/services">Bread</a><a href="/contact">Contact</a></nav></header><main><h2>Our bread</h2><p>We bake sourdough, rolls and cake every morning from regional flour in Leipzig.</p><p>Sourdough loaf 4.50 €</p><p>Rolls 0.80 €</p><h2>Opening hours</h2><p>Mon–Fri 06:30–18:00</p><p>Sat 07:00–13:00</p><h2>Find us</h2><p>Lindenstraße 14, 04105 Leipzig</p><p>Call us on +49 341 555 1234 or write to hello@bakery.example.</p><img src="/bread.jpg" alt="Fresh bread" width="800" height="600"><a href="tel:+493415551234">+49 341 555 1234</a><a href="mailto:hello@bakery.example">hello@bakery.example</a></main></body></html>`;
  const url = "https://bakery.example/";
  const page = buildUpgradeReport({ html, url }).html;
  clearUpgradeCache();
  const kinds = [];
  const starts = {};
  let active = 0;
  let maxActive = 0;
  const started = performance.now();
  const result = await upgradeWithAi({
    html,
    url,
    finalUrl: url,
    style: "brand",
    callModel: async (_prompt, meta) => {
      kinds.push(meta.kind);
      starts[meta.kind] = performance.now();
      active += 1;
      maxActive = Math.max(maxActive, active);
      try {
        await sleep(250);
        if (meta.kind === "sections") return JSON.stringify({ sections: [] });
        if (meta.kind === "write") return page;
        return JSON.stringify({ html: "<p>No change.</p>" });
      } finally {
        active -= 1;
      }
    },
  });
  const elapsed = performance.now() - started;
  assert.deepEqual(kinds, ["sections", "write"], "both independent calls start once, in the same order");
  assert.ok(maxActive >= 2, `independent calls overlapped, max active was ${maxActive}`);
  assert.ok(Math.abs(starts.sections - starts.write) < 90, `calls started ${Math.round(Math.abs(starts.sections - starts.write))} ms apart`);
  assert.ok(elapsed < 500, `parallel calls took ${Math.round(elapsed)} ms; sequential would be at least 600 ms`);
  assert.equal(result.mode, "ai");
  assert.equal(result.calls, 1);
  assert.equal("timing" in result, false);
  assert.equal("log" in result, false);
});

test("the function writes a timing line with analyse, write and total ms and redacts logged text", async () => {
  const handler = await readFile("supabase/functions/upl-upgrade/handler.ts", "utf8");
  const built = await readFile("supabase/functions/upl-upgrade/index.ts", "utf8");
  for (const source of [handler, built]) {
    assert.match(source, /console\.log\("upl-upgrade timing ms", JSON\.stringify\(\{ analyse: timing\.analyse, write: timing\.write, total: timing\.total \}\)\)/);
    assert.match(source, /const analyseMs = Date\.now\(\) - functionStarted/);
    assert.match(source, /const writeMs = Date\.now\(\) - writeStarted/);
    assert.match(source, /function redactLogText/);
    assert.match(source, /\[redacted prompt\]/);
    assert.doesNotMatch(source, /console\.(?:log|warn|error)\([^\n]*\bprompt\b/i);
  }
  assert.match(handler, /console\.warn\("upl-upgrade model provider failed", provider\.id, redactLogText\(error\)\)/);
  assert.match(handler, /console\.error\("upl-upgrade failed", redactLogText\(error\)\)/);
});
