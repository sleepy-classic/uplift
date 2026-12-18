// Uplift — share metadata for generated customer pages.
// Every value comes from the page's own title, description and visible
// business name. Canonical and og:url appear only when a known absolute URL
// exists; previews and local files get neither.

const SHARE_META_KEYS = new Set([
  "og:title",
  "og:description",
  "og:type",
  "og:site_name",
  "og:url",
  "twitter:card",
  "twitter:title",
  "twitter:description",
]);

export function shareMetaEscape(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function shareMetaClean(value) {
  return String(value ?? "").replace(/[\u00a0\s]+/g, " ").trim();
}

export function shareMetaDecode(value) {
  return String(value ?? "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Return a clean absolute http(s) URL, or an empty string. */
export function shareMetaUrl(value) {
  const raw = shareMetaClean(value);
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (!/^https?:$/.test(url.protocol) || !url.hostname) return "";
    return url.href;
  } catch {
    return "";
  }
}

/** The absolute address of one file in a site, from its base address. */
export function shareMetaPageUrl(base, file = "index.html") {
  const clean = shareMetaUrl(base);
  if (!clean) return "";
  try {
    const url = new URL(clean);
    url.hash = "";
    url.search = "";
    if (/\.html?$/i.test(url.pathname)) url.pathname = url.pathname.replace(/[^/]+$/, "");
    if (!url.pathname.endsWith("/")) url.pathname += "/";
    const root = url.href;
    if (!file || file === "index.html") return root;
    return new URL(String(file).replace(/^\/+/, ""), root).href;
  } catch {
    return "";
  }
}

/** Stable head block for one generated page. */
export function shareMetaTags({ title = "", description = "", siteName = "", url = "" } = {}) {
  const cleanTitle = shareMetaClean(title);
  const cleanDescription = shareMetaClean(description);
  const cleanSiteName = shareMetaClean(siteName);
  const cleanUrl = shareMetaUrl(url);
  const lines = [];
  if (cleanUrl) lines.push(`<link rel="canonical" href="${shareMetaEscape(cleanUrl)}">`);
  if (cleanTitle) lines.push(`<meta property="og:title" content="${shareMetaEscape(cleanTitle)}">`);
  if (cleanDescription) lines.push(`<meta property="og:description" content="${shareMetaEscape(cleanDescription)}">`);
  lines.push(`<meta property="og:type" content="website">`);
  if (cleanSiteName) lines.push(`<meta property="og:site_name" content="${shareMetaEscape(cleanSiteName)}">`);
  if (cleanUrl) lines.push(`<meta property="og:url" content="${shareMetaEscape(cleanUrl)}">`);
  lines.push(`<meta name="twitter:card" content="summary">`);
  if (cleanTitle) lines.push(`<meta name="twitter:title" content="${shareMetaEscape(cleanTitle)}">`);
  if (cleanDescription) lines.push(`<meta name="twitter:description" content="${shareMetaEscape(cleanDescription)}">`);
  return lines.join("\n");
}

function shareMetaAttr(tag, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>]+))`, "i").exec(tag);
  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : "";
}

function shareMetaKey(tag) {
  const property = shareMetaAttr(tag, "property").toLowerCase();
  return property || shareMetaAttr(tag, "name").toLowerCase();
}

/** Read one existing share meta value, decoded, from a head. */
export function shareMetaValue(html, key) {
  const wanted = String(key || "").toLowerCase();
  for (const tag of String(html ?? "").match(/<meta\b[^>]*>/gi) || []) {
    if (shareMetaKey(tag) === wanted) return shareMetaDecode(shareMetaAttr(tag, "content"));
  }
  return "";
}

/**
 * Replace the share tags this helper owns, so a page never carries duplicates.
 * Existing og:image and twitter:image tags are left exactly as they are.
 */
export function shareMetaApply(html, data = {}) {
  let next = String(html ?? "");
  next = next.replace(/[ \t]*<meta\b[^>]*>[ \t]*\r?\n?/gi, (tag) => {
    const key = shareMetaKey(tag);
    return SHARE_META_KEYS.has(key) ? "" : tag;
  });
  next = next.replace(/[ \t]*<link\b[^>]*>[ \t]*\r?\n?/gi, (tag) => {
    const rel = shareMetaAttr(tag, "rel").toLowerCase();
    return rel === "canonical" ? "" : tag;
  });
  const block = shareMetaTags(data);
  if (!block) return next;
  if (/<\/head>/i.test(next)) return next.replace(/<\/head>/i, `${block}\n</head>`);
  return next;
}
