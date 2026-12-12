// Uplift — keep every working part of the old page.
// Read the old page for the parts a visitor can use, then prove the new page
// has the same parts. A part the builder cannot rebuild is a failure, not a
// silent drop.

const FEATURE_LABELS = {
  contact: "contact links",
  prices: "prices",
  shop: "shop",
  bookings: "bookings",
  hours: "opening hours",
  gallery: "gallery",
  player: "play button or player",
  blog: "blog or news",
  settings: "settings",
  menu: "menu",
  tabs: "tabs",
  form: "form",
  filters: "filters",
  search: "search",
  external: "external link",
  list: "list",
};

function has(html, pattern) {
  return pattern.test(String(html ?? ""));
}

function featureCount(html, pattern) {
  return (String(html ?? "").match(pattern) || []).length;
}

function featureHost(value) {
  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function externalLinks(html, base) {
  const host = featureHost(base);
  if (!host) return 0;
  let found = 0;
  for (const match of String(html ?? "").matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["']/gi)) {
    const href = match[1];
    if (!/^https?:\/\//i.test(href)) continue;
    const target = featureHost(href);
    if (target && target !== host) found += 1;
  }
  return found;
}

/** Every working part on the old page, with a short proof. */
export function detectFeatures(html, base = "") {
  const source = String(html ?? "");
  const found = [];
  const add = (kind, evidence, amount = 1) => {
    if (!found.some((item) => item.kind === kind)) found.push({ kind, label: FEATURE_LABELS[kind] || kind, evidence, count: amount });
  };

  if (has(source, /href\s*=\s*["'](?:tel|mailto):/i)) add("contact", "tel: or mailto: link");
  if (has(source, /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i)) add("prices", "price with a currency");
  if (has(source, /\b(?:shop|warenkorb|cart|basket|buy|kaufen|produkt|product)\b/i) && has(source, /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i)) add("shop", "shop words and a price");
  if (has(source, /\b(?:book|booking|termin|reserv|appointment|reserve|buchen)\b/i)) add("bookings", "booking word");
  if (has(source, /\b(?:mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i) && has(source, /\b\d{1,2}[:.]\d{2}\b/)) add("hours", "day and time");
  if (featureCount(source, /<img\b/gi) >= 2 || has(source, /class\s*=\s*["'][^"']*(?:gallery|slider|carousel|lightbox)/i)) add("gallery", "two pictures or a gallery");
  if (has(source, /<(?:audio|video)\b/i) || has(source, /class\s*=\s*["'][^"']*play|aria-label\s*=\s*["'][^"']*play/i) || has(source, /youtube|vimeo|spotify|soundcloud/i)) add("player", "audio, video or a play control");
  if (has(source, /\b(?:blog|news|artikel|beitrag|article|post)\b/i)) add("blog", "blog or news word");
  if (has(source, /\b(?:settings|einstellungen|preferences|style-switch|theme|dark mode|contrast)\b/i)) add("settings", "settings control");
  if (has(source, /<nav\b/i) && featureCount(source, /<a\b/gi) >= 2) add("menu", "nav with links");
  if (has(source, /role\s*=\s*["']tab|class\s*=\s*["'][^"']*\btabs?\b/i)) add("tabs", "tab control");
  if (has(source, /<form\b/i)) add("form", "form element");
  if (has(source, /\b(?:filter|sort|sortieren|filtern)\b/i) && has(source, /<(?:select|input)\b/i)) add("filters", "filter control");
  if (has(source, /type\s*=\s*["']search|role\s*=\s*["']search/i)) add("search", "search field");
  if (externalLinks(source, base) > 0) add("external", "link to another site", externalLinks(source, base));
  if (featureCount(source, /<li\b/gi) >= 3) add("list", "list with three or more items", featureCount(source, /<li\b/gi));

  return found;
}

/** The parts a page object can prove without the original HTML. */
export function featuresFromPage(page = {}) {
  const found = [];
  const add = (kind) => {
    if (!found.some((item) => item.kind === kind)) found.push({ kind, label: FEATURE_LABELS[kind] || kind, evidence: "from the page", count: 1 });
  };
  if ((page.links || []).some((link) => /^(tel|mailto):/i.test(link.href))) add("contact");
  if ((page.fields || []).length) add("form");
  if ((page.images || []).length >= 2) add("gallery");
  if ((page.links || []).length >= 2) add("menu");
  if ((page.media || []).length) add("player");
  if ((page.paragraphs || []).some((text) => /(?:€|eur\b|chf\b|\$|£)\s*\d/i.test(text))) add("prices");
  if ((page.paragraphs || []).some((text) => /\b(?:mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun)\b/i.test(text) && /\b\d{1,2}[:.]\d{2}\b/.test(text))) add("hours");
  return found;
}

/** Prove the new page still has each old part, and say how. */
export function verifyFeatures(features, html) {
  const source = String(html ?? "");
  const checks = (features || []).map((feature) => {
    const kind = typeof feature === "string" ? feature : feature.kind;
    let ok = false;
    let proof = "";
    if (kind === "contact") { ok = /href\s*=\s*["'](?:tel|mailto):/i.test(source); proof = "tel: or mailto: link"; }
    else if (kind === "prices") { ok = /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i.test(source); proof = "price with a currency"; }
    else if (kind === "shop") { ok = /data-shop|class\s*=\s*["'][^"']*shop/i.test(source) && /data-add/i.test(source) && /data-cart/i.test(source) && /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i.test(source); proof = "shop cards with prices and a working cart"; }
    else if (kind === "bookings") { ok = /data-book|href\s*=\s*["'][^"']*(?:book|termin|reserv)/i.test(source); proof = "booking action"; }
    else if (kind === "hours") { ok = /\b(?:mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(source) && /\b\d{1,2}[:.]\d{2}\b/.test(source); proof = "day and time"; }
    else if (kind === "gallery") { ok = /data-gallery-slider|class\s*=\s*["'][^"']*gallery/i.test(source) || featureCount(source, /<img\b/gi) >= 2; proof = /data-gallery-slider/.test(source) ? "gallery slider with previous and next" : "gallery or two pictures"; }
    else if (kind === "player") { ok = /<(?:audio|video)\b[^>]*controls|data-player/i.test(source); proof = "native player or play control"; }
    else if (kind === "blog") { ok = /data-blog|class\s*=\s*["'][^"']*blog/i.test(source); proof = "news cards"; }
    else if (kind === "settings") { ok = /data-settings|data-style-switch/i.test(source); proof = "settings or style switch"; }
    else if (kind === "menu") { ok = /<nav\b/i.test(source); proof = "nav"; }
    else if (kind === "tabs") { ok = /data-tabs|role\s*=\s*["']tab/i.test(source); proof = "tab control"; }
    else if (kind === "form") { ok = /<form\b/i.test(source); proof = "form"; }
    else if (kind === "filters") { ok = /data-filter/i.test(source); proof = "filter control"; }
    else if (kind === "search") { ok = /type\s*=\s*["']search|data-filter/i.test(source); proof = "search field"; }
    else if (kind === "external") { ok = /href\s*=\s*["']https?:\/\//i.test(source); proof = "external link"; }
    else if (kind === "list") { ok = /<(?:ul|ol)\b/i.test(source); proof = "list"; }
    return { kind, label: FEATURE_LABELS[kind] || kind, ok, proof };
  });
  const kept = checks.filter((check) => check.ok).length;
  return { total: checks.length, kept, checks, ok: kept === checks.length };
}
