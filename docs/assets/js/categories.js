// Uplift — the five kinds of business. One list drives the pages, the chips,
// the wall examples and the look the check starts with.
//
// A category only claims a real wall page when the host or the title carries a
// word for that kind. Nothing is invented; a kind with no page says so.

export const CATEGORIES = [
  {
    slug: "gastronomie",
    style: "solar",
    words:
      /b(a|ä|ae)ck|bakery|bread|cafe|café|coffee|restaurant|pizza|imbiss|food|kitchen|koch|bar\b|brau|winery|wein|delikat|feinkost|chocolate|schokolade/,
  },
  {
    slug: "handwerk",
    style: "chrome",
    words:
      /elektro|electric|plumb|install|handwerk|craft|repair|service|reinigung|clean|dach|maler|schrein|tischler|bau\b|druckerei|print|metall|schloss|sanitär|heizung/,
  },
  {
    slug: "friseur",
    style: "aurora",
    words: /friseur|salon|hairdress|barber|hair\b|beauty|kosmetik|nagel|nail/,
  },
  {
    slug: "praxis",
    style: "liquidaurora",
    words:
      /arzt|doctor|zahn|dental|physio|praxis|therap|medical|gesundheit|health|optik|apotheke|pharmacy/,
  },
  {
    slug: "shop",
    style: "prism",
    words:
      /shop|store|laden|boutique|mode|fashion|blume|flower|buch|book|markt|market|keramik|möbel|schmuck|jewel|hof\b|sport|bike/,
  },
];

export const CATEGORY_SLUGS = CATEGORIES.map((category) => category.slug);
const STORE_KEY = "uplift:for";

export function categoryBySlug(value) {
  const clean = String(value || "").toLowerCase().trim();
  return CATEGORIES.find((category) => category.slug === clean) || null;
}

export function categoryStyle(slug) {
  return categoryBySlug(slug)?.style || "";
}

/** The kind of a wall page, read from the same facts the wall shows. */
export function categoryForSite(site) {
  const host = String(site?.host || "");
  const title = String(site?.title || "");
  if (!host && !title) return "";
  const haystack = `${host} ${title}`.toLowerCase();
  for (const category of CATEGORIES) {
    if (category.words.test(haystack)) return category.slug;
  }
  return "";
}

/** Up to `limit` real wall pages of one kind, newest first, one per host. */
export function examplesFor(sites, slug, limit = 3) {
  if (!categoryBySlug(slug) || !Array.isArray(sites)) return [];
  const seen = new Set();
  const timeOf = (site) => {
    const value = Date.parse(site?.when);
    return Number.isFinite(value) ? value : 0;
  };
  return sites
    .filter((site) => site && typeof site.host === "string" && site.host.length > 0)
    .filter((site) => categoryForSite(site) === slug)
    .sort((a, b) => timeOf(b) - timeOf(a))
    .filter((site) => {
      const host = site.host.toLowerCase();
      if (seen.has(host)) return false;
      seen.add(host);
      return true;
    })
    .slice(0, limit);
}

/** The category from an address, if it is one of the five. */
export function categoryFromSearch(search) {
  try {
    return categoryBySlug(new URLSearchParams(search).get("for"))?.slug || "";
  } catch {
    return "";
  }
}

/** A remembered category for this browser tab, if it is one of the five. */
export function storedCategory(storage = safeStorage()) {
  try {
    return categoryBySlug(storage?.getItem(STORE_KEY))?.slug || "";
  } catch {
    return "";
  }
}

export function rememberCategory(slug, storage = safeStorage()) {
  const category = categoryBySlug(slug);
  if (!category) return "";
  try {
    storage?.setItem(STORE_KEY, category.slug);
  } catch {
    /* private mode */
  }
  return category.slug;
}

/** Add the category to the result address, after the site address. */
export function withCategory(hash, slug) {
  const raw = String(hash || "").replace(/^#/, "");
  const params = new URLSearchParams(raw);
  const category = categoryBySlug(slug);
  if (category) params.set("for", category.slug);
  return params.toString();
}

function safeStorage() {
  try {
    return globalThis.sessionStorage;
  } catch {
    return null;
  }
}
