// Uplift — the rule-based upgrade builder.
// Takes the HTML of one page and returns a complete, self-contained new page:
// inline CSS, no scripts, no external files, no new images. The words, links,
// form fields and images come from the original page. The design is Uplift's.
//
// Runs in Deno (edge function) and Node (tests). No dependencies.

import { guardPlan } from "./copy-guard.js";
import { analyzeHtml, decodeEntities, findPhoneNumber, parseAttributes, stripTags } from "./audit.js";
import { renderPage } from "./page.js";
import { generatedBasics, normalizeHeadingsHtml, normalizeImagesHtml } from "./template-fixes.js";
import { normalizeAnswers } from "./answers.js";
import { shareMetaTags, shareMetaUrl } from "./meta.js";
import { detectFeatures, verifyFeatures } from "./features.js";
import { accessibilityReport, checkAccessibility } from "./accessibility-check.js";
import { UPLIFT_VERSION } from "./version.js";

export { accessibilityReport, checkAccessibility };

const MAX_TEXT_CHARS = 12_000;
const MAX_PARAGRAPHS = 18;
const MAX_SECTIONS = 8;
const MAX_LINKS = 12;
const MAX_IMAGES = 8;
const MAX_FIELDS = 6;
const BEFORE_PREVIEW_MAX = 300_000;

const STRINGS = {
  en: {
    links: "Links",
    photos: "Photos",
    contact: "Contact",
    send: "Send",
    original: "Original page",
    rebuilt: "Rebuilt with Uplift",
    image: "Image",
    photo: "Photo",
    field: "Field",
    yourPage: "Your page",
    website: "website",
    tail: "Clear text, larger buttons and a page that fits a phone.",
    cta: "Get in touch",
    skip: "Skip to content",
    about: "About this page",
    more: "More about this page",
    footerNote: "All words, links and pictures come from the original page. Nothing was added or invented.",
  },
  de: {
    links: "Links",
    photos: "Bilder",
    contact: "Kontakt",
    send: "Senden",
    original: "Originalseite",
    rebuilt: "Mit Uplift neu gebaut",
    image: "Bild",
    photo: "Foto",
    field: "Feld",
    yourPage: "Ihre Seite",
    website: "Webseite",
    tail: "Klarer Text, größere Schaltflächen und eine Seite, die aufs Telefon passt.",
    cta: "Kontakt aufnehmen",
    skip: "Zum Inhalt springen",
    about: "Über diese Seite",
    more: "Mehr zur Seite",
    footerNote: "Alle Texte, Links und Bilder stammen von der ursprünglichen Seite. Nichts wurde hinzugefügt oder erfunden.",
  },
};

function strings(lang) {
  return STRINGS[String(lang || "en").slice(0, 2).toLowerCase()] || STRINGS.en;
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanText(value) {
  return decodeEntities(String(value ?? ""))
    .replace(/[\u00a0\s]+/g, " ")
    .trim();
}

function hostOf(value) {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return String(value || "").replace(/^https?:\/\//i, "").split("/")[0] || "";
  }
}

function readMeta(head, key) {
  const tags = String(head).match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const attrs = parseAttributes(tag);
    const name = (attrs.name || attrs.property || "").toLowerCase();
    if (name === key) return attrs.content || "";
  }
  return "";
}

function absoluteUrl(href, base) {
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

function humanize(value) {
  return cleanText(String(value || "").replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[-_]+/g, " "));
}

function dialHref(value) {
  const text = cleanText(value);
  const digits = text.replace(/\D+/g, "");
  if (digits.length < 7 || digits.length > 18) return "";
  if (text.startsWith("+")) return `tel:+${digits}`;
  if (digits.startsWith("00")) return `tel:+${digits.slice(2)}`;
  return `tel:${digits}`;
}

function findPhone(source, cleaned) {
  const seen = new Set();
  const list = [];
  const add = (text, href = "") => {
    const display = cleanText(text);
    const digits = display.replace(/\D+/g, "");
    if (digits.length < 7 || digits.length > 18) return;
    if (seen.has(digits)) return;
    seen.add(digits);
    const dial = href && /^tel:/i.test(href) ? href : dialHref(display);
    if (!dial) return;
    list.push({ text: display, href: dial });
  };
  for (const match of String(source).matchAll(/<a\b[^>]*\bhref\s*=\s*(["'])(tel:[^"']+)\1[^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = decodeEntities(match[2]).replace(/\s+/g, "");
    const label = cleanText(stripTags(match[3]));
    let number = /\d/.test(label) ? label : cleanText(href.slice(4));
    try {
      number = cleanText(decodeURIComponent(number));
    } catch {
      /* keep the raw text */
    }
    add(number, href);
  }
  const text = findPhoneNumber(decodeEntities(stripTags(cleaned)));
  if (text) add(text);
  return list;
}

function findReviewProof(source, cleaned, blocks, paragraphs, rawLines) {
  const ratingRe = /(?:\b\d(?:[.,]\d)?\s*(?:\/\s*5|von\s*5|out of\s*5|stars?|sterne?)\b|(?:bewertung|rating|sterne|stars)\D{0,12}\d[.,]\d|\b\d(?:[.,]\d)?\s*[★⭐]|[★⭐]{3,})/i;
  const reviewRe = /\b(?:bewertung|bewertungen|rezension|review|reviews|testimonial|kundenstimme|rating|sterne|stars|trustpilot)\b/i;
  const attributionRe = /(?:[-–—]\s*[\p{L}][\p{L}.'’\- ]{1,40}|\b(?:von|by)\s+[\p{L}][\p{L}.'’\- ]{1,40})\s*$/u;
  const quoteRe = /[„“”"«»]/;
  const candidates = [];
  const seen = new Set();
  const add = (text, name = "", short = false) => {
    const clean = cleanText(text).replace(/^[•·*\-–—]\s*/, "").trim();
    const cleanName = cleanText(name).replace(/^[–—]\s*/, "").trim();
    const min = short && /\d/.test(clean) ? 3 : 6;
    if (clean.length < min || clean.length > 240 || !(/\p{L}/u.test(clean) || /\d/.test(clean))) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({ text: clean, name: cleanName });
  };
  const src = String(source || "");
  for (const match of src.matchAll(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>(?:\s*<cite\b[^>]*>([\s\S]*?)<\/cite>)?/gi)) {
    const text = cleanText(stripTags(match[1]));
    const name = cleanText(stripTags(match[2] || ""));
    const open = match[0].slice(0, match[0].indexOf(">") + 1);
    const marked = /class\s*=\s*["'][^"']*(?:review|testimonial|rating|stars?|sterne|bewertung|kundenstimme)[^"']*["']/i.test(open);
    if (text && (name || marked || ratingRe.test(text) || reviewRe.test(text) || quoteRe.test(text) || attributionRe.test(text))) add(text, name);
  }
  for (const match of src.matchAll(/<([a-z0-9]+)\b([^>]*\b(?:class|id)\s*=\s*["'][^"']*(?:review|testimonial|rating|stars?|sterne|bewertung|kundenstimme|feedback)[^"']*["'][^>]*)>([\s\S]*?)<\/\1>/gi)) {
    const inner = match[3];
    const cite = inner.match(/<cite\b[^>]*>([\s\S]*?)<\/cite>/i);
    const name = cite ? cleanText(stripTags(cite[1])) : "";
    const text = cleanText(stripTags(inner.replace(/<cite\b[^>]*>[\s\S]*?<\/cite>/gi, " ")));
    if (!text || text.length > 220) continue;
    const headingOnly = /^(?:bewertungen?|reviews?|kundenstimmen|testimonials?|rating|sterne|stars|feedback)$/i.test(text);
    if (headingOnly) continue;
    const ratingMarked = /\b(?:class|id)\s*=\s*["'][^"']*(?:rating|stars?|sterne|bewertung)[^"']*["']/i.test(match[2]);
    const looks = ratingRe.test(text) || quoteRe.test(text) || name || (reviewRe.test(text) && /[.!?]/.test(text) && text.length >= 15) || text.length >= 6;
    if (looks) add(text, name, ratingRe.test(text) || (ratingMarked && /^\s*\d(?:[.,]\d)?(?:\s*\/\s*5)?\s*$/.test(text)));
  }
  const lines = [
    ...(blocks || []).map((block) => block.text),
    ...(paragraphs || []),
    ...(rawLines || []),
    ...String(cleaned || "")
      .replace(/<\/(?:p|div|section|article|li|blockquote|figcaption|h[1-6])>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .split("\n")
      .map((line) => cleanText(stripTags(line))),
  ];
  for (const line of lines) {
    if (!line || line.length < 6 || line.length > 240) continue;
    const isRating = ratingRe.test(line);
    const isReview = reviewRe.test(line) && (/[.!?]/.test(line) || quoteRe.test(line) || attributionRe.test(line)) && line.length >= 15;
    const isQuote = quoteRe.test(line) && (attributionRe.test(line) || /[.!?]/.test(line));
    const namedQuote = /[.!?]/.test(line) && attributionRe.test(line) && line.length <= 180;
    if (isRating || isReview || isQuote || namedQuote) add(line);
  }
  candidates.sort((a, b) => (Number(Boolean(b.name)) - Number(Boolean(a.name))) || (Number(quoteRe.test(b.text)) - Number(quoteRe.test(a.text))));
  return candidates[0] || null;
}

function srcsetCandidates(value, base) {
  const out = [];
  for (const part of String(value || "").split(",")) {
    const bits = part.trim().split(/\s+/).filter(Boolean);
    if (!bits.length) continue;
    const src = absoluteUrl(bits[0], base);
    if (!src) continue;
    const descriptor = /^\d+(?:\.\d+)?[wx]$/i.test(bits[1] || "") ? bits[1] : "";
    out.push({ src, descriptor });
  }
  return out;
}

function imageDimensions(attrs, srcset) {
  let width = Math.round(Number(String(attrs.width || "").replace(/[^\d.]/g, "")) || 0);
  let height = Math.round(Number(String(attrs.height || "").replace(/[^\d.]/g, "")) || 0);
  for (const part of srcset) {
    const match = String(part.descriptor || "").match(/^(\d+)w$/i);
    if (match) width = Math.max(width, Number(match[1]));
  }
  return { width, height };
}

/**
 * Read the useful content out of one page.
 * @returns {{lang: string, title: string, description: string, siteName: string, host: string,
 *   h1: string, intro: string, paragraphs: string[], sections: {heading: string, paragraphs: string[]}[],
 *   links: {href: string, text: string}[], images: {src: string, alt: string, name: string}[],
 *   fields: {label: string, type: string, name: string, placeholder: string, required: boolean, options: {value: string, text: string}[]}[],
 *   form: {action: string, method: string}, scriptTags: number}}
 */
export function extractPage(html, url = "", finalUrl = "") {
  const source = String(html ?? "");
  const base = finalUrl || url || "";
  const head = source.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] || source;
  const htmlTag = source.match(/<html\b[^>]*>/i);
  const langRaw = htmlTag ? parseAttributes(htmlTag[0]).lang || "" : "";
  const lang = /^[a-z]{2}(-[a-z]{2,8})?$/i.test(langRaw.trim())
    ? langRaw.trim().toLowerCase()
    : /^[a-z]{2}\b/i.test(langRaw.trim())
      ? langRaw.trim().slice(0, 2).toLowerCase()
      : "en";

  const title = cleanText((source.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
  const description = cleanText(readMeta(head, "description") || readMeta(head, "og:description"));
  const siteName = cleanText(readMeta(head, "og:site_name"));
  const host = hostOf(base);
  const scriptTags = (source.match(/<script\b/gi) || []).length;

  const body = (source.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [])[1] || source;
  const cleaned = body
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<div[^>]*class="[^"]*\bdemo-bar\b[^"]*"[^>]*>[\s\S]*?<\/div>/gi, " ")
    .replace(/<(script|style|noscript|template|svg|iframe|object|embed|canvas)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(script|style|link|meta|base|source|track)\b[^>]*>/gi, " ");

  // Links first: their labels help us drop navigation from the body copy.
  const links = [];
  const seenHref = new Set();
  for (const match of cleaned.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
    const open = match[0].match(/^<a\b[^>]*>/i);
    const attrs = open ? parseAttributes(open[0]) : {};
    const href = absoluteUrl(attrs.href, base);
    const label = cleanText(stripTags(match[1]));
    if (!href || !label || label.length > 80) continue;
    if (seenHref.has(href)) continue;
    seenHref.add(href);
    links.push({ href, text: label });
    if (links.length >= MAX_LINKS) break;
  }

  const images = [];
  const seenSrc = new Set();
  for (const match of cleaned.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (String(attrs.width) === "1" || String(attrs.height) === "1") continue;
    if (!attrs.src || attrs.src.toLowerCase().startsWith("data:")) continue;
    const src = absoluteUrl(attrs.src, base);
    if (!src || seenSrc.has(src)) continue;
    seenSrc.add(src);
    const name = humanize(src.split("/").pop() || "");
    const altMatch = /\salt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(match[0]);
    const provided = Boolean(altMatch);
    const altValue = provided ? decodeEntities(altMatch[1] ?? altMatch[2] ?? altMatch[3] ?? "") : "";
    const srcset = srcsetCandidates(attrs.srcset, base);
    const dims = imageDimensions(attrs, srcset);
    images.push({
      src,
      alt: altValue,
      name,
      hasAlt: provided,
      srcset,
      sizes: cleanText(attrs.sizes) || "",
      width: dims.width,
      height: dims.height,
      className: cleanText(attrs.class) || "",
      id: cleanText(attrs.id) || "",
    });
    if (images.length >= MAX_IMAGES) break;
  }

  const ogImageRaw = readMeta(head, "og:image");
  const ogSrc = ogImageRaw ? absoluteUrl(ogImageRaw, base) : "";
  const ogWidth = Math.round(Number(readMeta(head, "og:image:width")) || 0);
  const ogHeight = Math.round(Number(readMeta(head, "og:image:height")) || 0);
  const ogImage = ogSrc ? {
    src: ogSrc,
    alt: cleanText(readMeta(head, "og:image:alt")),
    name: humanize(ogSrc.split("/").pop() || ""),
    hasAlt: Boolean(readMeta(head, "og:image:alt")),
    srcset: [],
    sizes: "",
    width: ogWidth,
    height: ogHeight,
    className: "",
    id: "",
    og: true,
  } : null;

  const labelsById = new Map();
  const wrappingLabels = [];
  for (const match of cleaned.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)) {
    const open = match[0].match(/^<label\b[^>]*>/i);
    const attrs = open ? parseAttributes(open[0]) : {};
    const text = cleanText(stripTags(match[1]));
    if (attrs.for && text) labelsById.set(attrs.for, text);
    if (text && /<(?:input|select|textarea)\b/i.test(match[1])) {
      wrappingLabels.push({ start: match.index || 0, end: (match.index || 0) + match[0].length, text });
    }
  }

  const fields = [];
  const fieldTags = [
    ...cleaned.matchAll(/<input\b[^>]*>/gi),
    ...cleaned.matchAll(/<textarea\b[^>]*>([\s\S]*?)<\/textarea>/gi),
    ...cleaned.matchAll(/<select\b[^>]*>([\s\S]*?)<\/select>/gi),
  ].sort((a, b) => (a.index || 0) - (b.index || 0));
  for (const match of fieldTags) {
    const attrs = parseAttributes(match[0]);
    const tag = (match[0].match(/^<\s*([a-z]+)/i) || [])[1]?.toLowerCase() || "input";
    const type = tag === "input" ? (attrs.type || "text").toLowerCase() : tag;
    if (["hidden", "submit", "button", "reset", "image", "file"].includes(type)) continue;
    const at = match.index || 0;
    const wrapped = wrappingLabels.find((label) => at > label.start && at < label.end);
    // Only the field's own words count as a label. Never invent one.
    const label =
      labelsById.get(attrs.id) ||
      wrapped?.text ||
      cleanText(attrs["aria-label"]) ||
      cleanText(attrs.title) ||
      cleanText(attrs.placeholder) ||
      cleanText(attrs["aria-placeholder"]) ||
      "";
    const options = [];
    if (tag === "select") {
      for (const option of match[1].matchAll(/<option\b[^>]*>([\s\S]*?)<\/option>/gi)) {
        const optionAttrs = parseAttributes(option[0].match(/^<option\b[^>]*>/i)?.[0] || "");
        options.push({ value: cleanText(optionAttrs.value || cleanText(stripTags(option[1]))), text: cleanText(stripTags(option[1])) });
      }
    }
    fields.push({
      label,
      needsLabel: !label,
      hint: cleanText(attrs.name) || cleanText(attrs.id) || type,
      type: tag === "select" ? "select" : tag === "textarea" ? "textarea" : type,
      name: cleanText(attrs.name) || "",
      placeholder: cleanText(attrs.placeholder) || "",
      required: "required" in attrs,
      options: options.slice(0, 12),
    });
    if (fields.length >= MAX_FIELDS) break;
  }

  const formTag = cleaned.match(/<form\b[^>]*>/i);
  const formAttrs = formTag ? parseAttributes(formTag[0]) : {};
  const form = {
    action: absoluteUrl(formAttrs.action, base),
    method: (formAttrs.method || "get").toLowerCase() === "post" ? "post" : "get",
  };

  // Body blocks, in order.
  const linkLabels = new Set(links.map((link) => link.text.toLowerCase()));
  const blocks = [];
  const seenText = new Set();
  for (const match of cleaned.matchAll(/<(h[1-6]|p|li|blockquote|figcaption|dt|dd)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const level = /^h\d$/i.test(match[1]) ? Number(match[1][1]) : 0;
    const text = cleanText(stripTags(match[2]));
    if (text.length < 3) continue;
    const key = text.toLowerCase();
    if (seenText.has(key) || linkLabels.has(key)) continue;
    const last = blocks[blocks.length - 1];
    if (last && last.text.toLowerCase().includes(key) && text.length < last.text.length) continue;
    seenText.add(key);
    blocks.push({ level, text });
  }

  // Pages made of divs: recover sentences from the leftover text.
  if (blocks.filter((block) => block.level === 0).length < 2) {
    const flat = cleanText(
      cleaned
        .replace(/<\/(p|div|section|article|li|h[1-6]|blockquote|td|tr|dd|dt)>/gi, "\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, " "),
    );
    const junk = (sentence) => /©|all rights reserved|\bcookie/i.test(sentence) || sentence.length > 320;
    const sentences = flat
      .split(/(?<=[.!?])\s+/)
      .filter((sentence) => sentence.length > 40 && !junk(sentence));
    for (const chunk of sentences.slice(0, 8)) {
      const key = chunk.toLowerCase();
      if (!seenText.has(key) && ![...seenText].some((seen) => seen.includes(key))) {
        seenText.add(key);
        blocks.push({ level: 0, text: chunk });
      }
    }
  }

  const firstHeading = blocks.find((block) => block.level > 0);
  const h1 = cleanText(firstHeading?.text || title || siteName || host || "");
  const paragraphs = [];
  const sections = [];
  let current = null;
  let headingUsed = false;
  let budget = MAX_TEXT_CHARS;

  for (const block of blocks) {
    if (block.level > 0) {
      if (!headingUsed) {
        headingUsed = true;
        continue;
      }
      if (sections.length >= MAX_SECTIONS) break;
      current = { heading: block.text, paragraphs: [] };
      sections.push(current);
      continue;
    }
    if (block.text.length > 900) block.text = `${block.text.slice(0, 897).trim()}…`;
    if (budget - block.text.length < 0) break;
    budget -= block.text.length;
    if (current) {
      if (current.paragraphs.length < 6) current.paragraphs.push(block.text);
    } else if (paragraphs.length < MAX_PARAGRAPHS) {
      paragraphs.push(block.text);
    }
  }

  // Hours and addresses often sit in spans and divs, not in paragraphs. Read the raw lines too.
  const rawLines = cleaned
    .replace(/<[^>]+>/g, "\n")
    .split("\n")
    .map((line) => cleanText(line))
    .filter((line) => line && line.length < 90);
  const dayWord = /\b(?:mon|tue|wed|thu|fri|sat|sun|mo|di|mi|do|fr|sa|so|daily|every day|open|geöffnet)\b/i;
  const timeRange = /\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?\s*(?:-|–|to|bis)\s*\d{1,2}/i;
  const hoursLines = [];
  for (let index = 0; index < rawLines.length && hoursLines.length < 8; index += 1) {
    const line = rawLines[index];
    if (dayWord.test(line) && timeRange.test(line)) hoursLines.push(line);
    else if (dayWord.test(line) && rawLines[index + 1] && timeRange.test(rawLines[index + 1]) && rawLines[index + 1].length < 40) {
      hoursLines.push(`${line} ${rawLines[index + 1]}`);
      index += 1;
    }
  }
  const addressLines = rawLines
    .filter((line) => /\b[A-Z]{1,2}\d{1,2}[A-Z]?\s?\d[A-Z]{2}\b/.test(line) || /\b\d{1,5}\s+[A-Z][\p{L}.'’\- ]{2,30}\b(?:street|st|road|rd|avenue|ave|lane|drive|way|place|boulevard|blvd)\b/iu.test(line))
    .slice(0, 6);
  const phones = findPhone(source, cleaned);
  const proof = findReviewProof(source, cleaned, blocks, paragraphs, rawLines);

  const media = [];
  for (const match of source.matchAll(/<(audio|video)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const open = match[0].match(/^<[^>]+>/)?.[0] || "";
    const attrs = parseAttributes(open);
    const innerSrc = match[2].match(/<source\b[^>]*src\s*=\s*["']([^"']+)["']/i)?.[1] || "";
    const src = absoluteUrl(attrs.src || innerSrc, base);
    if (src) media.push({ kind: match[1].toLowerCase(), src, poster: absoluteUrl(attrs.poster, base) });
  }
  const embeds = [];
  for (const match of source.matchAll(/<iframe\b[^>]*src\s*=\s*["']([^"']+)["']/gi)) {
    const src = absoluteUrl(match[1], base);
    if (src && /youtube|youtu\.be|vimeo|spotify|soundcloud/i.test(src)) embeds.push({ src });
  }

  return {
    lang,
    title,
    description,
    siteName: siteName || title || host,
    host,
    h1,
    paragraphs,
    sections: sections.filter((section) => section.paragraphs.length > 0 || section.heading),
    links,
    images,
    ogImage,
    fields,
    form,
    scriptTags,
    media,
    embeds,
    hoursLines,
    addressLines,
    phone: phones[0]?.text || "",
    phoneHref: phones[0]?.href || "",
    phones,
    proof,
    savedAnswers: readSavedAnswers(source),
    url: base,
  };
}

function readSavedAnswers(html) {
  const tag = String(html ?? "").match(/<meta\b[^>]*name\s*=\s*["']uplift:answers["'][^>]*>/i)?.[0];
  if (!tag) return null;
  try {
    return JSON.parse(decodeEntities(parseAttributes(tag).content || ""));
  } catch {
    return null;
  }
}

function fitTitle(candidate, page) {
  let title = cleanText(candidate);
  if (!title) title = cleanText(page.h1 || page.siteName || page.host);
  if (!title) title = strings(page.lang).yourPage;
  if (title.length < 15 && page.siteName && !title.toLowerCase().includes(page.siteName.toLowerCase())) {
    title = `${title} — ${page.siteName}`;
  }
  if (title.length < 15 && page.host && !title.toLowerCase().includes(page.host.toLowerCase())) {
    title = `${title} — ${page.host}`;
  }
  if (title.length < 15) title = `${title} — ${strings(page.lang).website}`;
  if (title.length > 60) {
    const cut = title.slice(0, 60);
    const space = cut.lastIndexOf(" ");
    title = (space > 30 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "");
  }
  return title;
}

function fitDescription(candidate, page) {
  const s = strings(page.lang);
  let description = cleanText(candidate);
  if (!description) description = cleanText(page.description || page.paragraphs[0] || page.h1);
  if (description.length < 50) description = cleanText(`${description} ${s.tail}`);
  if (description.length < 50) description = cleanText(`${description} ${page.host}`);
  if (description.length > 160) {
    const cut = description.slice(0, 157);
    const space = cut.lastIndexOf(" ");
    description = `${(space > 90 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "")}…`;
  }
  return description;
}

function altFor(image) {
  // Keep the customer's alt exactly. Empty and missing stay empty; never invent.
  return typeof image?.alt === "string" ? image.alt : "";
}

/* ---------- Brand reading: palette, logo, type ---------- */

function hexOf(value) {
  const raw = String(value || "").trim();
  let m = raw.match(/^#([0-9a-f]{3,8})$/i);
  if (m) {
    let hex = m[1];
    if (hex.length === 3 || hex.length === 4) hex = hex.split("").map((c) => c + c).join("");
    if (hex.length === 6 || hex.length === 8) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
      };
    }
    return null;
  }
  m = raw.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const parts = m[1].split(/[, /]+/).map(Number);
    if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
    }
  }
  return null;
}

function hslToHex(h, s, l) {
  const sat = Math.max(0, Math.min(1, s));
  const light = Math.max(0, Math.min(1, l));
  const k = (n) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to = (x) => Math.round(255 * x).toString(16).padStart(2, "0");
  return `#${to(f(0))}${to(f(8))}${to(f(4))}`;
}

function hueOf(c) {
  const r = c.r / 255, g = c.g / 255, b = c.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

function lumOf(c) {
  const v = [c.r, c.g, c.b].map((x) => {
    const n = x / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}

function contrastOf(a, b) {
  const l1 = Math.max(lumOf(a), lumOf(b));
  const l2 = Math.min(lumOf(a), lumOf(b));
  return (l1 + 0.05) / (l2 + 0.05);
}

function rgbToHsl(c) {
  const r = c.r / 255, g = c.g / 255, b = c.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  return { h: hueOf(c), s, l };
}

function readable(accent, bg, lighten, extra = []) {
  let color = hexOf(accent);
  const backs = [bg, ...extra].filter(Boolean).map((back) => (typeof back === "string" ? hexOf(back) : back)).filter(Boolean);
  for (let step = 0; step < 24 && color && backs.some((back) => contrastOf(color, back) < 4.6); step += 1) {
    const hsl = rgbToHsl(color);
    color = hexOf(hslToHex(hsl.h, hsl.s, lighten ? Math.min(1, hsl.l + 0.045) : Math.max(0, hsl.l - 0.045)));
  }
  return color ? `#${[color.r, color.g, color.b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}` : "#ffffff";
}

function colorCandidates(html) {
  const css = [...String(html).matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join(" ");
  const inline = [...String(html).matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((m) => m[1]).join(" ");
  const raw = `${css} ${inline}`;
  const found = [];
  const theme = hexOf(readMeta(html, "theme-color"));
  if (theme && theme.a > 0.5) found.push({ c: theme, weight: 8 });
  for (const match of raw.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi)) {
    const c = hexOf(match[0]);
    if (!c || c.a <= 0.5) continue;
    // A colour used on a button, a link or a brand variable is the owner's accent.
    const before = raw.slice(Math.max(0, match.index - 70), match.index).toLowerCase();
    const weight = /background|btn|button|accent|primary|brand|link|hover|--[a-z-]*(?:primary|brand|accent)/.test(before) ? 3 : 1;
    found.push({ c, weight });
  }
  return found;
}

function hashHue(text) {
  let h = 0;
  for (const ch of String(text || "site")) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

function buttonInk(accent) {
  const usual = contrastOf(accent, { r: 255, g: 255, b: 255, a: 1 }) >= contrastOf(accent, { r: 10, g: 10, b: 12, a: 1 }) ? "#ffffff" : "#101114";
  const usualColor = hexOf(usual);
  if (!usualColor || contrastOf(accent, usualColor) >= 4.5) return usual;
  return contrastOf(accent, { r: 255, g: 255, b: 255, a: 1 }) >= contrastOf(accent, { r: 0, g: 0, b: 0, a: 1 }) ? "#ffffff" : "#000000";
}

/** A palette from the customer's own colours. Never Uplift gold and ink. */
export function extractBrand(html, page) {
  const candidates = colorCandidates(html);
  const tally = new Map();
  for (const { c, weight } of candidates) {
    const key = `${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)}`;
    const entry = tally.get(key) || { c, weight: 0 };
    entry.weight += weight;
    tally.set(key, entry);
  }
  let best = null;
  let bestScore = -1;
  for (const { c, weight } of tally.values()) {
    const hsl = rgbToHsl(c);
    if (c.r > 248 && c.g > 248 && c.b > 248) continue;
    if (c.r < 8 && c.g < 8 && c.b < 8) continue;
    if (hsl.s < 0.2 || hsl.l < 0.12 || hsl.l > 0.86) continue;
    if (hsl.h > 28 && hsl.h < 58 && hsl.s < 0.45) continue;
    const score = weight * (0.45 + hsl.s) * (1 - Math.abs(hsl.l - 0.5) * 0.5);
    if (score > bestScore) { bestScore = score; best = c; }
  }
  const fallbackHue = hashHue(page.host || page.title || "site");
  const base = best || hexOf(hslToHex(fallbackHue, 0.62, 0.42));
  const accentHsl = rgbToHsl(base);
  const theme = hexOf(readMeta(html, "theme-color"));
  const dark = theme ? lumOf(theme) < 0.3 : accentHsl.l > 0.56;
  const hue = Math.round(accentHsl.h);
  const bg = hexOf(dark ? hslToHex(hue, 0.24, 0.07) : hslToHex(hue, 0.2, 0.97));
  const surface = hexOf(dark ? hslToHex(hue, 0.2, 0.11) : hslToHex(hue, 0.26, 1));
  const ink = hexOf(dark ? hslToHex(hue, 0.1, 0.96) : hslToHex(hue, 0.2, 0.1));
  const muted = hexOf(dark ? hslToHex(hue, 0.12, 0.72) : hslToHex(hue, 0.1, 0.34));
  const accent = hexOf(hslToHex(hue, Math.max(0.5, Math.min(0.88, accentHsl.s)), dark ? Math.max(0.55, accentHsl.l) : Math.max(0.34, Math.min(0.5, accentHsl.l))));
  const accentHex = accent ? `#${[accent.r, accent.g, accent.b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}` : "#3f6bd8";
  const surfaceHex = `#${[surface.r, surface.g, surface.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  const accentText = readable(accentHex, bg, dark, [surface]);
  const mutedText = readable(`#${[muted.r, muted.g, muted.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`, bg, dark, [surfaceHex]);
  const accentInk = buttonInk(accent);
  const line = dark ? "rgba(255,255,255,.14)" : "rgba(16,18,24,.12)";
  const scene = `radial-gradient(60% 48% at 82% 0%, ${accentText}26 0%, transparent 70%)`;

  let logo = null;
  const header = String(html).match(/<header\b[\s\S]*?<\/header>/i)?.[0] || "";
  for (const match of (header || String(html)).matchAll(/<img\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (!attrs.src) continue;
    if (!/logo|brand|mark|wappen/i.test(`${attrs.class || ""} ${attrs.id || ""} ${attrs.alt || ""} ${attrs.src}`)) continue;
    const src = absoluteUrl(attrs.src, page.url);
    if (src) {
      const altMatch = /\salt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(match[0]);
      logo = {
        src,
        alt: altMatch ? decodeEntities(altMatch[1] ?? altMatch[2] ?? altMatch[3] ?? "") : "",
        width: Math.round(Number(attrs.width) || 0),
        height: Math.round(Number(attrs.height) || 0),
      };
      break;
    }
  }

  const serif = /font-family\s*:[^;}]*\b(serif|georgia|times|garamond|playfair|merriweather|lora|baskerville)/i.test(html);
  return {
    dark,
    accent: accentHex,
    accentInk,
    accentText,
    bg: `#${[bg.r, bg.g, bg.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`,
    surface: `#${[surface.r, surface.g, surface.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`,
    ink: `#${[ink.r, ink.g, ink.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`,
    muted: mutedText,
    line,
    scene,
    logo,
    serif,
  };
}

function cssHex(color) {
  return color ? `#${[color.r, color.g, color.b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}` : "#3f6bd8";
}

/** A new palette when the owner asks for one. Still one accent, still readable. */
export function newBrand(page) {
  const hue = hashHue(`${page.host || ""} ${page.title || ""} new palette`);
  const bg = hexOf(hslToHex(hue, 0.26, 0.08));
  const surface = hexOf(hslToHex(hue, 0.22, 0.12));
  const ink = hexOf(hslToHex(hue, 0.08, 0.96));
  const muted = hexOf(hslToHex(hue, 0.1, 0.72));
  const accent = hexOf(hslToHex((hue + 38) % 360, 0.72, 0.58));
  const accentHex = cssHex(accent);
  const bgHex = cssHex(bg);
  const surfaceHex = cssHex(surface);
  const accentText = readable(accentHex, bg, true, [surfaceHex]);
  const accentInk = buttonInk(accent);
  return {
    dark: true,
    accent: accentHex,
    accentInk,
    accentText,
    bg: bgHex,
    surface: surfaceHex,
    ink: cssHex(ink),
    muted: readable(cssHex(muted), bg, true, [surfaceHex]),
    line: "rgba(255,255,255,.16)",
    scene: `radial-gradient(60% 48% at 82% 0%, ${accentText}2e 0%, transparent 70%)`,
    logo: null,
    serif: false,
  };
}

const STYLE_CSS = `
html[data-style=aurora]{--bg:#061a20;--surface:#0c2a31;--ink:#f2fbfa;--muted:#b9d2d0;--accent:#7ff0d0;--accent-ink:#06231d;--accent-text:#8ef4d8;--line:rgba(210,255,246,.2);--scene:radial-gradient(60% 50% at 80% 0%,rgba(127,240,208,.22),transparent 70%),radial-gradient(50% 40% at 10% 90%,rgba(120,160,255,.18),transparent 72%)}
html[data-style=neon]{--bg:#05060a;--surface:#0d1018;--ink:#f5f3ff;--muted:#bcb7d6;--accent:#ff3df2;--accent-ink:#160016;--accent-text:#ff86f7;--line:#2a2440;--scene:linear-gradient(rgba(255,61,242,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(61,235,255,.07) 1px,transparent 1px),radial-gradient(60% 40% at 80% 0%,rgba(255,61,242,.16),transparent 70%);background-size:48px 48px,48px 48px,auto}
html[data-style=space]{--bg:#070b18;--surface:#101528;--ink:#eef1ff;--muted:#b9c0dd;--accent:#9db4ff;--accent-ink:#081026;--accent-text:#b7c8ff;--line:#232c4a;--scene:radial-gradient(50% 45% at 70% 0%,rgba(120,140,255,.2),transparent 72%)}
html[data-style=solar]{--bg:#170b06;--surface:#24130b;--ink:#fff3e6;--muted:#e0b9a4;--accent:#ffb347;--accent-ink:#241000;--accent-text:#ffc46d;--line:rgba(255,200,150,.22);--scene:radial-gradient(60% 50% at 80% -5%,rgba(255,140,60,.26),transparent 68%),radial-gradient(50% 40% at 5% 90%,rgba(255,80,40,.14),transparent 72%)}
html[data-style=chrome]{--bg:#0b0c0e;--surface:#16181c;--ink:#f4f5f7;--muted:#b9bec7;--accent:#d7dbe2;--accent-ink:#101215;--accent-text:#eef1f5;--line:#30353d;--scene:linear-gradient(135deg,rgba(255,255,255,.09),transparent 45%),radial-gradient(50% 40% at 80% 0%,rgba(180,195,215,.16),transparent 72%)}
html[data-style=hologram]{--bg:#f4f0ff;--surface:#ffffff;--ink:#171226;--muted:#56506b;--accent:#7c4dff;--accent-ink:#ffffff;--accent-text:#5b2fd6;--line:#ddd6f0;--scene:linear-gradient(120deg,rgba(124,77,255,.14),rgba(0,220,255,.12) 45%,rgba(255,120,220,.14) 80%,transparent)}
`;

const PAGE_CSS = `
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;overflow-x:clip;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--sans);font-size:clamp(1rem,.96rem + .15vw,1.0625rem);line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:clip}
body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:var(--scene)}
img,video,svg,iframe,canvas{max-width:100%;height:auto;display:block}
pre,code{max-width:100%;overflow-x:auto;white-space:pre-wrap}
table{display:block;max-width:100%;overflow-x:auto;border-collapse:collapse}
.wrap,.hero-grid>*,.block,.block-body,.gallery>*,.foot-grid>*,.field,form,.links a,.hero-card{min-width:0}
a{color:var(--accent-text);text-underline-offset:3px}
h1,h2,h3,h4,h5,h6,p,ul,figure{margin:0}
h4{font-family:var(--display);font-weight:var(--display-weight);font-size:clamp(1.15rem,2.1vw,1.45rem);line-height:1.2;letter-spacing:-.01em}
h5,h6{font-size:1rem;line-height:1.35;font-weight:700}
h1,h2,h3,h4,h5,h6,p,li,a,blockquote,figcaption,label,summary,dd,dt,td,th{overflow-wrap:anywhere}
.wrap{width:100%;max-width:1180px;margin-inline:auto;padding-inline:clamp(18px,4vw,40px)}
.skip{position:absolute;left:-9999px;top:8px;z-index:9;background:var(--accent);color:var(--accent-ink);padding:10px 14px;border-radius:8px}
.skip:focus{left:12px}
.site-head{border-bottom:1px solid var(--line)}
.head-row{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:74px;flex-wrap:wrap;padding-block:8px}
.brand{display:inline-flex;align-items:center;gap:10px;min-height:44px;text-decoration:none;color:var(--ink);font-weight:700;letter-spacing:-.015em;font-size:1.15rem}
.brand img{height:38px;width:auto;max-width:170px;object-fit:contain}
.brand-mark{width:11px;height:11px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 5px color-mix(in srgb,var(--accent) 18%,transparent);flex:none}
.head-nav{display:flex;flex-wrap:wrap;gap:0 2px}
.head-nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 11px;color:var(--muted);text-decoration:none;font-size:.875rem}
.head-nav a:hover{color:var(--ink)}
.hero{padding:clamp(36px,8vw,92px) 0 clamp(30px,5vw,56px)}
.hero-grid{display:grid;gap:clamp(26px,4vw,48px);align-items:center}
.eyebrow{margin:0 0 14px;font-size:.72rem;letter-spacing:.16em;text-transform:uppercase;color:var(--accent-text);font-weight:700}
h1{font-family:var(--display);font-weight:var(--display-weight);font-size:clamp(2.5rem,8.2vw,5.1rem);line-height:.98;letter-spacing:-.035em;margin:0 0 18px;text-wrap:balance;overflow-wrap:break-word}
.hero-lede{font-size:clamp(1.05rem,2.2vw,1.28rem);color:var(--muted);max-width:40ch;margin:0 0 26px}
.hero-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:14px 24px;border-radius:var(--r-pill);background:var(--accent);color:var(--accent-ink);font-weight:650;text-decoration:none;border:1px solid transparent;font-size:1rem}
.btn--ghost{background:transparent;color:var(--ink);border-color:var(--line)}
.hero-media img{width:100%;max-height:500px;object-fit:cover;border-radius:var(--r-lg);border:1px solid var(--line);box-shadow:0 30px 70px -40px rgba(0,0,0,.65)}
.hero-card{display:grid;gap:12px;padding:clamp(20px,3vw,30px);background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:0 30px 70px -50px rgba(0,0,0,.6)}
.hero-card__name{font-family:var(--display);font-weight:var(--display-weight);font-size:clamp(1.3rem,2.4vw,1.9rem);line-height:1.1;letter-spacing:-.02em}
.hero-card p{color:var(--muted);font-size:.9rem;margin:0}
.hero-card__links{display:grid;gap:2px;margin-top:4px}
.hero-card__links a{display:flex;align-items:center;justify-content:space-between;min-height:44px;border-top:1px solid var(--line);color:var(--ink);text-decoration:none;font-size:.92rem}
.hero-card__links a span:last-child{color:var(--accent-text)}
.blocks{padding-bottom:clamp(34px,6vw,70px);display:grid;gap:clamp(26px,4vw,44px)}
.block{padding-top:clamp(24px,4vw,40px);border-top:1px solid var(--line);display:grid;gap:16px}
.block-head .num{display:block;font-size:.7rem;letter-spacing:.16em;color:var(--accent-text);font-weight:700;margin-bottom:10px}
h2{font-family:var(--display);font-weight:var(--display-weight);font-size:clamp(1.65rem,3.6vw,2.7rem);line-height:1.04;letter-spacing:-.025em;text-wrap:balance}
.block-body p{margin:0 0 15px;color:var(--muted)}
.block-body p:last-child{margin-bottom:0}
.block-body>img{margin-top:16px;border-radius:var(--r-md);border:1px solid var(--line)}
.gallery{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(140px,1fr))}
.gallery figure{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-md);overflow:hidden}
.gallery img{width:100%;aspect-ratio:4/3;object-fit:cover}
.gallery figcaption{padding:10px 12px;font-size:.78rem;color:var(--muted)}
.links{display:grid;gap:8px}
.links a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;padding:12px 16px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--surface);color:var(--ink);text-decoration:none;font-weight:550}
.links a span:last-child{color:var(--accent-text)}
form{display:grid;gap:14px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);padding:clamp(18px,3vw,28px)}
.field{display:grid;gap:6px}
label{font-size:.85rem;color:var(--muted)}
input,select,textarea{width:100%;min-height:48px;padding:12px 14px;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:10px;font:inherit;font-size:16px}
textarea{min-height:110px;resize:vertical}
input::placeholder,textarea::placeholder{color:var(--muted);opacity:1}
button{min-height:50px;padding:13px 22px;border:0;border-radius:var(--r-pill);background:var(--accent);color:var(--accent-ink);font:inherit;font-weight:650;cursor:pointer}
.site-foot{border-top:1px solid var(--line);padding:32px 0 40px;background:var(--surface)}
.foot-grid{display:grid;gap:24px}
.foot-brand{font-weight:700;font-size:1.05rem;margin-bottom:8px}
.site-foot p{margin:0 0 8px;color:var(--muted);font-size:.9rem}
.foot-links{display:grid;gap:2px}
.foot-links a,.foot-contact a{display:inline-flex;align-items:center;min-height:44px;color:var(--ink);text-decoration:none;font-size:.9rem}
.small{font-size:.75rem;color:var(--muted);margin-top:14px}
:focus-visible,a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible{outline:3px solid var(--accent-text);outline-offset:3px;border-radius:4px}
input:focus:not(:focus-visible),select:focus:not(:focus-visible),textarea:focus:not(:focus-visible){outline:none}
@media (min-width:720px){.foot-grid{grid-template-columns:1.25fr 1fr 1fr}}
@media (min-width:900px){body{font-size:1.0625rem}.hero-grid{grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr)}.block{grid-template-columns:minmax(0,.82fr) minmax(0,1.18fr);gap:clamp(28px,5vw,60px);align-items:start}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;

export function buildRulesPlan(page) {
  const paragraphs = page.paragraphs.slice();
  const intro = paragraphs.shift() || page.description || "";
  return {
    h1: page.h1 || page.title || page.siteName || page.host || strings(page.lang).yourPage,
    intro,
    paragraphs,
    sections: page.sections.map((section) => ({ heading: section.heading, paragraphs: section.paragraphs.slice() })),
    cta: "",
  };
}

export function isValidPlan(plan) {
  if (!plan || typeof plan !== "object") return false;
  const h1 = cleanText(plan.h1);
  if (h1.length < 3 || h1.length > 140) return false;
  const intro = typeof plan.intro === "string" ? cleanText(plan.intro) : "";
  const sections = Array.isArray(plan.sections) ? plan.sections : [];
  if (!intro && sections.length === 0) return false;
  for (const section of sections) {
    if (!section || typeof section.heading !== "string") return false;
    if (section.heading.length > 120) return false;
    if (!Array.isArray(section.paragraphs)) return false;
    if (section.paragraphs.length > 6) return false;
    for (const paragraph of section.paragraphs) {
      if (typeof paragraph !== "string" || paragraph.length > 1200) return false;
    }
  }
  return sections.length <= 8;
}

function planFromModel(modelPlan, page) {
  const rules = buildRulesPlan(page);
  if (!isValidPlan(modelPlan)) return rules;
  const sections = (modelPlan.sections || [])
    .map((section) => ({
      heading: cleanText(section.heading),
      paragraphs: (section.paragraphs || []).map(cleanText).filter((text) => text.length > 1),
    }))
    .filter((section) => section.heading && (section.paragraphs.length > 0 || section.heading));
  const intro = cleanText(modelPlan.intro);
  if (!intro && sections.length === 0) return rules;
  return {
    h1: cleanText(modelPlan.h1),
    intro: intro || rules.intro,
    paragraphs: [],
    sections: sections.slice(0, MAX_SECTIONS),
    cta: cleanText(modelPlan.cta || ""),
  };
}

function shortBrandName(page) {
  const raw = cleanText(page.siteName || page.title || page.host || "Website");
  const first = raw.split(/\s+[—–|·]\s+|\s+-\s+/)[0].trim();
  if (first.length >= 3 && first.length <= 48) return first;
  return raw.length > 48 ? `${raw.slice(0, 47).trim()}…` : raw;
}

function buildSections(plan, page, stringsTable) {
  const list = (plan.sections || []).map((section) => ({ heading: section.heading, paragraphs: section.paragraphs.slice(), kind: "text" }));
  if (list.length && plan.paragraphs && plan.paragraphs.length) list[0].paragraphs = [...plan.paragraphs, ...list[0].paragraphs];
  const extra = list.slice(3);
  if (extra.length) list[2].paragraphs.push(...extra.flatMap((section) => section.paragraphs));
  if (!list.length && plan.paragraphs?.length) list.push({ heading: stringsTable.about, paragraphs: plan.paragraphs.slice(), kind: "text" });
  const sections = list.slice(0, 3);
  const images = page.images || [];
  if (images.length > 1) sections.push({ heading: stringsTable.photos, paragraphs: [], kind: "gallery", images: images.slice(1) });
  if (page.fields?.length) sections.push({ heading: stringsTable.contact, paragraphs: [], kind: "form" });
  else if ((page.links || []).some((link) => /^(mailto:|tel:)/i.test(link.href))) sections.push({ heading: stringsTable.contact, paragraphs: [], kind: "contact" });
  if (page.links?.length) sections.push({ heading: stringsTable.links, paragraphs: [], kind: "links" });
  if (sections.length < 3) {
    const hasAbout = sections.some((section) => section.heading.toLowerCase() === stringsTable.about.toLowerCase());
    sections.push({ heading: hasAbout ? stringsTable.more : stringsTable.about, paragraphs: [plan.intro || page.description || stringsTable.tail], kind: "text" });
  }
  return sections.slice(0, 5);
}

function heroAction(page, stringsTable) {
  if (page.fields?.length) return { href: "#contact", text: stringsTable.cta };
  const links = page.links || [];
  const preferred = links.find((link) => /kontakt|contact|termin|buchen|book|anfrage|request|preis|price|leistung|service|shop/i.test(link.text));
  if (preferred) return { href: preferred.href, text: preferred.text };
  const direct = links.find((link) => /^(tel|mailto):/i.test(link.href));
  if (direct) return { href: direct.href, text: direct.text };
  if (links[0]) return { href: links[0].href, text: links[0].text };
  return { href: "#contact", text: stringsTable.cta };
}

/** Render the new page: colours, type, logo and words come from the customer. */
export function renderUpgrade(plan, page, options = {}) {
  const s = strings(page.lang);
  const brand = options.brand || extractBrand(options.html || "", page);
  const headline = cleanText(plan.h1) || s.yourPage;
  const title = fitTitle(page.title || headline, page);
  const description = fitDescription(page.description || plan.intro, page);
  const canonicalUrl = shareMetaUrl(options.canonicalUrl || options.canonical || options.siteUrl || options.publicUrl || "");
  const images = (page.images || []).map((image) => ({ ...image, alt: altFor(image) }));
  const links = page.links.slice();
  const fields = page.fields.slice();
  const brandName = shortBrandName(page);
  const logo = brand.logo;
  const heroImage = images[0] || null;
  const action = heroAction(page, s);
  const sections = buildSections(plan, page, s);
  const display = brand.serif
    ? `ui-serif, "Iowan Old Style", "Palatino Linotype", Georgia, serif`
    : `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const root = `:root{--bg:${brand.bg};--surface:${brand.surface};--ink:${brand.ink};--muted:${brand.muted};--accent:${brand.accent};--accent-ink:${brand.accentInk};--accent-text:${brand.accentText};--line:${brand.line};--scene:${brand.scene};--display:${display};--display-weight:${brand.serif ? 500 : 750};--sans:system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;--r-sm:10px;--r-md:16px;--r-lg:24px;--r-pill:999px}`;

  const head = [`<header class="site-head"><div class="wrap head-row">`];
  head.push(`<a class="brand" href="${escapeHtml(page.url || "#main")}">${logo ? `<img src="${escapeHtml(logo.src)}" alt="${escapeHtml(logo.alt)}">` : `<span class="brand-mark" aria-hidden="true"></span>`}<span>${escapeHtml(brandName)}</span></a>`);
  if (links.length) {
    head.push(`<nav class="head-nav" aria-label="${escapeHtml(s.links)}">`);
    head.push(links.slice(0, 4).map((link) => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a>`).join(""));
    head.push(`</nav>`);
  }
  head.push(`</div></header>`);

  const hero = [`<section class="hero"><div class="wrap hero-grid"><div>`];
  hero.push(`<p class="eyebrow">${escapeHtml(page.host || brandName)}</p>`);
  hero.push(`<h1>${escapeHtml(headline)}</h1>`);
  if (plan.intro) hero.push(`<p class="hero-lede">${escapeHtml(plan.intro)}</p>`);
  hero.push(`<div class="hero-actions"><a class="btn" href="${escapeHtml(action.href)}">${escapeHtml(action.text)}</a></div>`);
  hero.push(`</div>`);
  if (heroImage) {
    hero.push(`<div class="hero-media"><img src="${escapeHtml(heroImage.src)}" alt="${escapeHtml(heroImage.alt)}" decoding="async"></div>`);
  } else if (links.length) {
    hero.push(`<aside class="hero-card"><p class="hero-card__name">${escapeHtml(brandName)}</p><p>${escapeHtml(page.host || "")}</p><div class="hero-card__links">`);
    hero.push(links.slice(0, 3).map((link) => `<a href="${escapeHtml(link.href)}"><span>${escapeHtml(link.text)}</span><span aria-hidden="true">→</span></a>`).join(""));
    hero.push(`</div></aside>`);
  }
  hero.push(`</div></section>`);

  const blocks = [];
  sections.forEach((section, index) => {
    blocks.push(`<section class="block${section.kind === "form" ? ' id="contact"' : ""}">`);
    blocks.push(`<div class="block-head"><span class="num" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span><h2>${escapeHtml(section.heading)}</h2></div>`);
    blocks.push(`<div class="block-body">`);
    if (section.paragraphs?.length) blocks.push(section.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join(""));
    if (section.kind === "gallery") {
      blocks.push(`<div class="gallery">`);
      for (const image of section.images || []) {
        blocks.push(`<figure><img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt)}" loading="lazy" decoding="async">${image.alt ? `<figcaption>${escapeHtml(image.alt)}</figcaption>` : ""}</figure>`);
      }
      blocks.push(`</div>`);
    }
    if (section.kind === "links") {
      blocks.push(`<nav class="links" aria-label="${escapeHtml(s.links)}">`);
      blocks.push(links.map((link) => `<a href="${escapeHtml(link.href)}"><span>${escapeHtml(link.text)}</span><span aria-hidden="true">→</span></a>`).join(""));
      blocks.push(`</nav>`);
    }
    if (section.kind === "form") {
      blocks.push(`<form${page.form.action ? ` action="${escapeHtml(page.form.action)}" method="${escapeHtml(page.form.method)}"` : ""}>`);
      fields.forEach((field, fieldIndex) => {
        const id = `f${fieldIndex + 1}`;
        const required = field.required ? " required" : "";
        const clearLabel = cleanText(field.label);
        blocks.push(`<div class="field">${clearLabel ? `<label for="${id}">${escapeHtml(clearLabel)}</label>` : ""}`);
        if (field.type === "select") {
          blocks.push(`<select id="${id}"${field.name ? ` name="${escapeHtml(field.name)}"` : ""}${required}>`);
          if (!field.options.length && clearLabel) blocks.push(`<option value="">${escapeHtml(clearLabel)}</option>`);
          for (const option of field.options) blocks.push(`<option value="${escapeHtml(option.value)}">${escapeHtml(option.text || option.value)}</option>`);
          blocks.push(`</select>`);
        } else if (field.type === "textarea") {
          blocks.push(`<textarea id="${id}"${field.name ? ` name="${escapeHtml(field.name)}"` : ""}${field.placeholder ? ` placeholder="${escapeHtml(field.placeholder)}"` : ""}${required}></textarea>`);
        } else {
          const type = ["email", "tel", "number", "date", "search", "url", "password", "text"].includes(field.type) ? field.type : "text";
          blocks.push(`<input id="${id}" type="${type}"${field.name ? ` name="${escapeHtml(field.name)}"` : ""}${field.placeholder ? ` placeholder="${escapeHtml(field.placeholder)}"` : ""}${required}>`);
        }
        blocks.push(`</div>`);
      });
      blocks.push(`<button type="submit">${escapeHtml(s.send)}</button></form>`);
    }
    if (section.kind === "contact") {
      const contact = links.filter((link) => /^(tel|mailto):/i.test(link.href));
      blocks.push(`<div class="links">${contact.map((link) => `<a href="${escapeHtml(link.href)}"><span>${escapeHtml(link.text)}</span><span aria-hidden="true">→</span></a>`).join("")}</div>`);
    }
    blocks.push(`</div></section>`);
  });

  const footer = [`<footer class="site-foot"><div class="wrap"><div class="foot-grid">`];
  footer.push(`<div><p class="foot-brand">${escapeHtml(brandName)}</p><p>${escapeHtml(description)}</p></div>`);
  footer.push(`<div class="foot-links"><p>${escapeHtml(s.links)}</p>${links.slice(0, 6).map((link) => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a>`).join("")}</div>`);
  footer.push(`<div class="foot-contact"><p>${escapeHtml(s.contact)}</p>${links.filter((link) => /^(tel|mailto):/i.test(link.href)).map((link) => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a>`).join("")}${page.url ? `<a href="${escapeHtml(page.url)}">${escapeHtml(s.original)}</a>` : ""}</div>`);
  footer.push(`</div><p class="small">${escapeHtml(s.footerNote)} · ${escapeHtml(s.rebuilt)}</p></div></footer>`);

  const rawHtml = `<!doctype html>
<html lang="${escapeHtml(page.lang)}" data-style="brand">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
${shareMetaTags({ title, description, siteName: brandName, url: canonicalUrl })}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<meta name="generator" content="Uplift ${escapeHtml(options.version || UPLIFT_VERSION)}">
<style>${root}${STYLE_CSS}${PAGE_CSS}</style>
</head>
<body>
<a class="skip" href="#main">${escapeHtml(s.skip)}</a>
${head.join("")}
<main id="main">${hero.join("")}<div class="wrap blocks">${blocks.join("")}</div></main>
${footer.join("")}
</body>
</html>`;

  const dims = new Map();
  if (options.imageDimensions) {
    const entries = options.imageDimensions instanceof Map ? options.imageDimensions.entries() : Object.entries(options.imageDimensions);
    for (const [src, value] of entries) dims.set(src, value);
  }
  for (const item of [brand.logo, ...(page.images || [])]) {
    if (item?.src && item.width && item.height && !dims.has(item.src)) dims.set(item.src, { width: item.width, height: item.height });
  }
  const imageReport = {};
  const html = normalizeImagesHtml(normalizeHeadingsHtml(rawHtml), { baseUrl: page.url || "", dimensions: dims, report: imageReport });
  return { html, title, description, engine: options.engine || "rules", brand: { ...brand, name: brandName }, imageReport };
}

/**
 * Build the changes list from the real before/after findings.
 */
export function buildChanges(page, before, after, options = {}) {
  const s = strings(page.lang);
  const beforeIds = new Set(before.findings.map((finding) => finding.id));
  const afterIds = new Set(after.findings.map((finding) => finding.id));
  const changes = [];
  const fixed = (id) => beforeIds.has(id) && !afterIds.has(id);

  if (beforeIds.has("title-missing") || beforeIds.has("title-short") || beforeIds.has("title-long")) {
    changes.push({
      id: "title",
      what: `New page title: ${after.metrics.title}`,
      why: "It shows in the tab and in search results, and it names the page in plain words.",
    });
  }
  if (beforeIds.has("description-missing") || beforeIds.has("description-short") || beforeIds.has("description-long")) {
    changes.push({
      id: "description",
      what: `New meta description of ${after.metrics.descriptionLength} characters`,
      why: "Search engines show this line under the link, so people know what they will find.",
    });
  }
  if (beforeIds.has("viewport-missing") || beforeIds.has("viewport-fixed")) {
    changes.push({
      id: "viewport",
      what: "A phone-first layout",
      why: "The page fits the screen, so nobody needs to pinch or scroll sideways.",
    });
  }
  if (beforeIds.has("lang-missing")) {
    changes.push({
      id: "lang",
      what: `The page now says its language (${page.lang})`,
      why: "Screen readers use the right voice and search engines know the market.",
    });
  }
  if (beforeIds.has("h1-missing") || beforeIds.has("h1-multiple")) {
    changes.push({
      id: "h1",
      what: "One clear main heading",
      why: "Visitors see what the page is about in one look, and the page has one topic for search.",
    });
  }
  if (beforeIds.has("headings-skip")) {
    changes.push({
      id: "headings",
      what: "Headings in a clean order",
      why: "Screen readers can follow the outline without jumps.",
    });
  }
  if (beforeIds.has("images-no-alt")) {
    const described = page.images.filter((image) => image.hasAlt && image.alt).length;
    changes.push({
      id: "alt",
      what: described ? `Your alt text kept on ${described} ${described === 1 ? "image" : "images"}` : `Empty alt on ${after.metrics.images} ${after.metrics.images === 1 ? "image" : "images"} without words`,
      why: "Uplift keeps your alt text exactly and never invents a description.",
    });
  }
  if (beforeIds.has("inputs-no-label")) {
    const unclear = page.fields.filter((field) => field.needsLabel || !cleanText(field.label)).length;
    if (unclear) {
      changes.push({
        id: "labels",
        what: `${unclear} form ${unclear === 1 ? "field was" : "fields were"} left unlabelled for you`,
        why: "The original gave no clear words for the field, so Uplift did not guess. Add a real label before you publish.",
      });
    } else {
      changes.push({
        id: "labels",
        what: `Your form ${page.fields.length === 1 ? "label" : "labels"} kept on ${page.fields.length} ${page.fields.length === 1 ? "field" : "fields"}`,
        why: "Everyone can tell what to type, with a screen reader or by voice.",
      });
    }
  }
  if (page.scriptTags > 0) {
    changes.push({
      id: "scripts",
      what: "No third-party scripts and no trackers",
      why: "The new page is one HTML file with inline CSS and a little inline motion. It sends nothing to another service.",
    });
  }

  // The finding-based list stays short; the promises below always show.
  changes.splice(5);

  if (options.engine === "model") {
    changes.push({
      id: "model",
      what: "Copy rewritten with a language model",
      why: "The words are shorter and easier to read, and they keep the meaning of your page.",
    });
  }

  const linksKept = page.links.length;
  const imagesKept = page.images.length;
  const kept = [
    linksKept ? `${linksKept} ${linksKept === 1 ? "link" : "links"}` : "",
    imagesKept ? `${imagesKept} ${imagesKept === 1 ? "image" : "images"}` : "",
  ].filter(Boolean);
  changes.push({
    id: "kept",
    what: kept.length ? `Your words, ${kept.join(" and ")} kept` : "Your words kept",
    why: "Uplift changes the design. It does not invent offers, prices or opening hours.",
  });

  changes.push({
    id: "contrast",
    what: "Readable contrast and 44 px tap targets",
    why: "Text is easy to read in daylight, and every link and button is easy to hit with a thumb.",
  });

  if (options.answers?.colours === "new") {
    changes.push({ id: "palette", what: "A new palette you chose", why: "The page uses one new accent and keeps the text readable on every screen." });
  }
  if (options.answers?.visuals === "new") {
    changes.push({ id: "visuals", what: "New visuals instead of the old photos", why: "The page uses CSS art and your words, so no old picture is stretched or cropped." });
  }
  if (options.features?.total) {
    changes.push({
      id: "features",
      what: `${options.features.kept} of ${options.features.total} old functions kept`,
      why: "Every working part from the old page is checked on the new page, not silently dropped.",
    });
  }
  changes.push({ id: "full", what: "A full page, not a quarter", why: "The first screen fills the phone, and every section has real content or a clear starting point." });

  return changes.slice(0, 8);
}

const SUMMARY_PRICE = /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i;

function firstScreenMarkup(html, limit = 1200) {
  const raw = String(html || "");
  const body = raw.match(/<body\b[^>]*>([\s\S]*)/i)?.[1] ?? raw;
  return body
    .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

function firstScreenChanged(beforeHtml, afterHtml) {
  const before = firstScreenMarkup(beforeHtml);
  const after = firstScreenMarkup(afterHtml);
  if (!before || !after || before.toLowerCase() === after.toLowerCase()) return false;
  if ((after.match(/<h1\b/gi) || []).length !== 1) return false;
  const top = firstScreenMarkup(afterHtml, 4200);
  if (!/<h1\b/i.test(top)) return false;
  for (const match of top.matchAll(/<(?:a|button)\b[^>]*>/gi)) {
    const tag = match[0];
    if (/class\s*=\s*["'][^"']*(?:btn|cta|button|call)/i.test(tag)) return true;
    if (/href\s*=\s*["'](?:tel:|mailto:|#)/i.test(tag)) return true;
    if (/^<button\b/i.test(tag)) return true;
  }
  return false;
}

function hasTelLink(html) {
  return /href\s*=\s*["']tel:/i.test(String(html || ""));
}

function hasPriceList(html) {
  const source = String(html || "");
  return SUMMARY_PRICE.test(source) && /<(?:ul|ol|table|dl)\b/i.test(source);
}

function hasHoursList(html) {
  const source = String(html || "");
  return /\b(?:mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i.test(source)
    && /\b\d{1,2}[:.]\d{2}\b/.test(source)
    && /<(?:table|dl|ul|ol)\b/i.test(source);
}

function hasLargeHeadline(html) {
  const css = [...String(html || "").matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join(" ");
  return /h1\s*\{[^}]*font-size\s*:\s*(?:clamp\([^)]*(?:[3-9](?:\.\d+)?rem|[4-9]\dpx)|[3-9](?:\.\d+)?rem|[5-9]\dpx)/i.test(css);
}

function hasPhoneViewport(html) {
  const source = String(html || "");
  for (const match of source.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    if (/name\s*=\s*["']viewport/i.test(tag) && /width\s*=\s*device-width/i.test(tag)) return true;
  }
  return false;
}

/** True when the built page really uses the owner's own brand colours. */
export function paletteKeptIn(brand, html) {
  if (!brand) return false;
  const source = String(html || "").toLowerCase();
  const hexes = [brand.accent, brand.accentText, brand.bg, brand.surface, brand.ink]
    .map((value) => String(value || "").toLowerCase())
    .filter((value) => /^#[0-9a-f]{6}$/.test(value));
  return hexes.length > 0 && hexes.some((hex) => source.includes(hex));
}

/**
 * The plain proof block under the before/after preview. Only counts verified
 * against the built page and only changes the built page really shows.
 */
export function buildUpgradeSummary(input = {}) {
  const before = String(input.beforeHtml || "");
  const after = String(input.afterHtml || "");
  const count = (value) => {
    if (value === null || value === undefined || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
  };
  const sectionsAdded = count(input.sectionsAdded) ?? 0;
  const firstScreen = firstScreenChanged(before, after);
  const changes = [];
  if (sectionsAdded > 0) changes.push("sections");
  if (hasTelLink(after) && !hasTelLink(before)) changes.push("tapToCall");
  if (firstScreen) changes.push("firstScreen");
  if (hasPriceList(after) && !hasPriceList(before)) changes.push("prices");
  if (hasHoursList(after) && !hasHoursList(before)) changes.push("hours");
  if (hasLargeHeadline(after) && !hasLargeHeadline(before)) changes.push("headline");
  if (hasPhoneViewport(after) && !hasPhoneViewport(before)) changes.push("phoneLayout");
  return {
    factsKept: count(input.factsKept),
    factsTotal: count(input.factsTotal),
    picturesKept: count(input.picturesKept),
    picturesTotal: count(input.picturesTotal),
    sectionsAdded,
    firstScreenChanged: firstScreen,
    brandPaletteKept: Boolean(input.brandPaletteKept),
    changes,
  };
}

/**
 * Full report: old score, new page, new score, and the changes.
 */
function applyImageDimensions(page, brand, dimensions, base = "") {
  if (!dimensions) return;
  const keys = (src) => {
    const list = [src];
    try { list.push(new URL(src, base || undefined).href); } catch { /* relative source */ }
    return list;
  };
  const lookup = (src) => {
    for (const key of keys(src)) {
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
  for (const image of page.images || []) apply(image);
  apply(page.ogImage);
  if (brand?.logo) apply(brand.logo);
}

export function buildUpgradeReport({ html, url = "", finalUrl = "", plan = null, engine = "rules", version = UPLIFT_VERSION, answers = null, imageDimensions = null, canonicalUrl = "", canonical = "", siteUrl = "", publicUrl = "", accessibilityCheck = checkAccessibility }) {
  const page = extractPage(html, url, finalUrl);
  const merged = normalizeAnswers({ ...(page.savedAnswers || {}), ...(answers || {}) }, page);
  const rulesPlan = buildRulesPlan(page);
  // The words: headline built from the owner's own text, filler and unsupported claims dropped.
  const usedPlan = guardPlan(plan ? planFromModel(plan, page) : rulesPlan, page);
  const ownerBrand = extractBrand(html, page);
  const brand = merged.colours === "new"
    ? { ...newBrand(page), logo: merged.visuals === "new" ? null : ownerBrand.logo }
    : ownerBrand;
  applyImageDimensions(page, brand, imageDimensions, finalUrl || url);
  const beforeFeatures = detectFeatures(html, finalUrl || url);
  const knownUrl = shareMetaUrl(canonicalUrl || canonical || siteUrl || publicUrl || "");
  const imageReport = {};
  const rawBuilt = renderPage(usedPlan, page, { engine, version, brand, answers: merged, features: beforeFeatures, imageDimensions, canonicalUrl: knownUrl, imageReport });
  const built = { ...rawBuilt, html: normalizeImagesHtml(rawBuilt.html, { baseUrl: finalUrl || url, dimensions: imageDimensions }) };
  const afterFeatures = detectFeatures(built.html, finalUrl || url);
  const featureCheck = verifyFeatures(beforeFeatures, built.html);
  const before = analyzeHtml(html, { url, finalUrl });
  const after = analyzeHtml(built.html, { url, finalUrl });
  const imagesTotal = page.images.length;
  const imagesKept = Math.min(imagesTotal, (built.html.match(/<img\b/gi) || []).length);
  const keptText = `${featureCheck.kept} of ${featureCheck.total} old functions kept`;
  const ownerFixes = (page.fields || [])
    .filter((field) => field.needsLabel || !cleanText(field.label))
    .map((field, index) => ({
      index: index + 1,
      name: cleanText(field.hint || field.name || field.placeholder) || `field ${index + 1}`,
      type: field.type,
      placeholder: field.placeholder || "",
    }));
  const basics = generatedBasics(built.html, { sourceHtml: html, ownerFixes });
  const accessibility = accessibilityReport(html, built.html, accessibilityCheck);
  const summary = buildUpgradeSummary({
    beforeHtml: html,
    afterHtml: built.html,
    picturesKept: imagesKept,
    picturesTotal: imagesTotal,
    sectionsAdded: 0,
    brandPaletteKept: merged.colours !== "new" && paletteKeptIn(built.brand, built.html),
  });
  return {
    html: built.html,
    changes: buildChanges(page, before, after, { engine, answers: merged, features: featureCheck }),
    scoreBefore: before.score,
    scoreAfter: after.score,
    brand: built.brand,
    page,
    before,
    after,
    answers: merged,
    features: { before: beforeFeatures, after: afterFeatures, ...featureCheck },
    kept: { kept: featureCheck.kept, total: featureCheck.total, keptText, imagesTotal },
    keptText,
    imagesKept,
    imagesTotal,
    summary,
    ownerFixes,
    basics,
    generatedChecks: basics,
    accessibility,
    imageReport,
  };
}

/**
 * A safe "before" preview for a sandboxed iframe: no scripts, no frames, base
 * added so styles and images still resolve. Capped so the payload stays small.
 */
export function buildBeforePreview(html, finalUrl) {
  let out = String(html ?? "").slice(0, BEFORE_PREVIEW_MAX);
  out = out
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "")
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  if (finalUrl && !/<base\b/i.test(out)) {
    out = out.replace(/<head([^>]*)>/i, `<head$1><base href="${escapeHtml(finalUrl)}">`);
  }
  return out;
}

const STYLE_LINKS_MAX = 3;
const STYLE_FILE_MAX = 300_000;
const STYLE_TOTAL_CHARS = 400_000;
const STYLE_TIMEOUT_MS = 4_000;
const STYLE_CACHE_MAX = 24;
const STYLE_CACHE_TTL_MS = 10 * 60 * 1000;
const styleCache = new Map();

/** Clear the small same-origin stylesheet cache. Tests call this when needed. */
export function clearStyleCache() {
  styleCache.clear();
}

/**
 * Read the page's own stylesheets so the palette and fonts are real. Same
 * origin only, at most three files, fetched at the same time so three slow
 * sheets cost one timeout, not three. A failure is silent: a missing sheet
 * must never stop an upgrade. A small isolate cache keeps repeated jobs from
 * downloading the same sheet again.
 */
export async function inlinePageStyles(html, base, fetchImpl = fetch, options = {}) {
  const { cache = true, timeoutMs = STYLE_TIMEOUT_MS } = options;
  let origin = "";
  try {
    origin = new URL(base).origin;
  } catch {
    return html;
  }
  const urls = [];
  const seen = new Set();
  for (const tag of String(html || "").match(/<link\b[^>]*>/gi) || []) {
    const attrs = parseAttributes(tag);
    if (!/stylesheet/i.test(attrs.rel || "") || !attrs.href) continue;
    let url;
    try {
      url = new URL(attrs.href, base);
    } catch {
      continue;
    }
    if (url.origin !== origin || !/^https?:$/.test(url.protocol)) continue;
    const href = url.toString();
    if (seen.has(href)) continue;
    seen.add(href);
    urls.push(href);
    if (urls.length >= STYLE_LINKS_MAX) break;
  }
  if (!urls.length) return html;
  const now = Date.now();
  const texts = await Promise.all(urls.map(async (url) => {
    if (cache) {
      const hit = styleCache.get(url);
      if (hit && hit.expires > now) {
        styleCache.delete(url);
        styleCache.set(url, hit);
        return hit.text;
      }
    }
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : 0;
    try {
      const response = await fetchImpl(url, {
        signal: controller?.signal,
        redirect: "follow",
        headers: { "user-agent": "Mozilla/5.0 (compatible; Uplift/1.17)" },
      });
      if (!response.ok) return "";
      const text = (await response.text()).slice(0, STYLE_FILE_MAX);
      if (cache) {
        styleCache.delete(url);
        styleCache.set(url, { text, expires: Date.now() + STYLE_CACHE_TTL_MS });
        while (styleCache.size > STYLE_CACHE_MAX) {
          const oldest = styleCache.keys().next().value;
          if (oldest === undefined) break;
          styleCache.delete(oldest);
        }
      }
      return text;
    } catch {
      return "";
    } finally {
      if (timer) clearTimeout(timer);
    }
  }));
  const css = texts.filter(Boolean).join("\n");
  if (!css.trim()) return html;
  const block = `<style data-uplift-source>${css.slice(0, STYLE_TOTAL_CHARS)}</style>`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${block}</head>`) : `${block}${html}`;
}
