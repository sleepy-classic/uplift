// Uplift — collect the facts for an accessibility statement from one check.
// Pure string work: no DOM, no network, no new facts. A missing contact detail
// stays missing so the customer can fill in the blank line.

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decodeEntities(value) {
  return String(value ?? "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, name) => {
    if (name[0] === "#") {
      const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[name.toLowerCase()] ?? match;
  });
}

export function stripTags(html) {
  return decodeEntities(String(html ?? "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template|svg|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/** The first phone number in plain text, without times, prices or dates. */
export function findPhoneNumber(text) {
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

function attr(tag, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag);
  return match ? decodeEntities(match[1] ?? match[2] ?? "") : "";
}

function findMeta(html, key) {
  for (const tag of String(html ?? "").match(/<meta\b[^>]*>/gi) || []) {
    const name = (attr(tag, "name") || attr(tag, "property") || "").toLowerCase();
    if (name === key) return attr(tag, "content");
  }
  return "";
}

function shortenWhat(value) {
  let text = decodeEntities(value).replace(/\s+/g, " ").trim();
  if (!text) return "";
  const sentence = /^.*?[.!?](?=\s|$)/.exec(text);
  if (sentence) text = sentence[0];
  text = text.replace(/^this\s+(?:domain|website|site)\s+(?:is|offers|provides)\s+/i, "");
  text = text.replace(/[.!?]+$/g, "").trim();
  if (text.length > 180) text = text.slice(0, 177).replace(/\s+\S*$/, "") + "…";
  return text;
}

/** Site name and one short line about what it does, all from the page itself. */
export function extractSummary(data = {}, html = "") {
  const source = String(html || data.html || "");
  let name = "";
  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(source);
  if (title) name = stripTags(title[1]);
  if (!name) {
    const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(source);
    if (h1) name = stripTags(h1[1]);
  }
  if (!name) name = String(data.name || data.host || data.finalUrl || data.url || "").trim();
  if (/^https?:\/\//i.test(name)) {
    try { name = new URL(name).hostname; } catch { /* keep the string */ }
  }

  let what = String(data.what || "").trim();
  if (!what) what = findMeta(source, "description");
  if (!what) {
    for (const match of source.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
      const text = stripTags(match[1]);
      if (text) { what = text; break; }
    }
  }
  if (!what && data.metrics?.description) what = String(data.metrics.description);
  return { name, what: shortenWhat(what) };
}

function resolveHref(href, baseUrl) {
  const raw = String(href || "").trim();
  if (!raw) return "";
  try {
    return baseUrl ? new URL(raw, baseUrl).href : raw;
  } catch {
    return raw;
  }
}

/** Find a real contact detail in the page. Return null when there is none. */
export function extractContact(html = "", url = "") {
  const source = String(html || "");
  const visible = stripTags(source);
  let phone = "";
  let email = "";
  let page = "";

  for (const match of source.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
    const tag = /^<a\b[^>]*>/i.exec(match[0])?.[0] || "";
    const href = attr(tag, "href");
    const text = stripTags(match[1]);
    if (!phone && /^tel:/i.test(href)) phone = decodeURIComponent(href.replace(/^tel:/i, "")).trim();
    if (!email && /^mailto:/i.test(href)) email = decodeURIComponent(href.replace(/^mailto:/i, "").split("?")[0]).trim();
    if (!page && /^(?!#|javascript:|tel:|mailto:|data:)/i.test(href)
      && /contact|kontakt|contacto|ileti|iletişim/i.test(`${href} ${text}`)) {
      page = resolveHref(href, url);
    }
  }

  if (!email) {
    const found = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.exec(visible);
    if (found) email = found[0];
  }
  if (!phone) {
    const telText = visible.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ");
    phone = findPhoneNumber(telText);
  }

  if (!phone && !email && !page) return null;
  return { phone, email, page };
}

/** A compact record that survives in browser storage for the statement page. */
export function prepareStatementData(data = {}) {
  const html = String(data.html || "");
  const url = String(data.url || data.finalUrl || "");
  const summary = extractSummary(data, html);
  const contact = Object.prototype.hasOwnProperty.call(data, "contact")
    ? data.contact
    : extractContact(html, url);
  let host = String(data.host || "").trim();
  if (!host && url) {
    try { host = new URL(url).hostname; } catch { host = ""; }
  }
  const checks = Array.isArray(data.foundByGoogle?.checks)
    ? data.foundByGoogle.checks.map((check) => ({
        id: check.id,
        title: check.title,
        status: check.status,
      }))
    : null;
  return {
    host,
    url,
    checkedAt: data.checkedAt || new Date().toISOString(),
    score: Number(data.score) || 0,
    name: summary.name || host,
    what: summary.what || "",
    metrics: data.metrics || {},
    findings: Array.isArray(data.findings)
      ? data.findings.map((finding) => ({ id: finding.id, title: finding.title }))
      : [],
    foundByGoogle: checks ? { checks } : null,
    extraChecks: Array.isArray(data.extraChecks) ? data.extraChecks : [],
    contact: contact || null,
  };
}

export function hostFromUrl(url = "") {
  try {
    return new URL(String(url)).hostname;
  } catch {
    return "";
  }
}
