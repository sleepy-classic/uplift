// Uplift — AI-written sections. The model returns JSON only; this file checks
// it against the customer's facts and renders it with the upgrade page's own
// section classes, so the style, colours and fonts stay from the page.

import { escapeHtml } from "./upgrade.js";
import { MODEL_PROMPT_PREFIX } from "./design-system.js";

export const SECTION_TYPES = ["services", "hours", "steps", "reviews", "location", "cta"];
const SECTION_LIMIT = 6;
export const MAX_LINES = 6;
export const SECTION_TIMEOUT_MS = 20_000;
export const FALLBACK_NOTE =
  "New sections were skipped: the AI step did not return usable text, so this page is the style rebuild only.";
export const NOTHING_NEW_NOTE =
  "No new sections this time: the AI found nothing it could add without making facts up, so the page keeps its current content.";

const TYPE_LABEL = {
  services: "Services and prices",
  hours: "Opening hours",
  steps: "How it works",
  reviews: "Reviews",
  location: "Location and route",
  cta: "Contact band",
};

const EN_STOP = /\b(the|and|your|our|we|with|from|this|that|are|is|you|for|have|will)\b/gi;

function clean(value, max) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function secCompact(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\beur\b/g, "€")
    .replace(/[^a-z0-9äöüß€$£]/gi, "");
}

function normHeading(value) {
  return secCompact(value).replace(/^(unsere|unser|the|our)/, "");
}

function parseJson(raw) {
  const body = String(raw ?? "").replace(/```(?:json)?/gi, "").trim();
  const start = body.search(/[[{]/);
  const end = Math.max(body.lastIndexOf("}"), body.lastIndexOf("]"));
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

function factsText(facts) {
  return [
    ...(facts.prices || []),
    ...(facts.hours || []),
    ...(facts.addresses || []),
    ...(facts.paragraphs || []),
    ...(facts.headings || []).map((heading) => heading.text),
    facts.title,
    facts.description,
  ].join(" \n ");
}

function allTimes(text) {
  const out = [];
  for (const match of String(text).matchAll(/\b(\d{1,2})[:.](\d{2})\b/g)) out.push(`${Number(match[1])}:${match[2]}`);
  return out;
}

function allPrices(text) {
  const out = [];
  for (const match of String(text).matchAll(/(?:€|eur|chf|\$|£)\s*\d[\d.,]*|\d[\d.,]*\s*(?:€|eur|chf|\$|£)/gi)) {
    out.push(secCompact(match[0]));
  }
  return out;
}

function hasAddressShape(line) {
  return /\b[\p{Lu}][\p{L}.'-]+(?:straße|strasse|str\.|weg|gasse|platz|allee|ring|ufer|hof)\s*\d+[a-z]?\b/iu.test(line)
    || /\b\d{4,5}\s+[\p{Lu}][\p{L}.'-]+/u.test(line);
}

function englishOnGerman(line) {
  const english = (line.match(EN_STOP) || []).length;
  const umlaut = /[äöüß]/i.test(line);
  return english >= 2 && !umlaut;
}

function reviewFacts(facts) {
  const text = factsText(facts).toLowerCase();
  return /bewertung|rezension|review|testimonial|kundenstimme|sterne|google reviews|trustpilot/.test(text);
}

function typeSupported(type, facts) {
  if (type === "hours") return (facts.hours || []).length > 0;
  if (type === "location") return (facts.addresses || []).length > 0;
  if (type === "services") return (facts.prices || []).length > 0;
  if (type === "reviews") return reviewFacts(facts);
  if (type === "cta") return Boolean((facts.phones || []).length || (facts.emails || []).length || facts.form || (facts.links || []).length);
  if (type === "steps") return true;
  return false;
}

/** Drop a line with a price, time or address that the facts do not contain. */
export function lineIsTrue(line, facts, lang = "en") {
  const text = String(line ?? "");
  if (!text.trim()) return false;
  if (/^(skip|zum inhalt|zur (haupt)?navigation|navigation überspringen|bildergalerie überspringen|menu|menü|cookie|login|logout)/i.test(text)) return false;
  if (/^©|copyright|alle rechte/i.test(text)) return false;
  if (String(lang).toLowerCase().startsWith("de") && englishOnGerman(text)) return false;
  const source = factsText(facts);
  const sourcePrices = allPrices(source);
  const sourceTimes = new Set(allTimes((facts.hours || []).join(" ")));
  const sourceAddress = secCompact((facts.addresses || []).join(" "));
  for (const price of allPrices(text)) if (!sourcePrices.includes(price)) return false;
  for (const time of allTimes(text)) if (!sourceTimes.has(time)) return false;
  if (hasAddressShape(text)) {
    const street = text.match(/\b[\p{Lu}][\p{L}.'-]+(?:straße|strasse|str\.|weg|gasse|platz|allee|ring|ufer|hof)\s*\d+[a-z]?\b/iu)?.[0]
      || text.match(/\b\d{4,5}\s+[\p{Lu}][\p{L}.'-]+/u)?.[0]
      || "";
    if (!street || !sourceAddress.includes(secCompact(street))) return false;
  }
  return true;
}

function repeatOfPage(heading, facts) {
  const key = normHeading(heading);
  if (!key) return true;
  return (facts.headings || []).some((item) => {
    const other = normHeading(item.text);
    return other && (other === key || other.includes(key) || key.includes(other));
  }) || normHeading(facts.title).includes(key);
}

function typeOnPage(type, facts) {
  const headings = (facts.headings || []).map((item) => item.text.toLowerCase());
  if (type === "hours") return headings.some((text) => /öffnungs|oeffnungs|opening hours|hours|zeiten/.test(text));
  if (type === "location") return headings.some((text) => /anfahrt|location|find us|so finden|kontakt|contact/.test(text));
  if (type === "reviews") return headings.some((text) => /bewertung|review|kundenstimme|testimonial/.test(text));
  return false;
}

/**
 * Strict check. Unknown types, empty sections, repeats and invented facts go.
 * @returns {{sections: Array, dropped: Array}}
 */
export function validateSections(raw, { facts = {}, lang = "en", existing = [] } = {}) {
  const parsed = typeof raw === "string" ? parseJson(raw) : raw;
  const list = Array.isArray(parsed?.sections) ? parsed.sections : Array.isArray(parsed) ? parsed : [];
  const dropped = [];
  const sections = [];
  const seenHeadings = new Set((existing || []).map(normHeading).filter(Boolean));
  for (const item of list.slice(0, SECTION_LIMIT * 4)) {
    const type = clean(item?.type, 20).toLowerCase();
    if (!SECTION_TYPES.includes(type)) {
      dropped.push({ type, reason: "unknown-type" });
      continue;
    }
    if (!typeSupported(type, facts)) {
      dropped.push({ type, reason: "not-in-facts" });
      continue;
    }
    const headline = clean(item?.headline, 90);
    const label = clean(item?.label, 40);
    if (String(lang).toLowerCase().startsWith("de") && englishOnGerman(`${headline} ${label}`)) {
      dropped.push({ type, reason: "language" });
      continue;
    }
    if (headline.length < 3) {
      dropped.push({ type, reason: "empty" });
      continue;
    }
    const key = normHeading(headline);
    if (repeatOfPage(headline, facts) || seenHeadings.has(key) || typeOnPage(type, facts)) {
      dropped.push({ type, reason: "duplicate" });
      continue;
    }
    const lines = (Array.isArray(item?.lines) ? item.lines : [])
      .map((line) => clean(line, 180))
      .filter((line) => line.length > 1 && lineIsTrue(line, facts, lang))
      .filter((line) => type !== "services" || (!line.startsWith("(") && /\p{L}{4}/u.test(line)))
      .filter((line) => type !== "hours" || (/\b(Mo|Di|Mi|Do|Fr|Sa|So)\b/i.test(line) && /\d{1,2}[:.]\d{2}/.test(line)))
      .filter((line) => type !== "location" || (/\b(straße|str\.?|weg|platz|gasse|allee|ring|damm)\b/i.test(line) || /\b\d{5}\b/.test(line)))
      .filter((line) => type !== "steps" || (/[.!?]$/.test(line) && line.trim().split(/\s+/).length >= 4))
      .slice(0, MAX_LINES);
    if (!lines.length) {
      dropped.push({ type, reason: "empty" });
      continue;
    }
    seenHeadings.add(key);
    sections.push({ type, label, headline, lines });
    if (sections.length >= SECTION_LIMIT) break;
  }
  return { sections, dropped };
}

/** Stable cache prefix: same bytes for every page and every language. */
export const SECTIONS_STABLE_PROMPT = [
  MODEL_PROMPT_PREFIX,
  "",
  "You write small business web sections. Answer with JSON only. No markdown, no HTML.",
  "Use ONLY the facts in TRUTH. Never invent a price, a time, an address, a person, a review, an award or a claim.",
  "Write every word in the page's language from TRUTH. Never use English on a German page.",
  "Choose at most 6 section types the facts support. Do not repeat a heading that is already on the page.",
  "Allowed types and what each line means:",
  "- services: one line is a service and, only when TRUTH has it, its price (\"Hausbrot — 4,20 €\").",
  "- hours: one line is a day and its real time (\"Mo–Fr 07:00–18:00\").",
  "- steps: how it works, one short step per line. Use only steps the facts describe.",
  "- reviews: only when TRUTH already has a review or testimonial. Never write a new one.",
  "- location: the real address, route notes that are in TRUTH, and one public transport line only if stated.",
  "- cta: one short action line and the real phone, mail or contact way.",
  "",
  "Return exactly this shape:",
  '{"sections":[{"type":"services","label":"short small label","headline":"short headline","lines":["line 1","line 2"]}]}',
  "A label is optional. A section with no true line is left out. An empty list is a correct answer.",
].join("\n");

/** The JSON request. Facts in, structured sections out. Per-visit data last. */
export function buildSectionsPrompt(facts, options = {}) {
  const lang = String(facts.lang || "en").slice(0, 2);
  const existing = (facts.headings || []).slice(0, 24).map((heading) => heading.text);
  const truth = {
    lang,
    host: facts.host,
    title: facts.title,
    headings: existing,
    paragraphs: (facts.paragraphs || []).slice(0, 16),
    prices: (facts.prices || []).slice(0, 20),
    hours: (facts.hours || []).slice(0, 12),
    addresses: (facts.addresses || []).slice(0, 4),
    phones: (facts.phones || []).slice(0, 3),
    emails: (facts.emails || []).slice(0, 2),
    menu: (facts.menu || []).slice(0, 12),
  };
  return [
    SECTIONS_STABLE_PROMPT,
    "",
    `LANGUAGE: ${lang}`,
    "TRUTH:",
    JSON.stringify(truth),
  ].join("\n");
}

function linkFor(facts) {
  const links = facts.links || [];
  const contact = links.find((link) => /^(tel|mailto):/i.test(link.href));
  if (contact) return contact.href;
  if (facts.form?.action) return facts.form.action;
  return "#contact";
}

function rows(lines) {
  return lines.map((line) => {
    const split = String(line).match(/^(.+?)\s+[—–-]\s+(.+)$/);
    if (!split) return `<li><span>${escapeHtml(line)}</span></li>`;
    return `<li><b>${escapeHtml(split[1])}</b><span>${escapeHtml(split[2])}</span></li>`;
  }).join("");
}

function bodyFor(section, facts) {
  if (section.type === "hours" || section.type === "services") return `<ul class="u-ai__rows">${rows(section.lines)}</ul>`;
  if (section.type === "steps") {
    return `<ol class="u-ai__steps">${section.lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ol>`;
  }
  if (section.type === "reviews") {
    return section.lines.map((line) => `<blockquote>${escapeHtml(line)}</blockquote>`).join("");
  }
  if (section.type === "location") {
    return `<p>${section.lines.map(escapeHtml).join("<br>")}</p>`;
  }
  if (section.type === "cta") {
    return `<p>${escapeHtml(section.lines[0] || "")}</p><a class="u-ai__btn" href="${escapeHtml(linkFor(facts))}">${escapeHtml(section.lines[1] || section.lines[0] || "")}</a>`;
  }
  return `<p>${section.lines.map(escapeHtml).join("</p><p>")}</p>`;
}

const SECTION_STYLE = `.u-ai{display:grid;gap:18px}.u-ai__sec{display:grid;gap:10px;padding:clamp(18px,3vw,28px);border:1px solid var(--line,rgba(127,127,127,.25));border-radius:var(--r-lg,18px);background:color-mix(in srgb,var(--surface,transparent) 88%,var(--ink,currentColor) 4%)}.u-ai__label{margin:0;font-size:.68rem;letter-spacing:.12em;text-transform:uppercase;color:var(--accent-text,var(--accent,currentColor))}.u-ai__sec h2{margin:0;font-family:var(--display,inherit);font-weight:var(--display-weight,600);font-size:clamp(1.3rem,3vw,2rem);letter-spacing:-.02em}.u-ai__rows{list-style:none;margin:0;padding:0;display:grid;gap:8px}.u-ai__rows li{display:flex;justify-content:space-between;gap:12px;padding-bottom:7px;border-bottom:1px solid var(--line,rgba(127,127,127,.22))}.u-ai__rows li:last-child{border-bottom:0;padding-bottom:0}.u-ai__rows b{font-weight:650}.u-ai__rows span{white-space:nowrap;font-variant-numeric:tabular-nums}.u-ai__steps{margin:0;padding-left:1.3em;display:grid;gap:6px}.u-ai blockquote{margin:0;padding-left:14px;border-left:3px solid var(--accent,currentColor)}.u-ai p{margin:0}.u-ai__btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:12px 20px;border-radius:var(--r-pill,999px);background:var(--accent,currentColor);color:var(--accent-ink,#fff);text-decoration:none;font-weight:650;justify-self:start}@media (max-width:560px){.u-ai__rows li{flex-direction:column;gap:2px}.u-ai__rows span{white-space:normal}}`;

/** Render validated sections with the upgrade page's own look. */
export function renderSections(sections, facts) {
  if (!Array.isArray(sections) || !sections.length) return "";
  const blocks = sections.map((section) => [
    `<section class="u-ai__sec" data-uplift-ai-section="${escapeHtml(section.type)}">`,
    section.label ? `<p class="u-ai__label">${escapeHtml(section.label)}</p>` : "",
    `<h2>${escapeHtml(section.headline)}</h2>`,
    bodyFor(section, facts),
    `</section>`,
  ].join("")).join("");
  return `<style data-uplift-ai-sections>${SECTION_STYLE}</style><section class="u-ai" data-uplift-ai-sections aria-label="New sections">${blocks}</section>`;
}

/** Put the rendered sections before </main>, once. */
export function applySections(html, sections, facts) {
  if (!html || !sections?.length) return html;
  const page = String(html)
    .replace(/<style\b[^>]*data-uplift-ai-sections[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<section\b[^>]*data-uplift-ai-sections[^>]*>[\s\S]*?<\/section>/gi, "");
  const block = renderSections(sections, facts);
  if (!block) return page;
  if (/<\/main>/i.test(page)) return page.replace(/<\/main>/i, `${block}</main>`);
  if (/<\/body>/i.test(page)) return page.replace(/<\/body>/i, `${block}</body>`);
  return `${page}${block}`;
}

/** Change-list lines: one per added section, labelled like a fix. */
export function sectionChanges(sections) {
  return (sections || []).map((section) => ({
    id: `ai-section-${section.type}`,
    what: `${TYPE_LABEL[section.type] || section.type}: “${section.headline}”`,
    why: "This block is new, written by AI from your own facts and set in your page's style.",
  }));
}

export function sectionsNote(sections, failed = false) {
  if (!sections?.length) return failed ? FALLBACK_NOTE : NOTHING_NEW_NOTE;
  const names = sections.map((section) => TYPE_LABEL[section.type] || section.type);
  return `AI wrote ${sections.length} new section${sections.length === 1 ? "" : "s"}: ${names.join(", ")}.`;
}

export { TYPE_LABEL };
