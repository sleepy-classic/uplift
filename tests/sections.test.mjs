// Uplift — AI sections: strict check, language guard and the honest fallback.
import test from "node:test";
import assert from "node:assert/strict";
import { extractFacts, upgradeWithAi } from "../shared/ai.js";
import {
  FALLBACK_NOTE,
  NOTHING_NEW_NOTE,
  applySections,
  sectionsNote,
  validateSections,
} from "../shared/sections.js";

const HTML = `<!doctype html><html lang="de"><head><title>Bäckerei Sommer Leipzig</title><meta name="description" content="Brot, Brötchen und Zimtschnecken aus Leipzig."></head>
<body><header><h1>Bäckerei Sommer</h1><nav><a href="/kontakt">Kontakt</a></nav></header>
<main><h2>Unser Sortiment</h2><p>Hausbrot aus dem Steinofen, jeden Morgen frisch.</p>
<p>Sauerteigbrot 4,20 €</p><p>Zimtschnecke 2,80 €</p>
<h2>Anfahrt</h2><p>Musterstraße 7, 04103 Leipzig</p>
<p>Mo–Fr 07:00–18:00</p><a href="tel:+4934123456">0341 123456</a>
</main></body></html>`;

const facts = extractFacts(HTML, "https://baeckerei-sommer.de/", "https://baeckerei-sommer.de/");

function check(raw, options = {}) {
  return validateSections(raw, { facts, lang: "de", ...options });
}

test("an unknown type is dropped", () => {
  const result = check({ sections: [{ type: "shop", headline: "Unser Laden", lines: ["Hausbrot 4,20 €"] }] });
  assert.equal(result.sections.length, 0);
  assert.equal(result.dropped[0].reason, "unknown-type");
});

test("an invented price is dropped, and an empty section with it", () => {
  const bad = check({ sections: [{ type: "services", headline: "Neue Backwaren", lines: ["Dinkelbrot 9,90 €"] }] });
  assert.equal(bad.sections.length, 0);
  assert.equal(bad.dropped[0].reason, "empty");
  const mixed = check({
    sections: [{
      type: "services",
      headline: "Neue Backwaren",
      lines: ["Dinkelbrot 9,90 €", "Sauerteigbrot 4,20 €"],
    }],
  });
  assert.equal(mixed.sections.length, 1);
  assert.deepEqual(mixed.sections[0].lines, ["Sauerteigbrot 4,20 €"]);
});

test("a section that repeats the page is dropped", () => {
  const result = check({ sections: [{ type: "location", headline: "Anfahrt", lines: ["Musterstraße 7, 04103 Leipzig"] }] });
  assert.equal(result.sections.length, 0);
  assert.equal(result.dropped[0].reason, "duplicate");
});

test("an empty answer stays empty and says nothing new", () => {
  assert.deepEqual(check({ sections: [] }).sections, []);
  assert.deepEqual(check("not json").sections, []);
  assert.equal(sectionsNote([], false), NOTHING_NEW_NOTE);
});

test("English lines are dropped on a German page", () => {
  const result = check({
    sections: [{
      type: "steps",
      headline: "So funktioniert es",
      lines: ["We bake fresh bread and your order is ready", "Sie bestellen am Morgen und holen am Nachmittag ab."],
    }],
  });
  assert.equal(result.sections.length, 1);
  assert.deepEqual(result.sections[0].lines, ["Sie bestellen am Morgen und holen am Nachmittag ab."]);
});

test("an English headline on a German page is dropped", () => {
  const result = check({ sections: [{ type: "steps", headline: "How it works for you", lines: ["Sie rufen an und wir backen."] }] });
  assert.equal(result.sections.length, 0);
  assert.equal(result.dropped[0].reason, "language");
});

test("an invented time or address is dropped", () => {
  assert.equal(check({ sections: [{ type: "hours", headline: "Neue Zeiten", lines: ["Sa 09:00–13:00"] }] }).sections.length, 0);
  const address = check({ sections: [{ type: "location", headline: "Unser Ort", lines: ["Hauptstraße 99, 04109 Leipzig"] }] });
  assert.equal(address.sections.length, 0);
});

test("valid sections carry a label, a headline and real lines", () => {
  const result = check({
    sections: [{
      type: "services",
      label: "Aus dem Ofen",
      headline: "Unsere Brote",
      lines: ["Sauerteigbrot 4,20 €", "Zimtschnecke 2,80 €"],
    }],
  });
  assert.equal(result.sections.length, 1);
  assert.equal(result.sections[0].headline, "Unsere Brote");
  assert.equal(result.sections[0].lines.length, 2);
  assert.equal(sectionsNote(result.sections), "AI wrote 1 new section: Services and prices.");
});

test("the rendered sections keep the upgrade look and only escape text", () => {
  const html = applySections("<html><body><main></main></body></html>", [{
    type: "steps",
    label: "So geht es",
    headline: "Drei Schritte",
    lines: ["Sie rufen an.", "Wir backen.", "<script>alert(1)</script>"],
  }], facts);
  assert.match(html, /data-uplift-ai-section="steps"/);
  assert.match(html, /class="u-ai__steps"/);
  assert.match(html, /&lt;script&gt;/);
  assert.equal(html.includes("<script>alert(1)</script>"), false);
});

test("a failed model call still gives the style rebuild and one honest line", async () => {
  const result = await upgradeWithAi({
    html: HTML,
    url: "https://baeckerei-sommer.de/",
    callModel: async () => {
      throw new Error("model down");
    },
  });
  assert.equal(result.mode, "rules");
  assert.equal(result.sections.length, 0);
  assert.match(result.note, new RegExp(FALLBACK_NOTE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.equal(result.changes.some((change) => change.id.startsWith("ai-section-")), false);
});

test("sections still land when the page write itself falls back", async () => {
  const answer = JSON.stringify({
    sections: [{
      type: "services",
      label: "Aus dem Ofen",
      headline: "Unsere Brote",
      lines: ["Sauerteigbrot 4,20 €"],
    }],
  });
  const result = await upgradeWithAi({
    html: HTML,
    url: "https://baeckerei-sommer.de/",
    callModel: async (_prompt, meta) => {
      if (meta.kind === "sections") return answer;
      throw new Error("write failed");
    },
  });
  assert.equal(result.mode, "rules");
  assert.equal(result.sections.length, 1);
  assert.match(result.html, /data-uplift-ai-section="services"/);
  assert.ok(result.changes.some((change) => change.id === "ai-section-services"));
  assert.match(result.note, /^AI wrote 1 new section: Services and prices\./);
});
