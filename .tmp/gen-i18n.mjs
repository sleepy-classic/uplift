// Split the five language packs: core words for every page, home copy for the
// home page only. Reads the current packs, so it can run again and again.
import { readFile, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
const SPLIT_HOME = process.argv.includes("--split-home");
const root = process.cwd();
const dir = path.join(root, "docs/assets/js");
const LANGS = ["en", "de", "es", "fr", "tr"];

const i18nPath = path.join(dir, "i18n.js");
const i18nSource = await readFile(i18nPath, "utf8");
const enBlock = /const EN = (\{[\s\S]*?\});\n\/\/ END ENGLISH WORDS/.exec(i18nSource);
const full = { en: JSON.parse(enBlock[1]) };
try {
  const enHome = (await import(`${path.join(dir, "i18n-en-home.js")}?t=${Date.now()}`)).HOME_WORDS;
  full.en = { ...full.en, ...enHome };
} catch {
  /* the first run has no English home file yet */
}
for (const lang of LANGS) {
  if (lang === "en") continue;
  const core = (await import(`${path.join(dir, `i18n-${lang}.js`)}?t=${Date.now()}`)).WORDS;
  let home = {};
  try {
    home = (await import(`${path.join(dir, `i18n-${lang}-home.js`)}?t=${Date.now()}`)).HOME_WORDS;
  } catch {
    /* no home file yet */
  }
  full[lang] = { ...core, ...home };
  console.log(`${lang}: ${Object.keys(full[lang]).length} words in hand`);
}

// Which words does the home page alone show?
const htmlFiles = [];
async function walk(d) {
  for (const e of await readdir(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    if (e.isDirectory()) await walk(f);
    else if (f.endsWith(".html")) htmlFiles.push(f);
  }
}
await walk(path.join(root, "docs"));
const usedIn = new Map();
for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");
  const keys = new Set();
  for (const m of html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) keys.add(m[1].trim());
  for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) for (const pair of m[1].split(";")) { const k = pair.split(":")[1]?.trim(); if (k) keys.add(k); }
  for (const key of keys) {
    if (!usedIn.has(key)) usedIn.set(key, new Set());
    usedIn.get(key).add(path.relative(path.join(root, "docs"), file));
  }
}
const jsFiles = (await readdir(dir)).filter((f) => f.endsWith(".js") && !f.startsWith("i18n"));
const jsText = (await Promise.all(jsFiles.map((f) => readFile(path.join(dir, f), "utf8")))).join("\n");
const jsPrefixes = [...jsText.matchAll(/t\(`([\w.-]+?)\.\$\{/g)].map((m) => `${m[1]}.`);
function homeOnly(key) {
  const pages = usedIn.get(key);
  if (!pages) return false;
  if (jsText.includes(`"${key}"`) || jsText.includes(`'${key}'`)) return false;
  if (jsPrefixes.some((prefix) => key.startsWith(prefix))) return false;
  return pages.size === 1 && pages.has("index.html");
}

for (const lang of LANGS) {
  const home = {}, core = {};
  for (const [key, value] of Object.entries(full[lang])) {
    if (SPLIT_HOME && homeOnly(key)) home[key] = value;
    else core[key] = value;
  }
  if (lang === "en") {
    await writeFile(i18nPath, i18nSource.replace(enBlock[1], JSON.stringify(core)));
    const homeText = `// Uplift — EN home page copy. No other page loads this file.\n` + `export const HOME_WORDS = ${JSON.stringify(home)};\n`;
    await writeFile(path.join(dir, "i18n-en-home.js"), homeText);
    console.log(`en: core ${Object.keys(core).length} words (inline in i18n.js) · home ${Object.keys(home).length} words (${gzipSync(homeText, { level: 9 }).length} B gz)`);
    continue;
  }
  const banner = `// Uplift — ${lang.toUpperCase()} words. Only this file loads for a ${lang} visit.\n`;
  const coreText = banner + `export const WORDS = ${JSON.stringify(core)};\n`;
  await writeFile(path.join(dir, `i18n-${lang}.js`), coreText);
  let note = "";
  if (SPLIT_HOME) {
    const homeText = `// Uplift — ${lang.toUpperCase()} home page copy. No other page loads this file.\n` + `export const HOME_WORDS = ${JSON.stringify(home)};\n`;
    await writeFile(path.join(dir, `i18n-${lang}-home.js`), homeText);
    note = ` · home ${Object.keys(home).length} words (${gzipSync(homeText, { level: 9 }).length} B gz)`;
  }
  console.log(`${lang}: core ${Object.keys(core).length} words (${gzipSync(coreText, { level: 9 }).length} B gz)${note}`);
}
