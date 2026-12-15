import re
p = "docs/assets/js/i18n.js"
src = open(p, encoding="utf-8").read()

tail_start = src.index("// Findings come from shared/audit.js")
tail = src[tail_start:]

new_head = '''// Uplift — one dictionary for every word in the interface.
// A visit downloads English (the fallback) and its own language only. A second
// language arrives when the visitor picks it, so the switch works without a
// reload and without every language riding along.

import { WORDS as EN } from "./i18n-en.js?v=1.48.0";

export const LANGS = ["en", "de", "es", "fr", "tr"];
export const HOME_LANGS = LANGS;
const STORE_KEY = "uplift:lang";
const DICT = { en: EN };
export const ALL_KEYS = Object.keys(DICT.en);

const LOADED = new Set(["en"]);

function dom() {
  return typeof document !== "undefined" && document && document.documentElement ? document : null;
}

/** English is always here. A language pack is a few KB and arrives on demand. */
export async function loadLanguage(lang) {
  const next = String(lang || "").slice(0, 2);
  if (!LANGS.includes(next) || LOADED.has(next)) return DICT[next] || DICT.en;
  try {
    const mod = await import(`./i18n-${next}.js?v=1.48.0`);
    DICT[next] = { ...DICT.en, ...(mod.WORDS || {}) };
    LOADED.add(next);
  } catch {
    return DICT.en;
  }
  return DICT[next];
}

/** The home landing copy is its own small file, for the page that shows it. */
async function loadHomeCopy(lang) {
  const next = String(lang || "").slice(0, 2);
  if (!LANGS.includes(next) || LOADED.has(`home:${next}`)) return;
  LOADED.add(`home:${next}`);
  try {
    const mod = await import(`./i18n-${next}-home.js?v=1.48.0`);
    DICT[next] = { ...(DICT[next] || DICT.en), ...(mod.HOME_WORDS || {}) };
  } catch {
    /* A page without the file keeps its English words. */
  }
}

function wantsHomeCopy() {
  const doc = dom();
  return Boolean(doc && doc.documentElement.hasAttribute("data-home-copy"));
}

function bootLang() {
  const doc = dom();
  if (!doc) return "en";
  try {
    const param = new URLSearchParams(window.location.search).get("lang");
    if (param) return normalizeLang(param);
    const stored = localStorage.getItem(STORE_KEY);
    if (stored) return normalizeLang(stored);
    return normalizeLang(doc.documentElement.getAttribute("lang"));
  } catch {
    return "en";
  }
}

const BOOT_LANG = bootLang();
if (BOOT_LANG !== "en") await loadLanguage(BOOT_LANG);
if (wantsHomeCopy()) await loadHomeCopy(BOOT_LANG);

/** A page adds its own words before it calls initLanguage(). */
export function addStrings(pack = {}) {
  for (const [lang, words] of Object.entries(pack)) {
    if (!words) continue;
    if (DICT[lang]) Object.assign(DICT[lang], words);
    else DICT[lang] = { ...DICT.en, ...words };
  }
  for (const key of Object.keys(DICT.en)) if (!ALL_KEYS.includes(key)) ALL_KEYS.push(key);
  return DICT;
}

// The result page sends the finding tables in. Every other page stays lean.
let FINDING_WORDS = null;
let CHANGE_WORDS = null;
let SUMMARY_WORDS = null;
export function setFindingTables({ findings = null, changes = null, summaries = null } = {}) {
  FINDING_WORDS = findings;
  CHANGE_WORDS = changes;
  SUMMARY_WORDS = summaries;
}

'''

tail = tail.replace(
'''export function hasKey(key) {
  return LANGS.every((lang) => typeof DICT[lang][key] === "string" && DICT[lang][key].length > 0);
}''',
'''export function hasKey(key) {
  return Object.values(DICT).every((dict) => typeof dict[key] === "string" && dict[key].length > 0);
}''')

tail = tail.replace(
'''export function setLang(lang, options = {}) {
  const next = normalize(lang);
  if (next === current && !options.force) return current;
  current = next;''',
'''export async function setLang(lang, options = {}) {
  const next = normalize(lang);
  if (next === current && !options.force) return current;
  await loadLanguage(next);
  if (wantsHomeCopy()) await loadHomeCopy(next);
  current = next;''')

open(p, "w", encoding="utf-8").write(new_head + tail)
print("written", len(new_head + tail))
