// Uplift — legal text uses the current German citations and no retired EU
// online dispute resolution platform references.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { createSite } from "../shared/build.js";

const root = process.cwd();
const docs = path.join(root, "docs");
const shared = path.join(root, "shared");
const DE_BRIEF = "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen";
const EN_BRIEF = "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders";
const CONSUMER_LINE = "Wir sind nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.";

async function walk(dir, extension) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full, extension)));
    else if (entry.name.endsWith(extension)) out.push(full);
  }
  return out;
}

function assertCurrentLegalText(text, label) {
  assert.doesNotMatch(text, /\bTMG\b/, `${label}: old Telemedia Act citation`);
  assert.doesNotMatch(text, /\bODR\b/i, `${label}: ODR reference`);
  assert.doesNotMatch(text, /OS-Plattform/i, `${label}: OS-Plattform reference`);
  assert.doesNotMatch(text, /Online-Streitbeilegung/i, `${label}: online dispute resolution reference`);
  assert.doesNotMatch(text, /ec\.europa\.eu\/consumers/i, `${label}: EU ODR platform link`);
}

test("no served HTML page or shared generator keeps TMG or an ODR platform reference", async () => {
  const pages = await walk(docs, ".html");
  const generators = await walk(shared, ".js");
  assert.ok(pages.length > 20, `expected served HTML pages, found ${pages.length}`);
  assert.ok(generators.length > 10, `expected shared generators, found ${generators.length}`);
  for (const file of [...pages, ...generators]) {
    const text = await readFile(file, "utf8");
    assertCurrentLegalText(text, path.relative(root, file));
  }
});

test("Impressum uses § 5 DDG and the current consumer dispute resolution wording", async () => {
  const own = await readFile(path.join(docs, "impressum.html"), "utf8");
  assert.match(own, /Angaben gemäß § 5 DDG/);
  assert.doesNotMatch(own, /EU-Streitschlichtung/);
  assert.ok(own.includes(CONSUMER_LINE), "the current standard consumer sentence is present");

  for (const [lang, brief, heading] of [
    ["de", DE_BRIEF, "Angaben gemäß § 5 DDG"],
    ["en", EN_BRIEF, "Information according to § 5 DDG"],
  ]) {
    const first = createSite({ brief, style: "brand", language: lang });
    const second = createSite({ brief, style: "brand", language: lang });
    const imprint = first.files["impressum.html"];
    assert.ok(imprint.includes(heading), `${lang}: imprint cites § 5 DDG`);
    assert.ok(first.files["datenschutz.html"].length > 0, `${lang}: privacy page exists`);
    assert.deepEqual(first.files, second.files, `${lang}: generated output is deterministic`);
  }
});

test("every generated customer imprint cites § 5 DDG and carries no retired dispute text", () => {
  const inputs = [
    { brief: DE_BRIEF, style: "brand", language: "de" },
    { brief: EN_BRIEF, style: "brand", language: "en" },
    { brief: DE_BRIEF, style: "aurora", language: "de" },
    { brief: EN_BRIEF, style: "neon", language: "en" },
  ];
  for (const input of inputs) {
    const site = createSite(input);
    const imprint = site.files["impressum.html"];
    assert.match(imprint, /§ 5 DDG/);
    assert.doesNotMatch(imprint, /\bTMG\b/);
    assert.doesNotMatch(imprint, /\bODR\b/i);
    assert.doesNotMatch(imprint, /OS-Plattform/i);
    assert.doesNotMatch(imprint, /Online-Streitbeilegung/i);
    assert.doesNotMatch(imprint, /ec\.europa\.eu\/consumers/i);
    assertCurrentLegalText(site.files["datenschutz.html"], `${input.language}: privacy`);
  }
});
