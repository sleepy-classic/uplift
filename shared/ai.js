// Uplift — the real AI upgrade. Two steps, one page:
//
//   1. READ: extract the customer's own facts from the page as it is today —
//      headings in order, body text, menus, hours, prices, phone, address,
//      mail, every image with its URL and size, and the logo. The original
//      HTML, CSS and inline styles stay in memory for the before view.
//   2. WRITE: a language model writes real HTML and CSS for the same page.
//      It may change structure, hierarchy, marketing wording, type, colour,
//      spacing, layout and motion. It may not change a fact, translate the
//      page or invent a business.
//
// A keep-check proves every fact is still on the new page. Missing facts get
// at most two repair calls. After that the safe template page is used and the
// result says plainly how many blocks could not be kept.
//
// This file is pure JS: no fetch, no Deno, no keys. The caller passes a model
// function, so the whole path is testable in Node.

import { analyzeHtml, decodeEntities, parseAttributes, stripTags } from "./audit.js";
import { fetchImageDimensions, fixTemplateCss, generatedBasics, imageLoadingReport, normalizeHeadingsHtml, normalizeImagesHtml, pageBackground } from "./template-fixes.js";
import { accessibilityReport, buildUpgradeReport, buildUpgradeSummary, escapeHtml, extractBrand, extractPage, newBrand, paletteKeptIn } from "./upgrade.js";
import { applyIdentity, extractIdentity, identityReport } from "./identity.js";
import { addLife } from "./life.js";
import { addWidgets, pickWidgets } from "./widgets.js";
import { normalizeAnswers } from "./answers.js";
import { shareMetaApply, shareMetaUrl } from "./meta.js";
import { detectFeatures, verifyFeatures } from "./features.js";
import { DESIGN_SYSTEM_PROMPT, MODEL_PROMPT_PREFIX } from "./design-system.js";
import {
  SECTION_TIMEOUT_MS,
  applySections,
  buildSectionsPrompt,
  sectionChanges,
  sectionsNote,
  validateSections,
} from "./sections.js";
import { UPLIFT_VERSION } from "./version.js";

export const MAX_FACT_TEXT_CHARS = 120_000;
export const MAX_FACT_IMAGES = 12;
export const MAX_AI_PAGE_BYTES = 380_000;
export const MAX_MODEL_REPAIRS = 2;
export const AI_VERSION = UPLIFT_VERSION;

// Repeated calls for the same page in one isolate (steps, retries, style
// seeds) read the facts, page and before score once. Bounded, exact-match.
const PREP_CACHE_MAX = 6;
const PREP_CACHE_MAX_SOURCE = 400_000;
const preparedCache = new Map();

/** Clear the small isolate cache. Tests call this between unrelated pages. */
export function clearUpgradeCache() {
  preparedCache.clear();
}

function sourceHash(value) {
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    a = Math.imul(a ^ code, 0x01000193);
    b = Math.imul(b ^ (code + i), 0x85ebca6b);
  }
  return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

function prepareUpgradeSource(source, url, base) {
  const cacheable = source.length <= PREP_CACHE_MAX_SOURCE;
  const key = cacheable ? `${url}\u0000${base}\u0000${source.length}\u0000${sourceHash(source)}` : "";
  if (cacheable) {
    const hit = preparedCache.get(key);
    if (hit && hit.source === source) {
      preparedCache.delete(key);
      preparedCache.set(key, hit);
      return { value: hit.value, cached: true };
    }
  }
  const page = extractPage(source, url, base);
  const facts = extractFacts(source, url, base, page);
  const value = {
    facts,
    page,
    ownerBrand: extractBrand(source, page),
    beforeFeatures: facts.features || detectFeatures(source, base),
    before: analyzeHtml(source, { url: url || base, finalUrl: base }),
  };
  if (cacheable) {
    preparedCache.set(key, { source, value });
    while (preparedCache.size > PREP_CACHE_MAX) {
      const oldest = preparedCache.keys().next().value;
      if (oldest === undefined) break;
      preparedCache.delete(oldest);
    }
  }
  return { value, cached: false };
}

export const STYLE_SEEDS = {
  brand: { name: "Brand", note: "The customer's own colours, cleaned up." },
  aurora: { name: "Aurora glass", note: "Deep teal, soft mint light, glass panels." },
  neon: { name: "Neon grid", note: "Near black, magenta and cyan, a thin grid." },
  space: { name: "Deep space", note: "Navy night, dusty blue light." },
  solar: { name: "Solar flare", note: "Dark amber, warm orange light." },
  chrome: { name: "Chrome", note: "Graphite and silver, high contrast." },
  hologram: { name: "Hologram", note: "Light violet, soft iridescent light." },
  liquidaurora: { name: "Liquid Aurora", note: "Black-teal, flowing mint light." },
  prism: { name: "Prism", note: "Dark plum, one rainbow edge." },
  neonliquid: { name: "Neon Liquid", note: "Black, acid lime and pink glow." },
  obsidian: { name: "Obsidian Gold", note: "Near black, warm gold, quiet luxury." },
  velvet: { name: "Velvet Noir", note: "Near black plum, warm apricot light, deep glass and soft serif type." },
  linen: { name: "Warm Linen", note: "Oat cream, toasted terracotta, soft paper glass and gentle serif type." },
};

const DAY_WORDS = {
  mo: ["mo", "montag", "monday", "mon"],
  di: ["di", "dienstag", "tuesday", "tue", "tues"],
  mi: ["mi", "mittwoch", "wednesday", "wed"],
  do: ["do", "donnerstag", "thursday", "thu", "thur", "thurs"],
  fr: ["fr", "freitag", "friday", "fri"],
  sa: ["sa", "samstag", "saturday", "sat"],
  so: ["so", "sonntag", "sunday", "sun"],
};

function aiClean(value) {
  return decodeEntities(String(value ?? ""))
    .replace(/[\u00a0\u202f\s]+/g, " ")
    .trim();
}

function compact(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\beur\b/g, "€")
    .replace(/\bchf\b/g, "chf")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[^\p{L}\p{N}€$£]/gu, "");
}

function digitsOf(value) {
  return String(value ?? "").replace(/\D+/g, "");
}

function numberWord(value) {
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  const n = Math.max(0, Math.min(12, Math.round(Number(value) || 0)));
  return words[n];
}

function aiHost(value) {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return String(value || "").replace(/^https?:\/\//i, "").split("/")[0] || "";
  }
}

function aiUrl(href, base) {
  const raw = String(href || "").trim();
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("#")) return "";
  try {
    const url = new URL(raw, base || undefined);
    if (["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) return url.toString();
  } catch {
    /* a relative link with no base cannot be kept */
  }
  return "";
}

function metaOf(html, key) {
  for (const match of String(html).matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if ((attrs.name || attrs.property || "").toLowerCase() === key) return aiClean(attrs.content);
  }
  return "";
}

function aiPlainText(html) {
  return String(html ?? "")
    .replace(/<(script|style|noscript|template|svg|iframe|object|embed|canvas)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|li|h[1-6]|blockquote|td|th|tr|dt|dd|figcaption|header|footer|nav)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .split("\n")
    .map((line) => aiClean(line))
    .filter(Boolean)
    .join("\n");
}

function textLines(html) {
  const body = String(html ?? "").match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] || String(html ?? "");
  return aiPlainText(body)
    .split(/\n+/)
    .map((line) => aiClean(line))
    .filter((line) => line.length >= 2);
}

function timesIn(value) {
  const out = [];
  for (const match of String(value ?? "").matchAll(/\b(\d{1,2})[:.](\d{2})\b/g)) {
    out.push(`${Number(match[1])}:${match[2]}`);
  }
  for (const match of String(value ?? "").matchAll(/\b(\d{1,2})\s*[-–—]\s*(\d{1,2})\s*(?:uhr|h)\b/gi)) {
    out.push(`${Number(match[1])}:00`, `${Number(match[2])}:00`);
  }
  return out;
}

function isHoursLine(line) {
  if (line.length > 140) return false;
  const days = /\b(mo|di|mi|do|fr|sa|so|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i.test(line);
  const times = timesIn(line).length > 0;
  if (days && times) return true;
  return times && /täglich|taeglich|daily|geöffnet|geoeffnet|opening hours|öffnungszeiten|hours/i.test(line);
}

function isPriceLine(line) {
  if (line.length > 140) return false;
  return /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i.test(line);
}

function isAddressLine(line) {
  if (line.length > 160) return false;
  if (/\b[\p{Lu}][\p{L}.\-']+(?:straße|strasse|str\.|weg|gasse|platz|allee|ring|ufer|hof)\s*\d+[a-z]?\b/iu.test(line)) return true;
  if (/\b\d{4,5}\s+[\p{Lu}][\p{L}.\-']+(?:\s+[\p{Lu}][\p{L}.\-']+)?/u.test(line) && !isPriceLine(line)) return true;
  return false;
}

function imageIsLogo(attrs, insideHeader) {
  const hay = `${attrs.class || ""} ${attrs.id || ""} ${attrs.alt || ""} ${attrs.src || ""} ${attrs.title || ""}`;
  if (/logo|logotype|wordmark|brand-?mark|marke|wappen/i.test(hay)) return true;
  return insideHeader && /logo|brand|mark/i.test(hay);
}

function aiSrcsetCandidates(value, base) {
  const out = [];
  for (const part of String(value || "").split(",")) {
    const bits = part.trim().split(/\s+/).filter(Boolean);
    if (!bits.length) continue;
    const src = aiUrl(bits[0], base);
    if (!src) continue;
    const descriptor = /^\d+(?:\.\d+)?[wx]$/i.test(bits[1] || "") ? bits[1] : "";
    out.push({ src, descriptor });
  }
  return out;
}

/**
 * Step one: read the page as it is today.
 * @returns {object} every fact, capped at 120 KB of text and 12 images.
 */
export function extractFacts(html, url = "", finalUrl = "", knownPage = null) {
  const source = String(html ?? "");
  const base = finalUrl || url || "";
  const page = knownPage || extractPage(source, url, base);
  const lines = textLines(source);
  const fullText = lines.join("\n");
  const tooMuchText = fullText.length > MAX_FACT_TEXT_CHARS;
  const text = tooMuchText ? fullText.slice(0, MAX_FACT_TEXT_CHARS) : fullText;
  const keptLines = text.split("\n");

  const headings = [];
  const headingSeen = new Set();
  for (const match of source.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)) {
    const textValue = aiClean(stripTags(match[2]).replace(/<[^>]+>/g, " "));
    const key = textValue.toLowerCase();
    if (textValue.length < 2 || headingSeen.has(key)) continue;
    headingSeen.add(key);
    headings.push({ level: Number(match[1]), text: textValue });
  }

  const hours = [];
  const prices = [];
  const addresses = [];
  const paragraphs = [];
  const seenLine = new Set();
  for (const line of keptLines) {
    const key = line.toLowerCase();
    if (seenLine.has(key)) continue;
    seenLine.add(key);
    if (isHoursLine(line)) {
      if (hours.length < 24) hours.push(line);
    } else if (isPriceLine(line)) {
      if (prices.length < 40) prices.push(line);
    } else if (isAddressLine(line)) {
      if (addresses.length < 6) addresses.push(line);
    } else if (line.length >= 25 && !/^(skip|menu|home|start|login|logout|cookie)/i.test(line)) {
      if (paragraphs.length < 60) paragraphs.push(line.slice(0, 900));
    }
  }

  const phones = [];
  const phoneSeen = new Set();
  for (const match of source.matchAll(/href\s*=\s*["']tel:([^"']+)["']/gi)) {
    const value = aiClean(match[1]);
    const key = digitsOf(value);
    if (key.length < 6 || phoneSeen.has(key)) continue;
    phoneSeen.add(key);
    phones.push(value);
  }
  for (const line of keptLines) {
    for (const match of line.matchAll(/(?:\+|00)?\d[\d\s()./-]{5,}\d/g)) {
      const value = aiClean(match[0]);
      const key = digitsOf(value);
      if (key.length < 7 || key.length > 18 || phoneSeen.has(key)) continue;
      if (/^\d{4,5}\s/.test(line) && isAddressLine(line)) continue;
      phoneSeen.add(key);
      phones.push(value);
    }
  }

  const emails = [];
  const emailSeen = new Set();
  for (const match of source.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi)) {
    const value = match[0].toLowerCase();
    if (emailSeen.has(value)) continue;
    emailSeen.add(value);
    emails.push(value);
  }

  const menu = [];
  const menuSeen = new Set();
  for (const scope of source.match(/<nav\b[\s\S]*?<\/nav>/gi) || []) {
    for (const match of scope.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
      const label = aiClean(stripTags(match[1]).replace(/<[^>]+>/g, " "));
      if (label.length < 2 || label.length > 60 || menuSeen.has(label.toLowerCase())) continue;
      menuSeen.add(label.toLowerCase());
      menu.push(label);
      if (menu.length >= 16) break;
    }
    if (menu.length >= 16) break;
  }

  const images = [];
  const imageSeen = new Set();
  let imagesFound = 0;
  const headerHtml = source.match(/<header\b[\s\S]*?<\/header>/i)?.[0] || "";
  for (const match of source.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (!attrs.src || String(attrs.src).toLowerCase().startsWith("data:")) continue;
    if (String(attrs.width) === "1" || String(attrs.height) === "1") continue;
    const src = aiUrl(attrs.src, base);
    if (!src || imageSeen.has(src)) continue;
    imageSeen.add(src);
    imagesFound += 1;
    if (images.length >= MAX_FACT_IMAGES) continue;
    const width = Math.round(Number(String(attrs.width || "").replace(/[^\d.]/g, "")) || 0);
    const height = Math.round(Number(String(attrs.height || "").replace(/[^\d.]/g, "")) || 0);
    images.push({
      src,
      alt: "alt" in attrs ? attrs.alt : "",
      hasAlt: "alt" in attrs,
      width,
      height,
      srcset: aiSrcsetCandidates(attrs.srcset, base),
      sizes: aiClean(attrs.sizes),
      className: aiClean(attrs.class),
      logo: imageIsLogo(attrs, headerHtml.includes(match[0])),
    });
  }

  let logo = images.find((image) => image.logo && image.width && image.height) || images.find((image) => image.logo) || null;
  if (!logo && headerHtml) {
    const first = images[0];
    if (first && headerHtml.includes(first.src.split("/").pop() || "")) logo = { ...first, logo: true };
  }
  if (logo) {
    const index = images.findIndex((image) => image.src === logo.src);
    if (index !== -1) images[index] = { ...images[index], logo: true };
  }

  const noteParts = [];
  if (tooMuchText) {
    noteParts.push(`This page has more than ${Math.round(MAX_FACT_TEXT_CHARS / 1000)} KB of text, so Uplift read the first part.`);
  }
  if (imagesFound > MAX_FACT_IMAGES) {
    noteParts.push(`This page has ${imagesFound} pictures, so Uplift kept the first ${MAX_FACT_IMAGES}.`);
  }

  const features = detectFeatures(source, base);
  const facts = {
    lang: page.lang,
    host: page.host || aiHost(base),
    title: page.title,
    description: page.description,
    siteName: page.siteName,
    headings,
    paragraphs,
    menu,
    hours,
    prices,
    addresses,
    phones: phones.slice(0, 4),
    emails: emails.slice(0, 4),
    images,
    imagesFound,
    logo,
    links: page.links,
    fields: page.fields,
    form: page.form,
    media: page.media || [],
    embeds: page.embeds || [],
    features,
    proof: page.proof || null,
    savedAnswers: page.savedAnswers || null,
    textChars: fullText.length,
    tooBig: tooMuchText || imagesFound > MAX_FACT_IMAGES,
    note: noteParts.join(" "),
  };

  const checks = [];
  headings.forEach((heading) => checks.push({ kind: "heading", value: heading.text, label: `heading "${heading.text}"` }));
  prices.forEach((price) => checks.push({ kind: "price", value: price, label: `price "${price}"` }));
  hours.forEach((hour) => checks.push({ kind: "hours", value: hour, label: `hours "${hour}"` }));
  phones.slice(0, 4).forEach((phone) => checks.push({ kind: "phone", value: phone, label: `phone "${phone}"` }));
  emails.slice(0, 4).forEach((email) => checks.push({ kind: "email", value: email, label: `mail "${email}"` }));
  addresses.slice(0, 6).forEach((address) => checks.push({ kind: "address", value: address, label: `address "${address}"` }));
  facts.checks = checks;
  return facts;
}

function matchHeading(item, pageCompact) {
  const key = compact(item.value);
  if (!key) return true;
  return pageCompact.includes(key);
}

function matchPrice(item, pageCompact, pageDigits) {
  const value = item.value;
  const digits = digitsOf(value).replace(/^0+/, "");
  if (digits && !pageDigits.includes(digits)) return false;
  const currency = /€|\$|£/.test(value) ? (value.match(/€|\$|£/g) || []).join("") : "";
  if (currency) {
    if (currency === "€" && !pageCompact.includes("€")) return false;
    if (currency === "$" && !pageCompact.includes("$")) return false;
    if (currency === "£" && !pageCompact.includes("£")) return false;
  }
  if (/chf|eur\b/i.test(value) && !/chf|€/.test(pageCompact)) return false;
  return true;
}

function matchHours(item, pageTextLower, pageTimes) {
  const times = timesIn(item.value);
  if (!times.length) return compact(pageTextLower).includes(compact(item.value));
  for (const time of times) {
    if (!pageTimes.has(time)) return false;
  }
  const lower = item.value.toLowerCase();
  for (const [key, words] of Object.entries(DAY_WORDS)) {
    const used = words.some((word) => new RegExp(`\\b${word}\\b`, "i").test(lower));
    if (!used) continue;
    const present = words.some((word) => new RegExp(`\\b${word}\\b`, "i").test(pageTextLower));
    if (!present) return false;
  }
  return true;
}

/** Step two, proof: every fact from step one must still be on the new page. */
export function keepCheck(facts, html) {
  const source = String(html ?? "");
  const pageText = aiPlainText(source);
  const pageTextLower = pageText.toLowerCase();
  const pageCompact = compact(pageText);
  const pageDigits = digitsOf(pageText);
  const pageTimes = new Set(timesIn(pageText));
  const missing = [];
  let kept = 0;
  for (const item of facts.checks || []) {
    let ok = false;
    if (item.kind === "heading") ok = matchHeading(item, pageCompact);
    else if (item.kind === "price") ok = matchPrice(item, pageCompact, pageDigits);
    else if (item.kind === "hours") ok = matchHours(item, pageTextLower, pageTimes);
    else if (item.kind === "phone") {
      const digits = digitsOf(item.value);
      const tail = digits.slice(-7);
      ok = digits.length > 0 && (pageDigits.includes(digits) || (tail.length >= 7 && pageDigits.includes(tail)));
    } else if (item.kind === "email") ok = source.toLowerCase().includes(String(item.value).toLowerCase());
    else if (item.kind === "address") ok = pageCompact.includes(compact(item.value));
    if (ok) kept += 1;
    else missing.push(item);
  }
  let imagesKept = 0;
  const imageMissing = [];
  for (const image of facts.images || []) {
    if (source.includes(image.src)) imagesKept += 1;
    else imageMissing.push({ kind: "image", value: image.src, label: `picture "${image.src}"` });
  }
  const total = (facts.checks || []).length;
  return {
    total,
    kept,
    missing,
    imagesTotal: (facts.images || []).length,
    imagesKept,
    imagesMissing: imageMissing,
    keptText: `${kept} of ${total} kept`,
  };
}

function aiTitle(value, facts) {
  let title = aiClean(value);
  if (!title) title = aiClean(facts.title || facts.headings[0]?.text || facts.siteName || facts.host);
  if (!title) title = "Website";
  if (title.length < 15 && facts.siteName && !title.toLowerCase().includes(facts.siteName.toLowerCase())) title = `${title} — ${facts.siteName}`;
  if (title.length < 15 && facts.host) title = `${title} — ${facts.host}`;
  if (title.length < 15) title = `${title} — website`;
  if (title.length > 60) {
    const cut = title.slice(0, 60);
    const space = cut.lastIndexOf(" ");
    title = (space > 30 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "");
  }
  return title;
}

function aiDescription(value, facts) {
  let text = aiClean(value);
  if (!text) text = aiClean(facts.description || facts.paragraphs[0] || facts.headings[0]?.text || "");
  if (text.length < 50) text = aiClean(`${text} ${facts.siteName || facts.host}.`);
  if (text.length < 50) text = aiClean(`${text} Information, opening hours and contact for ${facts.siteName || facts.host}.`);
  if (text.length > 160) {
    const cut = text.slice(0, 157);
    const space = cut.lastIndexOf(" ");
    text = `${(space > 90 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "")}…`;
  }
  return text;
}

function factImageFor(src, facts) {
  const image = (facts.images || []).find((item) => item.src === src);
  if (image) return image;
  if (facts.logo && facts.logo.src === src) return facts.logo;
  return null;
}

function stripDangerous(html) {
  return String(html ?? "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "")
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "")
    .replace(/<(object|embed|applet|frame|frameset)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|iframe|object|embed|applet|base)\b[^>]*>/gi, "")
    .replace(/<link\b[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/((?:href|src|action)\s*=\s*)(["'])\s*javascript:[^"']*\2/gi, '$1"#"')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi, "");
}

function stripExternalCss(css, facts) {
  const allowed = new Set((facts.images || []).map((image) => image.src));
  if (facts.logo) allowed.add(facts.logo.src);
  return String(css ?? "")
    .replace(/@import[^;]+;/gi, "")
    .replace(/url\(\s*(["']?)(https?:\/\/[^)"']+)\1\s*\)/gi, (match, _quote, src) => (allowed.has(src) ? match : "none"))
    .replace(/(^|[;{\s])(?:min-)?width\s*:\s*(\d{3,})px/gi, (match, lead, size) => (Number(size) > 360 ? `${lead}max-width:100%` : match));
}

const SAFETY_CSS = "*,*::before,*::after{box-sizing:border-box}html,body{max-width:100%;overflow-x:clip}img,svg,video,iframe,canvas{max-width:100%;height:auto}h1,h2,h3,h4,h5,h6,p,li,a,blockquote,figcaption,label,summary,dd,dt,td,th{overflow-wrap:anywhere}pre,code{max-width:100%;overflow-x:auto;white-space:pre-wrap}table{display:block;width:100%;max-width:100%;overflow-x:auto;border-collapse:collapse}td,th{overflow-wrap:anywhere}input,select,textarea,button{max-width:100%}main,section,article,header,footer,nav,form,div{min-width:0}:focus-visible{outline:3px solid #111;outline-offset:2px;box-shadow:0 0 0 5px #fff}";

function rebuildImageTag(tag, facts) {
  const attrs = parseAttributes(tag);
  const src = String(attrs.src || "").trim();
  const image = factImageFor(src, facts);
  if (!image) return "";
  const isLogo = Boolean(image.logo);
  // Keep the customer's alt exactly. Never take an invented one from the model.
  const alt = typeof image.alt === "string" ? image.alt : "";
  const style = String(attrs.style || "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part && !/^(object-fit|width|height|max-width|max-height|aspect-ratio)\s*:/i.test(part))
    .join(";");
  const parts = [`<img src="${escapeHtml(image.src)}"`];
  if (attrs.class) parts.push(` class="${escapeHtml(attrs.class)}"`);
  if (attrs.id) parts.push(` id="${escapeHtml(attrs.id)}"`);
  parts.push(` alt="${escapeHtml(alt)}"`);
  if (image.width) parts.push(` width="${image.width}"`);
  if (image.height) parts.push(` height="${image.height}"`);
  const srcset = (Array.isArray(image.srcset) ? image.srcset : [])
    .filter((part) => part && part.src)
    .map((part) => `${part.src}${part.descriptor ? ` ${part.descriptor}` : ""}`);
  if (srcset.length) {
    parts.push(` srcset="${escapeHtml(srcset.join(", "))}"`);
    if (image.sizes) parts.push(` sizes="${escapeHtml(image.sizes)}"`);
  }
  if (attrs.loading) parts.push(` loading="${escapeHtml(attrs.loading)}"`);
  if (attrs.fetchpriority) parts.push(` fetchpriority="${escapeHtml(attrs.fetchpriority)}"`);
  if (isLogo) parts.push(" data-logo");
  if (style) parts.push(` style="${escapeHtml(style)}"`);
  parts.push(' decoding="async">');
  return parts.join("");
}

function fixHeadings(html) {
  return normalizeHeadingsHtml(html);
}

function fixLabels(html) {
  const labels = html.match(/<label\b[^>]*>[\s\S]*?<\/label>/gi) || [];
  return html.replace(/<(input|select|textarea)\b([^>]*)>/gi, (match, tag, attrsRaw) => {
    const attrs = parseAttributes(match);
    const type = (attrs.type || "text").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) return match;
    if (attrs["aria-label"] || attrs["aria-labelledby"] || attrs.title) return match;
    if (labels.some((label) => label.includes(match))) return match;
    if (attrs.id && new RegExp(`<label[^>]*\\bfor\\s*=\\s*["']${attrs.id}["']`, "i").test(html)) return match;
    // Only the field's own hint text can name it. Never invent a label.
    const hint = aiClean(attrs.placeholder || attrs["aria-placeholder"] || "");
    if (!hint) return match;
    return `<${tag}${attrsRaw} aria-label="${escapeHtml(hint)}">`;
  });
}

/** Turn the CSS fix list into plain change lines for the result page. */
export function cssChangeLines(changes = []) {
  const seen = new Set();
  const lines = [];
  for (const change of changes) {
    const what = String(change.what || "").trim();
    if (!what || seen.has(what)) continue;
    seen.add(what);
    const why = change.status === "skipped" ? `Skipped: ${String(change.why || "").trim()}` : String(change.why || "").trim();
    lines.push({ id: `css-${change.id}`, what, why: why.endsWith(".") ? why : `${why}.` });
    if (lines.length >= 6) break;
  }
  return lines;
}

/**
 * Make a model page safe and complete without changing its design.
 * This is the part that must never fail, whatever the model sends.
 */
export function sanitizeAiPage(raw, facts, options = {}) {
  const brand = options.brand || null;
  let html = String(raw ?? "")
    .replace(/```(?:html)?/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = html.search(/<!doctype|<html/i);
  if (start > 0) html = html.slice(start);
  const end = html.toLowerCase().lastIndexOf("</html>");
  if (end !== -1) html = html.slice(0, end + 7);
  if (!html) return "";

  html = stripDangerous(html);

  // CSS: keep the model's own design, remove outside loads and unsafe widths.
  const styles = [];
  const cssChanges = options.cssChanges || null;
  const background = pageBackground(html);
  html = html.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (match, css) => {
    const fixed = fixTemplateCss(stripExternalCss(css, facts), { background });
    if (cssChanges) cssChanges.push(...fixed.changes);
    styles.push(fixed.css);
    return "";
  });
  html = html.replace(/\sstyle\s*=\s*"([^"]*)"/gi, (match, css) => ` style="${escapeHtml(stripExternalCss(css, facts))}"`);

  // Images: only the customer's own pictures, full frame, right size.
  html = html.replace(/<img\b[^>]*>/gi, (tag) => rebuildImageTag(tag, facts));

  // One document, one language, one head.
  const lang = /^[a-z]{2}(-[a-z]{2,8})?$/i.test(String(facts.lang || "")) ? facts.lang : "en";
  if (!/<html\b/i.test(html)) html = `<!doctype html><html lang="${escapeHtml(lang)}"><head></head><body>${html}</body></html>`;
  html = html.replace(/<html\b([^>]*)>/i, (match, attrs) => {
    const cleaned = String(attrs || "").replace(/\blang\s*=\s*("[^"]*"|'[^']*')/i, "");
    return `<html${cleaned} lang="${escapeHtml(lang)}">`;
  });
  if (!/<head\b/i.test(html)) html = html.replace(/<html([^>]*)>/i, `<html$1><head></head>`);
  if (!/<body\b/i.test(html)) html = html.replace(/<\/html>/i, "<body></body></html>");

  // Title and description, written from the customer's own words.
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = aiTitle(titleMatch ? aiClean(titleMatch[1]) : "", facts);
  if (titleMatch) html = html.replace(titleMatch[0], `<title>${escapeHtml(title)}</title>`);
  else html = html.replace(/<head([^>]*)>/i, `<head$1><title>${escapeHtml(title)}</title>`);

  const descriptionMatch = html.match(/<meta\b[^>]*name\s*=\s*["']description["'][^>]*>/i);
  const description = aiDescription(descriptionMatch ? parseAttributes(descriptionMatch[0]).content : "", facts);
  if (descriptionMatch) html = html.replace(descriptionMatch[0], `<meta name="description" content="${escapeHtml(description)}">`);
  else html = html.replace(/<head([^>]*)>/i, `<head$1><meta name="description" content="${escapeHtml(description)}">`);

  const visibleName = aiClean(
    facts.siteName
    || (facts.logo?.alt ? String(facts.logo.alt).replace(/\s+(?:logo|logotype)\s*$/i, "") : "")
    || facts.headings?.[0]?.text
    || "",
  ).slice(0, 80);
  const knownUrl = shareMetaUrl(options.canonicalUrl || options.canonical || options.siteUrl || options.publicUrl || "");
  html = shareMetaApply(html, { title, description, siteName: visibleName, url: knownUrl });

  if (!/<meta\b[^>]*charset/i.test(html)) html = html.replace(/<head([^>]*)>/i, `<head$1><meta charset="utf-8">`);
  if (!/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(html)) {
    html = html.replace(/<head([^>]*)>/i, `<head$1><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`);
  }
  html = html.replace(/<head([^>]*)>/i, `<head$1><meta name="generator" content="Uplift ${escapeHtml(AI_VERSION)}">`);
  html = html.replace(/<head([^>]*)>/i, `<head$1><meta name="color-scheme" content="dark light">`);

  // Structure: one h1, headings in order, labels, and at least one link.
  html = fixHeadings(html);
  html = fixLabels(html);
  if (!/<a\b[^>]*\bhref\s*=/i.test(html) && facts.links && facts.links.length) {
    const links = facts.links.slice(0, 5).map((link) => `<li><a href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a></li>`).join("");
    html = html.replace(/<\/body>/i, `<nav aria-label="Links"><ul>${links}</ul></nav></body>`);
  }

  // Forms may only go where the original form went.
  html = html.replace(/<form\b[^>]*>/gi, (tag) => {
    const attrs = parseAttributes(tag);
    const action = facts.form?.action || "";
    const method = facts.form?.method === "post" ? "post" : "get";
    if (!action) return `<form${attrs.class ? ` class="${escapeHtml(attrs.class)}"` : ""} method="${method}">`;
    return `<form action="${escapeHtml(action)}" method="${method}"${attrs.class ? ` class="${escapeHtml(attrs.class)}"` : ""}>`;
  });

  // No invented sections: keep the customer's own words. The model only writes.
  const safeCss = [`${SAFETY_CSS}`, ...styles].join("\n");
  const cssBlock = `<style>${safeCss}</style>`;
  if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, `${cssBlock}</head>`);
  else html = `${cssBlock}${html}`;

  // Images: hero eager and high priority, all others lazy with known sizes.
  html = normalizeImagesHtml(html, {
    baseUrl: options.baseUrl || options.base || "",
    dimensions: options.imageDimensions || null,
    ensureCss: false,
    skipSized: false,
    report: options.imageReport || null,
  });

  // Tidy the size without touching the words.
  html = html.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n");
  return html.trim();
}

/** True when the page could scroll sideways on a 390 px phone. */
export function hasOverflowRisk(html) {
  const source = String(html ?? "");
  const styles = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]);
  const inline = [...source.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((match) => match[1]);
  const outsideMedia = styles.map((css) => {
    let depth = 0;
    let out = "";
    for (let index = 0; index < css.length; index += 1) {
      if (css.startsWith("@media", index)) {
        const open = css.indexOf("{", index);
        if (open === -1) break;
        depth += 1;
        index = open;
        out += " ";
        continue;
      }
      if (css[index] === "{" && depth > 0) depth += 1;
      else if (css[index] === "}" && depth > 0) depth -= 1;
      else if (depth === 0) out += css[index];
    }
    return out;
  });
  for (const css of [...outsideMedia, ...inline]) {
    for (const match of css.matchAll(/(?:^|[;{\s])width\s*:\s*(\d{3,})px/gi)) {
      if (Number(match[1]) > 360) return true;
    }
    for (const match of css.matchAll(/(?:^|[;{\s])min-width\s*:\s*(\d{3,})px/gi)) {
      if (Number(match[1]) > 300) return true;
    }
  }
  if (/<table\b/i.test(source) && !/<style[^>]*>[^<]*table\s*\{[^}]*max-width\s*:\s*100%/i.test(source)) return true;
  return false;
}

function factsForPrompt(facts) {
  return {
    language: facts.lang,
    title: facts.title,
    headings: facts.headings,
    paragraphs: facts.paragraphs,
    menu: facts.menu,
    hours: facts.hours,
    prices: facts.prices,
    phones: facts.phones,
    emails: facts.emails,
    addresses: facts.addresses,
    images: facts.images.map(({ src, alt, width, height }) => ({ src, alt, width, height })),
    logo: facts.logo ? { src: facts.logo.src, alt: facts.logo.alt, width: facts.logo.width, height: facts.logo.height } : null,
    links: facts.links.map(({ href, text }) => ({ href, text })),
    form: facts.form,
    fields: facts.fields.map((field) => ({ label: field.label, type: field.type })),
    features: (facts.features || []).map((feature) => feature.kind),
    proof: facts.proof || null,
    media: facts.media || [],
    embeds: facts.embeds || [],
  };
}

/** Stable cache prefix: system rules, style rules and the design system.
 * Keep this block byte-identical for every build; it is the cached input. */
export const WRITE_STABLE_PROMPT = [
  MODEL_PROMPT_PREFIX,
  "",
  "You are a senior web designer who writes production HTML and CSS for small business pages.",
    "Rewrite the page described by FACTS as one complete, self-contained HTML document.",
    "",
    "HARD RULES — a violation makes the whole page unusable:",
    "1. Keep every fact exactly. Every heading text, every price, every opening-hours line, every phone number, every email address, every postal address and every image URL in FACTS must appear on the new page. Do not change a number, a name, a time or a link.",
    "2. Write in the page's own language. Never translate. You may rewrite marketing sentences, but keep the same meaning and do not add claims, offers, testimonials, awards or people who are not in FACTS.",
    "3. Use only the image URLs in FACTS. Show each picture in full frame: no cover-cropping, no stretching, no changing the aspect ratio. Give every img its width and height from FACTS when they are known. The logo keeps its own size. Keep each image's alt text exactly as FACTS gives it; alt=\"\" stays empty. Never invent alt text.",
    "4. No <script>, no <iframe>, no external CSS, no web fonts, no trackers. One inline <style> block. The page must work with JavaScript off.",
    "5. One <h1> with the strongest true headline. Then <h2> and <h3> in order, without skipping a level. Use real HTML5 landmarks: header, nav, main, section, footer. Give a form field a label only from its own text; never invent a label.",
    "6. Mobile first: the page must fit 390 px with no sideways scroll. Big type on the main action, generous spacing, readable contrast.",
    "7. Keep all real links from FACTS (menu, phone, mail, contact). Use tel: and mailto: links for phone and mail.",
    "8. Build a full page, never a quarter page: a hero that fills the first phone screen, at least six real sections, a questions section, a contact form and a footer. No empty column and no large blank area.",
    "9. Keep every working part in FEATURES: menu, tabs, gallery, play control, list, settings, form, filters, search and external links. If a part cannot be rebuilt, say so in a comment; never drop it silently.",
    "10. If FACTS are thin, write the missing parts from the business type and mark them as a starting point. Never invent a price, a time, an address, a person, a review or an award.",
    "11. Output raw HTML only. No markdown, no code fences, no explanation.",
    "12. When FACTS.phones has a number, put a tap-to-call tel: link with the number in the page header. Add a small sticky call button with a tel: link that shows only on phones (max-width: 640px), stays at the bottom, and is small enough not to cover content. Hide it on desktop and on print. When FACTS.phones is empty, add no call button and no tel: link.",
    "13. If FACTS.proof is present, show one proof line with its exact words and name next to the main call to action. Never invent a review, a rating or a count. If FACTS.proof is null, show no proof line.",
    "14. Add a short \"what happens next\" block with three plain steps from FACTS (for example call, quote, visit). Add no promise, price or time that is not in FACTS. Write the new text in the page language.",
    "",
    "DESIGN BRIEF — this must look like a designed business page, not a document:",
    "- Write a full design system in one inline <style>: :root colour, space and radius tokens; a fluid type scale with clamp(); a responsive grid; cards; a clear primary button; a footer.",
    "- Header: the brand name and a short nav built from FACTS, with a visible primary action (call, book, order or contact) from FACTS.",
    "- Hero: the real <h1> at clamp(2.6rem, 9vw, 5.4rem), one short true intro line, and the primary action. It must fill the first screen on a 390 px phone.",
    "- Sections: 3 to 6, each with a real heading from FACTS. Put prices, hours or a product list in cards, a grid or a real table when the facts group that way. Keep body text at 1rem to 1.125rem, line-height about 1.6.",
    "- Space: use a scale (8, 16, 24, 40, 72) and a content width of about 1100 px with 20 to 40 px side padding. Nothing may exceed 100% width.",
    "- Motion: at most one subtle CSS-only entrance or hover. Add a prefers-reduced-motion rule that turns it off. No JavaScript.",
    "- Write at least 2.5 KB of CSS. Use the customer's own colours and logo. Do not copy the Uplift site.",
    "",
    DESIGN_SYSTEM_PROMPT,
  ].join("\n");

/** The write prompt: stable rules first, then the per-visit facts last. */
export function buildWritePrompt(facts, options = {}) {
  const style = STYLE_SEEDS[options.style] || STYLE_SEEDS.brand;
  const brand = options.brand || {};
  const identity = options.identity || null;
  const answers = normalizeAnswers(options.answers, facts);
  const featureList = (facts.features || []).map((feature) => feature.kind).join(", ") || "none";
  const palette = identity
    ? `background ${identity.bg}, text ${identity.ink}, accent ${identity.accent}, accent text ${identity.accentInk}, links ${identity.link}.`
    : `page background ${brand.bg || "customer colour"}, surface ${brand.surface || "customer colour"}, ink ${brand.ink || "near black"}, accent ${brand.accent || "customer accent"}, accent text ${brand.accentText || brand.accent || "accent"}.`;
  const type = identity
    ? `Body font ${identity.fonts.body.stack}. Heading font ${identity.fonts.heading.stack}.`
    : "";
  return [
    WRITE_STABLE_PROMPT,
    "",
    `Feature kinds in FACTS: ${featureList}.`,
    "",
    "THE OWNER'S ANSWERS — these win over the style seed:",
    `- Colours: ${answers.colours === "new" ? "use a new palette with one accent, not the old colours" : "keep the owner's own colours"}.`,
    `- Visuals: ${answers.visuals === "new" ? "do not use the old photos or logo; use CSS art and type instead" : "keep the owner's logo and photos"}.`,
    `- Tone: ${answers.tone}.`,
    `- Language: ${answers.lang}. Keep every fact exactly, even when the surrounding text is in this language.`,
    answers.brief ? `- The owner describes the page like this: "${answers.brief}"` : "- The owner gave no extra description.",
    "",
    "THE CUSTOMER'S OWN BRAND — this wins over the style seed:",
    `- Colours: ${palette}`,
    type ? `- Type: ${type} Use these family names and the fallback stack. Do not load any font from the internet.` : "",
    "- The logo is the customer's own file at its own size. Never redraw, crop or recolour it.",
    "- The style seed decides layout, spacing and the type scale only. It never replaces their colours or fonts.",
    "",
    `STYLE SEED: ${style.name}. ${palette}`,
    "Use this seed for layout, spacing and the type scale. Keep the customer's own colours, fonts and logo.",
    "",
    "FACTS (truth; change no value):",
    JSON.stringify(factsForPrompt(facts)),
  ].join("\n");
}

/** Compact repair context: design tokens, class names, existing headings and
 * only the markup near the insertion point. Never resend the whole page. */
function repairPageContext(pageHtml) {
  const source = String(pageHtml || "");
  const css = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join("\n");
  const body = source.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] || source;
  const markup = body
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const headings = [...markup.matchAll(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/gi)]
    .map((match) => aiClean(stripTags(match[1])).slice(0, 90))
    .filter(Boolean)
    .slice(0, 24);
  const classNames = [
    ...markup.matchAll(/class\s*=\s*["']([^"']+)["']/gi),
  ].flatMap((match) => match[1].split(/\s+/)).filter(Boolean);
  for (const match of css.matchAll(/\.([a-zA-Z_][\w-]*)/g)) classNames.push(match[1]);
  const classes = [...new Set(classNames)].slice(0, 120);
  const tokens = (css.match(/:root\s*\{[^}]*\}/g) || []).join(" ").slice(0, 1200);
  const head = markup.slice(0, 600);
  const tail = markup.slice(-1200);
  return [
    tokens ? `Root tokens:\n${tokens}` : "",
    headings.length ? `Existing headings: ${headings.join(" | ")}` : "",
    classes.length ? `Existing classes: ${classes.join(", ")}` : "",
    markup ? `Markup start:\n${head}\nMarkup near the insertion point:\n${tail}` : "",
  ].filter(Boolean).join("\n");
}

/** Stable cache prefix for repair: rules and the JSON shape only. */
export const REPAIR_STABLE_PROMPT = [
  MODEL_PROMPT_PREFIX,
  "",
  "You wrote an HTML page. It is missing facts from the original page. This is not allowed.",
  "Return ONLY a JSON object, no markdown, of this exact shape:",
  '{"html":"<section>...</section>"}',
  "The html value is one or more blocks that add the missing facts. Use the same language, the same CSS classes and the same visual style as the page below. Add only what is missing. Do not repeat facts that are already there. Do not add new facts.",
].join("\n");

/** The repair prompt: only the missing blocks, in the page's own design. */
export function buildRepairPrompt(facts, missing, after, pageHtml, options = {}) {
  const list = missing.map((item) => " - " + item.label).join("\n");
  const findings = (after?.findings || []).map((finding) => ` - ${finding.title}`).join("\n");
  return [
    REPAIR_STABLE_PROMPT,
    "",
    `STYLE SEED: ${(STYLE_SEEDS[options.style] || STYLE_SEEDS.brand).name}.`,
    "",
    "Page style and relevant fragments (not the whole page):",
    repairPageContext(pageHtml),
    "",
    "Missing facts:",
    list || " - none",
    findings ? "Also fix these checks:\n" + findings : "",
  ].join("\n");
}

function extractJson(text) {
  const body = String(text || "").replace(/```(?:json)?/gi, "").trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

function sanitizeFragment(raw, facts) {
  let fragment = stripDangerous(String(raw ?? "").replace(/```(?:html)?/gi, "").replace(/```/g, ""));
  const bodyMatch = fragment.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (bodyMatch) fragment = bodyMatch[1];
  fragment = fragment.replace(/<head\b[\s\S]*?<\/head>/gi, "");
  fragment = fragment.replace(/<html\b[^>]*>|<\/html>|<!doctype[^>]*>/gi, "");
  fragment = fragment.replace(/<img\b[^>]*>/gi, (tag) => rebuildImageTag(tag, facts));
  return fragment.trim();
}

/** Put the repair block into the page, before </main> or </body>. */
export function applyRepair(pageHtml, raw, facts) {
  const parsed = extractJson(raw);
  const fragment = sanitizeFragment(parsed?.html || parsed?.fragment || "", facts);
  if (!fragment) return "";
  const page = String(pageHtml || "");
  if (/<\/main>/i.test(page)) return page.replace(/<\/main>/i, `${fragment}</main>`);
  if (/<\/body>/i.test(page)) return page.replace(/<\/body>/i, `${fragment}</body>`);
  return `${page}${fragment}`;
}

function countSections(html) {
  return (String(html).match(/<section\b/gi) || []).length || (String(html).match(/<h2\b/gi) || []).length;
}

/** The visible, plain list of what really changed. */
export function buildAiChanges(facts, newHtml, before, after) {
  const changes = [];
  const source = String(newHtml);
  const beforeSections = Math.max(1, (facts.headings || []).filter((heading) => heading.level <= 2).length);
  const afterSections = countSections(source);
  const css = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join(" ");
  const bigHeadline = /h1\s*\{[^}]*font-size\s*:\s*(?:clamp\([^)]*(?:[3-9](?:\.\d+)?rem|[4-9]\dpx)|[3-9](?:\.\d+)?rem|[5-9]\dpx)/i.test(css);
  if (bigHeadline) {
    changes.push({ id: "headline", what: "A bigger headline", why: "The first thing people see now says what you offer, in one look." });
  }
  if (afterSections !== beforeSections) {
    changes.push({
      id: "sections",
      what: `${numberWord(afterSections)} sections instead of ${numberWord(beforeSections)}`,
      why: "Fewer, clearer blocks are easier to scan on a phone.",
    });
  }
  const hoursInTable = facts.hours.length > 0 && /<(table|dl)\b/i.test(source) && timesIn(source).length > 0;
  if (hoursInTable) {
    changes.push({ id: "hours", what: "Your opening hours in a table", why: "People see the day and the time in one line, without reading a paragraph." });
  }
  if (facts.prices.length > 0 && /<(ul|ol|table)\b/i.test(source)) {
    changes.push({ id: "prices", what: "Your prices as a clear list", why: "Each price stands alone, so nobody has to hunt for it." });
  }
  if ((facts.phones.length || facts.emails.length) && /href\s*=\s*["'](?:tel|mailto):/i.test(source)) {
    changes.push({ id: "contact", what: "Phone and email as tap buttons", why: "On a phone, one tap starts the call or the mail." });
  }
  if (facts.images.length) {
    changes.push({ id: "images", what: `All ${facts.images.length} ${facts.images.length === 1 ? "picture" : "pictures"} kept in full frame`, why: "No face is cropped and no photo is stretched. The logo keeps its own size." });
  }
  changes.push({ id: "mobile", what: "One page that fits a phone", why: "No sideways scroll at 390 px, and the page works with JavaScript off." });
  changes.push({ id: "keptfacts", what: `Your words, ${facts.checks.length} facts and ${facts.images.length} pictures kept`, why: "Uplift changes the design. It never changes your prices, hours, names or contact details." });
  return changes.slice(0, 7);
}

function speedEstimate(bytes) {
  // Slow 3G, Lighthouse profile: 400 kbps down, 400 ms round trip.
  return 400 + Math.round((Number(bytes) || 0) / 50);
}

function qualityOf(html, after) {
  const bytes = new TextEncoder().encode(String(html)).length;
  const loadMs = speedEstimate(bytes);
  return {
    score: Number(after?.score) || 0,
    javascriptOff: !after?.metrics?.javaScriptRequired,
    fitsPhone: !hasOverflowRisk(html),
    bytes,
    loadMs,
    fast: loadMs <= 1200,
  };
}

function needsWork(check, after, html) {
  const bytes = new TextEncoder().encode(String(html)).length;
  return (
    (check.missing || []).length > 0 ||
    (check.imagesMissing || []).length > 0 ||
    Number(after?.score) < 100 ||
    hasOverflowRisk(html) ||
    bytes > MAX_AI_PAGE_BYTES
  );
}

function emptyCheck(facts) {
  return {
    total: (facts.checks || []).length,
    kept: 0,
    missing: (facts.checks || []).slice(),
    imagesTotal: (facts.images || []).length,
    imagesKept: 0,
    imagesMissing: (facts.images || []).map((image) => ({ kind: "image", value: image.src, label: image.src })),
    keptText: `0 of ${(facts.checks || []).length} kept`,
  };
}

/**
 * The whole upgrade: read, write, prove, repair, fall back.
 * @param {{html: string, url?: string, finalUrl?: string, style?: string,
 *   callModel?: (prompt: string, meta: {kind: string, attempt: number}) => Promise<string>,
 *   version?: string}} input
 */
function applyAiImageDimensions(facts, page, brand, dimensions, base = "") {
  if (!dimensions) return;
  const lookup = (src) => {
    const keys = [src];
    try { keys.push(new URL(src, base || undefined).href); } catch { /* relative source */ }
    for (const key of keys) {
      const value = dimensions instanceof Map ? (dimensions.has(key) ? dimensions.get(key) : null) : dimensions[key];
      if (value && typeof value === "object") {
        const width = Math.round(Number(value.width) || 0);
        const height = Math.round(Number(value.height) || 0);
        if (width > 0 && height > 0) return { width, height };
      }
    }
    return null;
  };
  const apply = (image) => {
    if (!image?.src || (image.width && image.height)) return;
    const dims = lookup(image.src);
    if (dims) { image.width = dims.width; image.height = dims.height; }
  };
  for (const image of facts?.images || []) apply(image);
  for (const image of page?.images || []) apply(image);
  apply(page?.ogImage);
  apply(facts?.logo);
  apply(brand?.logo);
}

export async function upgradeWithAi({ html, url = "", finalUrl = "", style = "brand", callModel, version = AI_VERSION, answers = null, engineDetail = "", beforeAnalysis = null, onProgress = null, fetchImpl = (typeof fetch === "function" ? fetch : null), imageCache = null, imageTimeoutMs = undefined, imageBudgetMs = undefined }) {
  const source = String(html ?? "");
  const base = finalUrl || url || "";
  const started = Date.now();
  const progress = (stage, status = "start") => {
    try {
      onProgress?.({ stage, status });
    } catch {
      /* progress is cosmetic and must never stop a build */
    }
  };
  progress("prepare", "start");
  const prepared = prepareUpgradeSource(source, url, base);
  const { facts, page, ownerBrand, beforeFeatures } = prepared.value;
  const merged = normalizeAnswers({ ...(facts.savedAnswers || {}), ...(answers || {}) }, page);
  const brand = merged.colours === "new"
    ? { ...newBrand(page), logo: merged.visuals === "new" ? null : ownerBrand.logo }
    : { ...ownerBrand };
  const identity = extractIdentity(source, facts, base, brand);
  const imageCacheMap = imageCache instanceof Map ? imageCache : new Map();
  // Only fetch dimensions for pictures that do not already carry both numbers.
  // Known width and height never change, so skipping the fetch keeps output exact.
  const missingDimensions = [];
  const needDimensions = (image) => {
    if (image?.src && !(Number(image.width) > 0 && Number(image.height) > 0)) missingDimensions.push(image.src);
  };
  (facts.images || []).forEach(needDimensions);
  (page.images || []).forEach(needDimensions);
  needDimensions(page.logo);
  needDimensions(facts.logo);
  needDimensions(page.ogImage);
  needDimensions(brand.logo);
  const imageUrls = [...new Set(missingDimensions.map((src) => String(src).trim()).filter(Boolean))];
  const imageDimensionsTask = imageUrls.length && typeof fetchImpl === "function"
    ? fetchImageDimensions(imageUrls, {
        base,
        fetchImpl,
        cache: imageCacheMap,
        ...(imageTimeoutMs ? { timeoutMs: imageTimeoutMs } : {}),
        ...(imageBudgetMs ? { budgetMs: imageBudgetMs } : {}),
      }).catch(() => new Map())
    : Promise.resolve(new Map());
  let imageDimensions = null;
  const getImageDimensions = async () => {
    if (!imageDimensions) imageDimensions = await imageDimensionsTask;
    return imageDimensions;
  };
  const featureReport = (htmlValue) => {
    const after = detectFeatures(htmlValue, base);
    return { before: beforeFeatures, after, ...verifyFeatures(beforeFeatures, htmlValue) };
  };
  let aiSections = [];
  let sectionDrop = [];
  let modelError = "";
  let sectionsFailed = typeof callModel !== "function";
  // Sections and the page write do not depend on each other. Start both now;
  // the sections answer is only needed after the write and any repair.
  let sectionsTask = null;
  if (typeof callModel === "function") {
    sectionsTask = (async () => {
      let timer = 0;
      try {
        const answer = await Promise.race([
          callModel(buildSectionsPrompt(facts, { style, answers: merged }), { kind: "sections", attempt: 1 }),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("sections timeout")), SECTION_TIMEOUT_MS);
          }),
        ]);
        const checked = validateSections(answer, { facts, lang: facts.lang });
        return { ok: true, sections: checked.sections, dropped: checked.dropped };
      } catch (error) {
        return { ok: false, error: String(error?.message || error).slice(0, 300) };
      } finally {
        clearTimeout(timer);
      }
    })();
  }
  let widgetKinds = [];
  const finish = (value) => {
    if (!value) return value;
    const withBrand = applyIdentity(value, identity);
    if (!widgetKinds.length) widgetKinds = pickWidgets(facts, withBrand).kinds;
    return addLife(addWidgets(withBrand, facts), identity);
  };
  const before = beforeAnalysis || prepared.value.before;
  let calls = 0;
  let repairs = 0;
  let pageHtml = "";
  const cssChanges = [];
  let check = emptyCheck(facts);
  let after = { score: 0, findings: [], metrics: {} };

  if (typeof callModel === "function") {
    try {
      calls += 1;
      progress("write", "start");
      const writeResult = Promise.resolve()
        .then(() => callModel(buildWritePrompt(facts, { style, brand, identity, answers: merged }), { kind: "write", attempt: 1 }))
        .then((value) => ({ ok: true, value }), (error) => ({ ok: false, error }));
      const [wrote, dims] = await Promise.all([writeResult, getImageDimensions()]);
      applyAiImageDimensions(facts, page, brand, dims, base);
      if (!wrote.ok) throw wrote.error;
      const written = wrote.value;
      pageHtml = finish(sanitizeAiPage(written, facts, { brand, cssChanges, imageDimensions: dims, baseUrl: base }));
      if (pageHtml) {
        check = keepCheck(facts, pageHtml);
        after = analyzeHtml(pageHtml, { url: url || base, finalUrl: base });
      } else {
        modelError = "model returned no usable HTML";
      }
      progress("write", "done");
    } catch (error) {
      pageHtml = "";
      modelError = String(error?.message || error).slice(0, 300);
      progress("write", "failed");
    }

    while (pageHtml && repairs < MAX_MODEL_REPAIRS && needsWork(check, after, pageHtml)) {
      repairs += 1;
      try {
        calls += 1;
        progress("repair", "start");
        const promptPage = pageHtml.replace(/<script\b[^>]*data-uplift-life[^>]*>[\s\S]*?<\/script>/gi, "");
        const dims = await getImageDimensions();
        const answer = await callModel(buildRepairPrompt(facts, check.missing, after, promptPage, { style }), {
          kind: "repair",
          attempt: repairs,
        });
        const repaired = finish(normalizeImagesHtml(applyRepair(pageHtml, answer, facts), { baseUrl: base, dimensions: dims, ensureCss: false, skipSized: false }));
        if (!repaired || repaired === pageHtml) break;
        const nextCheck = keepCheck(facts, repaired);
        const nextAfter = analyzeHtml(repaired, { url: url || base, finalUrl: base });
        // A repair may never lose a fact or a check point.
        if (nextCheck.kept < check.kept || nextAfter.score < after.score) break;
        pageHtml = repaired;
        check = nextCheck;
        after = nextAfter;
        progress("repair", "done");
      } catch (error) {
        modelError = String(error?.message || error).slice(0, 300);
        progress("repair", "failed");
        break;
      }
    }
  }

  if (sectionsTask) {
    const sectionsAnswer = await sectionsTask;
    if (sectionsAnswer.ok) {
      aiSections = sectionsAnswer.sections;
      sectionDrop = sectionsAnswer.dropped;
    } else {
      sectionsFailed = true;
      if (!modelError) modelError = sectionsAnswer.error;
    }
  }

  if (pageHtml && aiSections.length) {
    pageHtml = applySections(pageHtml, aiSections, facts);
    check = keepCheck(facts, pageHtml);
    after = analyzeHtml(pageHtml, { url: url || base, finalUrl: base });
  }
  if (pageHtml) {
    const dims = await getImageDimensions();
    applyAiImageDimensions(facts, page, brand, dims, base);
    const normalized = normalizeImagesHtml(pageHtml, { baseUrl: base, dimensions: dims, ensureCss: false, skipSized: false });
    if (normalized !== pageHtml) {
      pageHtml = normalized;
      check = keepCheck(facts, pageHtml);
      after = analyzeHtml(pageHtml, { url: url || base, finalUrl: base });
    }
  }
  const ok = Boolean(pageHtml) && !needsWork(check, after, pageHtml);
  progress("done", ok ? "done" : "fallback");
  const noteSections = sectionsNote(aiSections, sectionsFailed);
  if (ok) {
    const ownerFixes = (facts.fields || [])
      .filter((field) => field.needsLabel || !field.label)
      .map((field, index) => ({ index: index + 1, name: field.hint || field.name || field.placeholder || `field ${index + 1}`, type: field.type, placeholder: field.placeholder || "" }));
    const basics = generatedBasics(pageHtml, { sourceHtml: source, ownerFixes });
    return {
      mode: "ai",
      engine: "model",
      engineDetail: engineDetail || "Gemini",
      html: pageHtml,
      changes: [...sectionChanges(aiSections), ...cssChangeLines(cssChanges), ...buildAiChanges(facts, pageHtml, before, after)],
      kept: check,
      imagesKept: check.imagesKept,
      scoreBefore: before.score,
      scoreAfter: after.score,
      before,
      after,
      brand,
      identity: identityReport(identity),
      widgets: widgetKinds,
      facts,
      answers: merged,
      features: featureReport(pageHtml),
      sections: aiSections,
      sectionsDropped: sectionDrop,
      summary: buildUpgradeSummary({
        beforeHtml: source,
        afterHtml: pageHtml,
        factsKept: check.kept,
        factsTotal: check.total,
        picturesKept: check.imagesKept,
        picturesTotal: check.imagesTotal,
        sectionsAdded: aiSections.length,
        brandPaletteKept: merged.colours !== "new" && paletteKeptIn(brand, pageHtml),
      }),
      note: [noteSections, facts.note || ""].filter(Boolean).join(" "),
      caps: {
        textChars: facts.textChars,
        textLimit: MAX_FACT_TEXT_CHARS,
        images: facts.images.length,
        imageLimit: MAX_FACT_IMAGES,
        imagesFound: facts.imagesFound,
        tooBig: facts.tooBig,
      },
      quality: qualityOf(pageHtml, after),
      repairs,
      calls,
      modelError,
      ownerFixes,
      basics,
      generatedChecks: basics,
      accessibility: accessibilityReport(source, pageHtml),
      imageReport: imageLoadingReport(pageHtml, { baseUrl: base, dimensions: await getImageDimensions(), skipSized: false }),
      ms: Date.now() - started,
    };
  }

  // Fallback: the safe template page Uplift already ships. The original stays.
  const fallbackDims = await getImageDimensions();
  const report = buildUpgradeReport({ html: source, url, finalUrl: base, engine: "rules", version, answers: merged, imageDimensions: fallbackDims });
  if (aiSections.length) {
    report.html = normalizeImagesHtml(applySections(report.html, aiSections, facts), { baseUrl: base, dimensions: fallbackDims });
    report.after = analyzeHtml(report.html, { url: url || base, finalUrl: base });
    report.scoreAfter = report.after.score;
    report.basics = generatedBasics(report.html, { sourceHtml: source, ownerFixes: report.ownerFixes });
    report.generatedChecks = report.basics;
    report.accessibility = accessibilityReport(source, report.html);
  }
  const fallbackCheck = keepCheck(facts, report.html);
  const lost = (check.missing || []).length;
  return {
    mode: "rules",
    engine: "rules",
    engineDetail: "rules",
    html: report.html,
    changes: [...sectionChanges(aiSections), ...report.changes],
    kept: fallbackCheck,
    imagesKept: fallbackCheck.imagesKept,
    scoreBefore: report.scoreBefore,
    scoreAfter: report.scoreAfter,
    before: report.before,
    after: report.after,
    brand: report.brand,
    identity: identityReport(identity),
    widgets: widgetKinds,
    facts,
    answers: merged,
    features: featureReport(report.html),
    sections: aiSections,
    sectionsDropped: sectionDrop,
    summary: buildUpgradeSummary({
      beforeHtml: source,
      afterHtml: report.html,
      factsKept: fallbackCheck.kept,
      factsTotal: fallbackCheck.total,
      picturesKept: fallbackCheck.imagesKept,
      picturesTotal: fallbackCheck.imagesTotal,
      sectionsAdded: aiSections.length,
      brandPaletteKept: merged.colours !== "new" && paletteKeptIn(report.brand, report.html),
    }),
    note: [
      noteSections,
      lost ? `${numberWord(lost)} ${lost === 1 ? "block" : "blocks"} could not be kept, so this version keeps your page as it is there.` : "",
      facts.note || "",
    ].filter(Boolean).join(" "),
    caps: {
      textChars: facts.textChars,
      textLimit: MAX_FACT_TEXT_CHARS,
      images: facts.images.length,
      imageLimit: MAX_FACT_IMAGES,
      imagesFound: facts.imagesFound,
      tooBig: facts.tooBig,
    },
    quality: qualityOf(report.html, report.after),
    repairs,
    calls,
    modelError,
    ownerFixes: report.ownerFixes || [],
    basics: report.basics,
    generatedChecks: report.basics,
    accessibility: report.accessibility || accessibilityReport(source, report.html),
    imageReport: report.imageReport || {},
    ms: Date.now() - started,
  };
}
