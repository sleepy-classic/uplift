// Uplift — the search pack for every published customer site.
// One place writes sitemap.xml, robots.txt, a real 404 page in the site's
// design, canonical and og:url tags, 120–155 character descriptions from the
// brief facts, and honest LocalBusiness structured data. Nothing here invents
// an address, a phone number, opening hours, a price range or a page.
import { parseBrief } from "./build.js";
import { shareMetaApply, shareMetaEscape, shareMetaUrl, shareMetaValue } from "./meta.js";
import { localBusinessJsonLd } from "./schema.js";

export const SEARCH_PACK_VERSION = "1.0.0";

const PAGE_ORDER = [
  "index.html",
  "services.html",
  "about.html",
  "contact.html",
  "impressum.html",
  "datenschutz.html",
  "accessibility.html",
];

const PAGE_KEYS = {
  "index.html": "home",
  "services.html": "services",
  "about.html": "about",
  "contact.html": "contact",
  "impressum.html": "impressum",
  "datenschutz.html": "datenschutz",
  "accessibility.html": "accessibility",
  "404.html": "notFound",
};

const WORDS = {
  en: {
    title404: "Page not found",
    heading404: "This page is not here",
    lede404: "The link may be old, or the page moved. Go back to the start and find what you need.",
    home404: "Back to home",
    skip404: "Skip to content",
    fallbackBusiness: "this business",
    tails: {
      home: "All key details, opening times and contact details on one page.",
      services: "Services and offer at a glance, with clear information and direct contact.",
      about: "How the business works, what matters and how to get in touch.",
      contact: "Opening hours, address and direct contact details on one page.",
      impressum: "Legal notice and provider details for this website.",
      datenschutz: "Privacy notice explaining how this website handles personal data.",
      accessibility: "Accessibility statement: what this site offers and how to reach us.",
      notFound: "This page could not be found. Return to the home page.",
      page: "Clear information and direct contact on this website.",
    },
    pads: ["Clear details and direct contact.", "All key points on one page.", "A calm page with clear structure.", "Clear details."],
  },
  de: {
    title404: "Seite nicht gefunden",
    heading404: "Diese Seite gibt es nicht",
    lede404: "Der Link ist vielleicht alt, oder die Seite ist umgezogen. Gehen Sie zurück zur Startseite und finden Sie, was Sie suchen.",
    home404: "Zur Startseite",
    skip404: "Zum Inhalt springen",
    fallbackBusiness: "dieser Betrieb",
    tails: {
      home: "Alle wichtigen Angaben, Zeiten und Kontaktdaten auf einer Seite.",
      services: "Angebot und Leistungen im Überblick, klar beschrieben und direkt erreichbar.",
      about: "Wie der Betrieb arbeitet, was wichtig ist und wie Sie uns erreichen.",
      contact: "Öffnungszeiten, Adresse und direkte Kontaktdaten auf einer Seite.",
      impressum: "Impressum und Anbieterangaben für diese Website.",
      datenschutz: "Datenschutzhinweis: So geht diese Website mit personenbezogenen Daten um.",
      accessibility: "Erklärung zur Barrierefreiheit: Was diese Seite bietet und wie Sie uns erreichen.",
      notFound: "Diese Seite konnte nicht gefunden werden. Gehen Sie zurück zur Startseite.",
      page: "Klare Informationen und direkter Kontakt auf dieser Website.",
    },
    pads: ["Klare Angaben und direkter Kontakt.", "Alle wichtigen Punkte auf einer Seite.", "Eine ruhige Seite mit klarer Struktur.", "Klare Angaben."],
  },
};

function cleanSearch(value) {
  return String(value ?? "").replace(/[\u00a0\s]+/g, " ").trim();
}

function capSearch(value) {
  const text = cleanSearch(value);
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}

function escapeSearchHtml(value) {
  return shareMetaEscape(value);
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cleanAddress(value) {
  const absolute = shareMetaUrl(value);
  return absolute ? absolute.replace(/\/+$/, "") : "";
}

function pageKeyFor(file) {
  return PAGE_KEYS[file] || "page";
}

/** Offerings from the brief with addresses, phone numbers and type words removed. */
export function briefOffers(briefInfo = {}) {
  const typeWords = /^(?:a|an|the|ein|eine|einen|der|die|das)?\s*(?:law firm|gym|fitness studio|bakery|bäckerei|baeckerei|cafe|café|restaurant|shop|laden|studio|service|business|betrieb|anwaltskanzlei|rechtsanwaltskanzlei|fitnessstudio)\b/i;
  const category = cleanSearch(briefInfo.categoryLabel).toLowerCase();
  const name = cleanSearch(briefInfo.name).toLowerCase();
  const city = cleanSearch(briefInfo.city).toLowerCase();
  const offers = (Array.isArray(briefInfo.offerings) ? briefInfo.offerings : [])
    .map((item) => cleanSearch(item))
    .filter((item) => {
      if (!item || item.length < 2) return false;
      if (/@|\b(?:phone|telefon|tel\.?|fax|email|e-mail)\b/i.test(item)) return false;
      if (/\d{4,}/.test(item)) return false;
      if (/(?:straße|str\.|weg|platz|gasse|allee)/i.test(item)) return false;
      if (/^(?:no|not|keine?|ohne)\b/i.test(item)) return false;
      if (/\b(?:vorbestell|pre[- ]?order|reservier|reserve|pick[- ]?up|abhol)/i.test(item)) return false;
      if (typeWords.test(item)) return false;
      const lower = item.toLowerCase();
      if (lower === category || lower === name || (city && lower === city)) return false;
      return true;
    });
  if (offers.length) return offers.slice(0, 3);
  const fallback = cleanSearch(briefInfo.categoryOffer);
  return fallback ? [fallback] : [];
}

function cutWords(text, max) {
  const source = cleanSearch(text);
  if (source.length <= max) return source;
  let cut = source.slice(0, max);
  cut = cut.replace(/\s+\S*$/, "").replace(/[\s,;:–—-]+$/, "");
  if (!cut) cut = source.slice(0, max).trim();
  return cut;
}

function fitDescription(base, tail, lang) {
  const w = WORDS[lang] || WORDS.en;
  const safeTail = cleanSearch(tail) || w.tails.page;
  const maxBase = Math.max(32, 155 - safeTail.length - (base ? 2 : 0));
  let fact = cutWords(base, maxBase);
  let text = fact ? `${fact}${/[.!?]$/.test(fact) ? "" : "."} ${safeTail}` : safeTail;
  if (text.length > 155) text = cutWords(text, 155);
  for (const sentence of w.pads) {
    if (text.length >= 120) break;
    if (text.length + 1 + sentence.length <= 155) text += ` ${sentence}`;
  }
  if (text.length > 155) text = cutWords(text, 155);
  return text;
}

/** Build a 120–155 character description for one page from the brief facts. */
export function searchDescription(briefInfo = null, pageKey = "page", lang = "en", fallback = "") {
  const selected = briefInfo?.lang === "de" || lang === "de" ? "de" : "en";
  const w = WORDS[selected];
  const tail = w.tails[pageKey] || w.tails.page;
  if (!briefInfo) {
    const base = cleanSearch(fallback) || (selected === "de" ? "Diese Website bietet klare Informationen." : "This website offers clear information.");
    return fitDescription(base, tail, selected);
  }
  const offers = briefOffers(briefInfo);
  const place = cleanSearch(briefInfo.city);
  const lead = places(offers.length ? offers.join(", ") : "", place);
  const details = [];
  if (briefInfo.hours) details.push(selected === "de" ? `geöffnet ${briefInfo.hours}` : `open ${briefInfo.hours}`);
  if (briefInfo.address) details.push(selected === "de" ? `Adresse ${briefInfo.address}` : `address ${briefInfo.address}`);
  if (briefInfo.phone) details.push(selected === "de" ? `Telefon ${briefInfo.phone}` : `phone ${briefInfo.phone}`);
  if (briefInfo.preorders) details.push(selected === "de" ? "Vorbestellungen möglich" : "pre-orders welcome");
  if (briefInfo.email) details.push(selected === "de" ? `E-Mail ${briefInfo.email}` : `email ${briefInfo.email}`);
  const chunks = [lead, ...details].filter(Boolean);
  // Fit only the facts that leave room for the page sentence.
  const maxFacts = Math.max(32, 155 - tail.length - 1);
  let base = "";
  for (const chunk of chunks) {
    const next = base ? `${base}, ${chunk}` : chunk;
    if (next.length <= maxFacts) base = next;
    else if (!base) base = cutWords(chunk, maxFacts);
  }
  if (!base) base = capSearch(offers[0] || (selected === "de" ? "Klare Informationen" : "Clear information"));
  return fitDescription(capSearch(base), tail, selected);
}

function places(offerText, city) {
  const text = cleanSearch(offerText);
  const place = cleanSearch(city);
  if (!text) return "";
  return place ? `${text} in ${place}` : text;
}

function titleOf(html) {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(String(html || ""));
  return cleanSearch(match?.[1] || "");
}

function setDescription(html, description) {
  let next = String(html || "");
  const tag = `<meta name="description" content="${escapeSearchHtml(description)}">`;
  next = next.replace(/[ \t]*<meta\b[^>]*\bname=["']description["'][^>]*>[ \t]*\r?\n?/gi, "");
  if (/<\/head>/i.test(next)) return next.replace(/<\/head>/i, `${tag}\n</head>`);
  return next;
}

function ensureBase(html, base) {
  let next = String(html || "");
  const tag = `<base href="${escapeSearchHtml(base)}">`;
  if (/<base\b[^>]*>/i.test(next)) return next.replace(/<base\b[^>]*>/i, tag);
  if (/<head(\s[^>]*)?>/i.test(next)) return next.replace(/<head(\s[^>]*)?>/i, (match) => `${match}${tag}`);
  return next;
}

function removeLocalBusiness(html) {
  return String(html || "").replace(
    /[ \t]*<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>[ \t]*\r?\n?/gi,
    (block, body) => {
      try {
        const data = JSON.parse(body);
        const type = data?.["@type"];
        const local = Array.isArray(type) ? type.includes("LocalBusiness") : type === "LocalBusiness";
        return local ? "" : block;
      } catch {
        return block;
      }
    },
  );
}

function applyLocalBusiness(html, { briefInfo, address }) {
  if (!briefInfo) return String(html || "");
  const name = cleanSearch(briefInfo.name);
  if (!name) return String(html || "");
  const schema = localBusinessJsonLd({
    name,
    address: briefInfo.address || "",
    telephone: briefInfo.phone || "",
    openingHours: briefInfo.hours || "",
    url: `${address}/`,
  });
  if (!schema) return String(html || "");
  const next = removeLocalBusiness(html);
  if (/<\/head>/i.test(next)) return next.replace(/<\/head>/i, `${schema}\n</head>`);
  return `${schema}${next}`;
}

function extractParts(indexHtml) {
  const source = String(indexHtml || "");
  const opening = /<html\b[^>]*>/i.exec(source)?.[0] || "";
  let header = /<header\b[\s\S]*?<\/header>/i.exec(source)?.[0] || "";
  let footer = /<footer\b[\s\S]*?<\/footer>/i.exec(source)?.[0] || "";
  header = header.replace(/\saria-current=["']page["']/gi, "");
  footer = footer.replace(/\saria-current=["']page["']/gi, "");
  const styles = [
    ...(source.match(/<link\b[^>]*rel=["'](?:icon|apple-touch-icon)["'][^>]*>/gi) || []),
    ...(source.match(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi) || []),
    ...(source.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi) || []),
  ].join("\n");
  return { opening, header, footer, styles };
}

function htmlLangOf(html, fallback = "en") {
  const match = /<html\b[^>]*\blang=["']([^"']+)["']/i.exec(String(html || ""));
  return String(match?.[1] || fallback).toLowerCase().startsWith("de") ? "de" : "en";
}

function nameFromHtml(html, title, lang) {
  const brand = /<a\b[^>]*class=["'][^"']*site-brand[^"']*["'][^>]*>([\s\S]*?)<\/a>/i.exec(String(html || ""));
  if (brand) {
    const text = cleanSearch(brand[1].replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&"));
    if (text) return text;
  }
  const heading = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(String(html || ""));
  if (heading) {
    const text = cleanSearch(heading[1].replace(/<[^>]*>/g, " "));
    if (text) return text.slice(0, 80);
  }
  return cleanSearch(title) || (lang === "de" ? "Website" : "Website");
}

export function buildNotFoundPage({ indexHtml = "", lang = "en", address = "", description = "", businessName = "" } = {}) {
  const selected = lang === "de" ? "de" : "en";
  const w = WORDS[selected];
  const { opening, header, footer, styles } = extractParts(indexHtml);
  const htmlOpen = opening && /\blang=/i.test(opening)
    ? opening
    : opening
      ? opening.replace(/<html\b/i, `<html lang="${selected}"`)
      : `<html lang="${selected}">`;
  const title = titleOf(indexHtml);
  const name = cleanSearch(businessName) || nameFromHtml(indexHtml, title, selected);
  const fallbackHeader = `<header class="site-header"><div class="shell header-inner"><a class="site-brand" href="index.html"><span class="brand-mark" aria-hidden="true"></span><span>${escapeSearchHtml(name)}</span></a></div></header>`;
  const fallbackFooter = `<footer class="site-footer"><div class="shell footer-inner"><p>${escapeSearchHtml(name)}</p><nav aria-label="${selected === "de" ? "Rechtliches" : "Legal"}"><a href="impressum.html">${selected === "de" ? "Impressum" : "Legal notice"}</a><a href="datenschutz.html">${selected === "de" ? "Datenschutz" : "Privacy"}</a></nav></div></footer>`;
  return `<!doctype html>
${htmlOpen}
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeSearchHtml(w.title404)} — ${escapeSearchHtml(name)}</title>
<meta name="description" content="${escapeSearchHtml(description)}">
<meta name="robots" content="noindex, follow">
<base href="${escapeSearchHtml(`${address}/`)}">
${styles || `<link rel="stylesheet" href="assets/style.css">`}
</head>
<body class="page-404">
<a class="skip" href="#main">${escapeSearchHtml(w.skip404)}</a>
${header || fallbackHeader}
<main id="main">
<section class="page-intro shell surface-a">
<p class="eyebrow">404</p>
<h1>${escapeSearchHtml(w.heading404)}</h1>
<p class="lede">${escapeSearchHtml(w.lede404)}</p>
<div class="actions"><a class="text-link" href="index.html">${escapeSearchHtml(w.home404)} →</a></div>
</section>
</main>
${footer || fallbackFooter}
</body>
</html>
`;
}

function orderedHtmlFiles(files) {
  const names = Object.keys(files).filter((file) => /\.html?$/i.test(file) && typeof files[file] === "string");
  return [...new Set([
    ...PAGE_ORDER.filter((file) => names.includes(file)),
    ...names.filter((file) => !PAGE_ORDER.includes(file)).sort(),
  ])];
}

function buildSitemap(address, pages, lastmod) {
  const urls = pages.map((file) => {
    const loc = file === "index.html" ? `${address}/` : `${address}/${file}`;
    return `<url><loc>${escapeXml(loc)}</loc><lastmod>${escapeXml(lastmod)}</lastmod></url>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/**
 * Write the whole search pack next to the site pages.
 * Returns { files, pack }. pack.written is true only when the files were made.
 */
export function applySearchPack(inputFiles = {}, options = {}) {
  const source = inputFiles && typeof inputFiles === "object" ? inputFiles : {};
  const address = cleanAddress(options.address);
  const hasHome = typeof source["index.html"] === "string" && source["index.html"].trim().length > 0;
  if (!address || !hasHome) {
    return {
      files: { ...source },
      pack: { written: false, version: SEARCH_PACK_VERSION, files: [], pages: [], address, lastmod: "" },
    };
  }
  const briefText = cleanSearch(options.brief);
  const briefInfo = options.briefInfo || (briefText ? parseBrief(briefText, options.language || "en") : null);
  const language = briefInfo?.lang === "de" || options.language === "de" || htmlLangOf(source["index.html"]) === "de" ? "de" : "en";
  const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(String(options.lastmod || ""))
    ? String(options.lastmod)
    : new Date().toISOString().slice(0, 10);
  const title = cleanSearch(options.title) || titleOf(source["index.html"]) || briefInfo?.name || "Uplift site";
  const siteName = cleanSearch(options.siteName) || briefInfo?.name || shareMetaValue(source["index.html"], "og:site_name") || title;
  const out = { ...source };
  const description404 = searchDescription(briefInfo, "notFound", language, options.description || "");
  out["404.html"] = buildNotFoundPage({
    indexHtml: source["index.html"],
    lang: language,
    address,
    description: description404,
    businessName: siteName,
  });

  for (const file of orderedHtmlFiles(out)) {
    const pageKey = pageKeyFor(file);
    const fallback = pageKey === "notFound" ? description404 : (options.description || "");
    const description = searchDescription(briefInfo, pageKey, language, fallback);
    const url = file === "index.html" ? `${address}/` : `${address}/${file}`;
    const pageTitle = file === "index.html" ? title : (titleOf(out[file]) || title);
    let html = setDescription(out[file], description);
    html = shareMetaApply(html, { title: pageTitle, description, siteName, url });
    html = ensureBase(html, `${address}/`);
    if (file === "index.html") html = applyLocalBusiness(html, { briefInfo, address });
    out[file] = html;
  }

  const pages = orderedHtmlFiles(out).filter((file) => file !== "404.html");
  out["sitemap.xml"] = buildSitemap(address, pages, lastmod);
  out["robots.txt"] = `User-agent: *\nAllow: /\nSitemap: ${address}/sitemap.xml\n`;
  return {
    files: out,
    pack: {
      written: true,
      version: SEARCH_PACK_VERSION,
      language,
      address,
      lastmod,
      pages,
      files: ["sitemap.xml", "robots.txt", "404.html"],
    },
  };
}

export { htmlLangOf, titleOf };
