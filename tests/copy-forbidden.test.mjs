// Uplift — one scan across the interface copy in all five languages.
// No compliance claims and no exclamation marks in error copy.
// The accessibility statement and generated basics block keep their own
// honest legal wording, checked in statement.test.mjs and generated-a11y.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dir = path.join(root, "docs/assets/js");
const LANGS = ["en", "de", "es", "fr", "tr"];
const FORBIDDEN = /compliant|certified|guaranteed|WCAG\s+passed/i;
const ERROR_PATH = /(?:^|[.\[])(?:error|fail|invalid|offline|wrong|limit|locked|unavailable|tooMany|tooLong|tooLarge|empty|missing|blocked|denied|expired|slow|network|refused|noUrl)/i;

const importJs = (file) => import(path.join(dir, file));
const i18nSource = await readFile(path.join(dir, "i18n.js"), "utf8");
const EN = JSON.parse(/const EN = (\{[\s\S]*?\});\n\/\/ END ENGLISH WORDS/.exec(i18nSource)[1]);
const jsConst = (name) => new Function(`return (${new RegExp(`const ${name} = ([\\s\\S]*?);\\n`).exec(i18nSource)[1]})`)();
const packs = {
  "i18n.js:EN": EN,
  "findings:de": { findings: jsConst("FINDINGS_DE"), changes: jsConst("CHANGES_DE"), summaries: jsConst("SUMMARIES_DE") },
};
for (const lang of ["de", "es", "fr", "tr"]) packs[`i18n-${lang}.js`] = (await importJs(`i18n-${lang}.js`)).WORDS;
for (const lang of LANGS) packs[`i18n-${lang}-home.js`] = (await importJs(`i18n-${lang}-home.js`)).HOME_WORDS;
const { BUILD_EXTRA } = await importJs("i18n-build-extra.js");
const { AI_EXTRA } = await importJs("i18n-ai.js");
for (const [lang, words] of Object.entries(BUILD_EXTRA)) packs[`build-extra:${lang}`] = words;
for (const [lang, words] of Object.entries(AI_EXTRA)) packs[`ai-extra:${lang}`] = words;
for (const lang of ["es", "fr", "tr"]) {
  const part = await importJs(`i18n-findings-${lang}.js`);
  packs[`findings:${lang}`] = { findings: part.FINDINGS_MORE[lang], changes: part.CHANGES_MORE[lang], summaries: part.SUMMARIES_MORE[lang] };
}
const { COPY } = await importJs("pricing-copy.js");
for (const lang of LANGS) packs[`pricing:${lang}`] = COPY[lang];
const { SUMMARY_WORDS } = await importJs("summary-words.js");
const { READY_WORDS } = await importJs("ready-words.js");
const { STATEMENT_GAP_TITLES } = await importJs("statement-gap-words.js");
const { DEMO_WORDS } = await importJs("preview-demo.js");
const { CARD_TEXT } = await importJs("tour.js");
for (const lang of LANGS) {
  packs[`summary:${lang}`] = SUMMARY_WORDS[lang];
  packs[`ready:${lang}`] = READY_WORDS[lang];
  packs[`statement-gaps:${lang}`] = STATEMENT_GAP_TITLES[lang];
  packs[`demo:${lang}`] = DEMO_WORDS[lang];
  packs[`tour:${lang}`] = CARD_TEXT[lang];
}

function collect(value, trail, out) {
  if (typeof value === "string") out.push([trail, value]);
  else if (Array.isArray(value)) value.forEach((item, index) => collect(item, `${trail}[${index}]`, out));
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) collect(item, trail ? `${trail}.${key}` : key, out);
  }
}

test("all user-visible copy in five languages is free of forbidden claims and error exclamation marks", () => {
  const banned = [];
  const bangs = [];
  for (const [source, pack] of Object.entries(packs)) {
    const strings = [];
    collect(pack, "", strings);
    for (const [trail, text] of strings) {
      if (FORBIDDEN.test(text)) banned.push(`${source}:${trail}: ${text}`);
      if (text.includes("!") && ERROR_PATH.test(trail)) bangs.push(`${source}:${trail}: ${text}`);
    }
  }
  assert.deepEqual(banned, [], `forbidden compliance claim:\n${banned.join("\n")}`);
  assert.deepEqual(bangs, [], `exclamation mark in error copy:\n${bangs.join("\n")}`);
  assert.ok(Object.keys(packs).length >= 25, "the scan covered every copy source");
});
