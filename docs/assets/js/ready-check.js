// Uplift — the last local check before publishing.
//
// It runs in the browser on the HTML we built, with no network call and no
// server. The thresholds match shared/audit.js for the rules that can be
// judged from the held HTML: title, meta description, language, one main
// heading, image alt text, form labels, tap-to-call and page weight.
import { READY_WORDS } from "./ready-words.js?v=1.50.0";

const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  hellip: "…", copy: "©", reg: "®", euro: "€", laquo: "«", raquo: "»", szlig: "ß",
  auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü",
};

function safeCodePoint(code) {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return "";
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}

function decodeEntities(text) {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => safeCodePoint(parseInt(dec, 10)))
    .replace(/&([a-z][a-z0-9]+);/gi, (match, name) => ENTITIES[name] ?? ENTITIES[name.toLowerCase()] ?? match);
}

function parseAttributes(tag) {
  const attrs = {};
  const body = String(tag).replace(/^<\s*[a-z0-9-]+/i, "").replace(/\/?>$/, "");
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(body))) {
    const name = m[1].toLowerCase();
    const value = m[3] ?? m[4] ?? m[5] ?? "";
    if (!(name in attrs)) attrs[name] = decodeEntities(value).trim();
  }
  return attrs;
}

function stripTags(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template|svg|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ");
}

function findPhoneNumber(text) {
  const clean = decodeEntities(String(text ?? "")).replace(/[\u00a0\u202f]/g, " ");
  for (const match of clean.matchAll(/(?:\+|00)?\d(?:[\d \t().\/-]{5,}\d)/g)) {
    const value = match[0].replace(/\s+/g, " ").trim();
    const digits = value.replace(/\D+/g, "");
    if (digits.length < 7 || digits.length > 18) continue;
    if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(value) || /^\d{4}[-/]\d{4}$/.test(value)) continue;
    if (/(?:€|eur|chf|\$|£)/i.test(value)) continue;
    return value;
  }
  return "";
}

function findMeta(html, key) {
  for (const tag of String(html).match(/<meta\b[^>]*>/gi) || []) {
    const attrs = parseAttributes(tag);
    const name = (attrs.name || attrs.property || "").toLowerCase();
    if (name === key) return attrs.content ?? "";
  }
  return null;
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Read only the eight rules that need no server and no network. */
export function auditBuiltPage(html, options = {}) {
  const source = String(html ?? "");
  const bytes = Number.isFinite(options.bytes) ? Number(options.bytes) : new TextEncoder().encode(source).length;

  const titleMatch = source.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1]).replace(/\s+/g, " ").trim() : "";
  const titleIssue = !title ? "missing" : title.length < 15 ? "short" : title.length > 65 ? "long" : "";

  const descriptionRaw = findMeta(source, "description");
  const description = (descriptionRaw ?? "").replace(/\s+/g, " ").trim();
  const descriptionIssue = !description ? "missing" : description.length < 50 ? "short" : description.length > 160 ? "long" : "";

  const htmlTag = source.match(/<html\b[^>]*>/i);
  const lang = htmlTag ? (parseAttributes(htmlTag[0]).lang || "") : "";

  const headingRe = /<h([1-6])\b[^>]*>/gi;
  let h1Count = 0;
  let headingMatch;
  while ((headingMatch = headingRe.exec(source))) {
    if (Number(headingMatch[1]) === 1) h1Count += 1;
  }
  const h1Issue = h1Count === 0 ? "missing" : h1Count > 1 ? "multiple" : "";

  const imgTags = source.match(/<img\b[^>]*>/gi) || [];
  let imagesWithoutAlt = 0;
  for (const tag of imgTags) {
    if (!("alt" in parseAttributes(tag))) imagesWithoutAlt += 1;
  }

  const inputs = source.match(/<(input|select|textarea)\b[^>]*>/gi) || [];
  const labelTags = source.match(/<label\b[^>]*>[\s\S]*?<\/label>/gi) || [];
  const labelledIds = new Set();
  for (const label of labelTags) {
    const open = label.match(/<label\b[^>]*>/i);
    const attrs = open ? parseAttributes(open[0]) : {};
    if (attrs.for) labelledIds.add(attrs.for);
  }
  let inputsWithoutLabels = 0;
  for (const tag of inputs) {
    const attrs = parseAttributes(tag);
    const type = (attrs.type || "text").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
    const named = Boolean(attrs["aria-label"] || attrs["aria-labelledby"] || attrs.title);
    const byFor = attrs.id ? labelledIds.has(attrs.id) : false;
    const wrapped = labelTags.some((label) => label.includes(tag));
    if (!named && !byFor && !wrapped) inputsWithoutLabels += 1;
  }

  const bodyMatch = source.match(/<body\b[^>]*>([\s\S]*)<\/body>/i);
  const bodyHtml = bodyMatch ? bodyMatch[1] : stripTags(source);
  const anchorTags = source.match(/<a\b[^>]*>/gi) || [];
  const hasTelLink = anchorTags.some((tag) => /^tel:/i.test(parseAttributes(tag).href || ""));
  const phoneText = findPhoneNumber(decodeEntities(stripTags(bodyHtml)));
  const phoneIssue = phoneText && !hasTelLink ? "not-linked" : "";

  const weightIssue = bytes > 1024 * 1024 ? "very-large" : bytes > 400 * 1024 ? "large" : "";

  return {
    title,
    titleIssue,
    description,
    descriptionIssue,
    lang,
    langIssue: lang ? "" : "missing",
    h1Count,
    h1Issue,
    images: imgTags.length,
    imagesWithoutAlt,
    fields: inputs.length,
    inputsWithoutLabels,
    phone: phoneText,
    hasTelLink,
    phoneIssue,
    bytes,
    size: formatSize(bytes),
    weightIssue,
  };
}

function line(words, pass, parts) {
  const prefix = pass ? words.pass : words.problem;
  return `${prefix} ${parts.join("; ")}.`;
}

/** Build the card's one-line pass state or its pass/problem rows. */
export function readyReport(html, lang = "en", options = {}) {
  const key = READY_WORDS[lang] ? lang : "en";
  const words = READY_WORDS[key];
  const audit = auditBuiltPage(html, options);

  const ready = !audit.titleIssue && !audit.descriptionIssue && !audit.langIssue && !audit.h1Issue
    && audit.imagesWithoutAlt === 0 && audit.inputsWithoutLabels === 0 && !audit.phoneIssue && !audit.weightIssue;

  if (ready) {
    return {
      ready: true,
      title: words.title,
      status: words.allPass,
      anyway: words.anyway,
      lines: [],
      audit,
    };
  }

  const searchProblems = [];
  if (audit.titleIssue === "missing") searchProblems.push(words.titleMissing);
  else if (audit.titleIssue === "short") searchProblems.push(words.titleShort);
  else if (audit.titleIssue === "long") searchProblems.push(words.titleLong);
  if (audit.descriptionIssue === "missing") searchProblems.push(words.descMissing);
  else if (audit.descriptionIssue === "short") searchProblems.push(words.descShort);
  else if (audit.descriptionIssue === "long") searchProblems.push(words.descLong);

  const structureProblems = [];
  if (audit.langIssue) structureProblems.push(words.langMissing);
  if (audit.h1Issue === "missing") structureProblems.push(words.h1Missing);
  else if (audit.h1Issue === "multiple") structureProblems.push(words.h1Multiple);

  const contentProblems = [];
  if (audit.imagesWithoutAlt === 1) contentProblems.push(words.imgMissingOne);
  else if (audit.imagesWithoutAlt > 1) contentProblems.push(words.imgMissingMany.replace("{count}", String(audit.imagesWithoutAlt)));
  if (audit.inputsWithoutLabels === 1) contentProblems.push(words.fieldMissingOne);
  else if (audit.inputsWithoutLabels > 1) contentProblems.push(words.fieldMissingMany.replace("{count}", String(audit.inputsWithoutLabels)));
  if (audit.phoneIssue) contentProblems.push(words.phoneProblem);

  const weight = words.weightProblem.replace("{size}", audit.size);
  const contentPass = audit.phone ? words.contentPassPhone : words.contentPass;
  const size = audit.bytes < 1024 ? `${audit.bytes} ${words.bytes}` : audit.size;

  const lines = [
    { key: "search", pass: searchProblems.length === 0, text: line(words, searchProblems.length === 0, [searchProblems.length ? searchProblems.join("; ") : words.searchPass]) },
    { key: "structure", pass: structureProblems.length === 0, text: line(words, structureProblems.length === 0, [structureProblems.length ? structureProblems.join("; ") : words.structurePass]) },
    { key: "content", pass: contentProblems.length === 0, text: line(words, contentProblems.length === 0, [contentProblems.length ? contentProblems.join("; ") : contentPass]) },
    { key: "weight", pass: !audit.weightIssue, text: line(words, !audit.weightIssue, [audit.weightIssue ? weight : words.weightPass.replace("{size}", size)]) },
  ];

  return {
    ready: false,
    title: words.title,
    status: words.notReady,
    anyway: words.anyway,
    lines,
    audit,
  };
}

export const READY_SKIPPED = [
  "Live HTTP response and status: needs a network request.",
  "External CSS and images loaded over the network: not in the held HTML.",
  "Rendered contrast, tap target size and focus rings: need a browser layout and styles.",
];
