// Uplift — the wall list model. Pure functions so the page and the tests agree
// on a real row's group, the active chip and the order.

export const WALL_FILTERS = [
  { key: "gastronomy", label: "Gastronomy" },
  { key: "trade", label: "Trade" },
  { key: "hair", label: "Hair" },
  { key: "practice", label: "Practice" },
  { key: "shop", label: "Shop" },
];

export const WALL_SORTS = ["new", "best", "likes"];
export const WALL_EMPTY = "No pages on the wall yet.";
export const WALL_FILTERED_EMPTY = "No pages in this group yet.";
export const WALL_NO_LIKES = "No likes yet.";

const RULES = [
  {
    key: "hair",
    words: /friseur|friseuse|haar|hair|salon|barber|barbier|stylist|coiffeur|shave|bart\b/,
  },
  {
    key: "practice",
    words: /praxis|practice|arzt|ärztin|doctor|zahn|dental|physio|therap|psycho|kanzlei|legal|steuer|tax|optik|optometr|apothek|pharmacy/,
  },
  {
    key: "gastronomy",
    words: /b(a|ä)ck|bakery|bread|cafe|café|coffee|restaurant|pizza|imbiss|food|kitchen|koch|bar\b|brau|winery|wein|delikat|feinkost|chocolate|schokolade|eiscafe|gelato|bistro|taverne/,
  },
  {
    key: "trade",
    words: /elektro|electric|plumb|install|handwerk|craft|repair|service|reinigung|clean|druck|print|bau\b|dach|maler|schrein|tischler|metall|garten|landschaft|sanitär|heizung/,
  },
  {
    key: "shop",
    words: /shop|store|laden|boutique|mode|fashion|blume|flower|buch|book|markt|market|keramik|ceramic|möbel|furniture|schmuck|jewel|sport|bike|rad\b|hof\b|farm|feinkost/,
  },
];

function text(value) {
  return String(value ?? "").toLowerCase();
}

/** The saved industry wins when it names one of the five groups. */
export function categoryOf(site) {
  const saved = text(site?.industry).replace(/[^a-z0-9-]+/g, "-");
  const alias = {
    food: "gastronomy",
    gastronomy: "gastronomy",
    gastronomie: "gastronomy",
    service: "trade",
    handwerk: "trade",
    trade: "trade",
    friseur: "hair",
    hair: "hair",
    praxis: "practice",
    practice: "practice",
    shop: "shop",
    laden: "shop",
  }[saved];
  if (alias) return alias;

  const haystack = `${text(site?.host)} ${text(site?.title)}`;
  for (const rule of RULES) {
    if (rule.words.test(haystack)) return rule.key;
  }
  return "";
}

export function styleOf(site) {
  return text(site?.style || "brand").trim() || "brand";
}

export function styleLabel(key) {
  return text(key)
    .replace(/[-_]+/g, " ")
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase()) || "Brand";
}

export function filterSites(sites, filter = "all") {
  const list = Array.isArray(sites) ? sites : [];
  const value = String(filter || "all");
  if (value === "all") return list.slice();
  if (value.startsWith("style:")) {
    const style = value.slice(6);
    return list.filter((site) => styleOf(site) === style);
  }
  return list.filter((site) => categoryOf(site) === value);
}

function timeOf(site) {
  const value = new Date(site?.when).getTime();
  return Number.isNaN(value) ? 0 : value;
}

function likesOf(site) {
  const counts = site?.counts || {};
  return Number(counts.total) || 0;
}

export function sortSites(sites, sort = "new") {
  const list = Array.isArray(sites) ? sites.slice() : [];
  if (sort === "best") {
    return list.sort(
      (a, b) =>
        (Number(b?.scoreAfter) || 0) - (Number(a?.scoreAfter) || 0) ||
        timeOf(b) - timeOf(a),
    );
  }
  if (sort === "likes") {
    return list.sort((a, b) => likesOf(b) - likesOf(a) || timeOf(b) - timeOf(a));
  }
  return list.sort((a, b) => timeOf(b) - timeOf(a));
}

/** Read a link's filter and sort without trusting either value. */
export function stateFromSearch(search = "") {
  const params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
  const rawFilter = params.get("filter") || "all";
  const category = WALL_FILTERS.some((item) => item.key === rawFilter);
  const style = /^style:[a-z0-9_-]{1,40}$/i.test(rawFilter);
  const filter = rawFilter === "all" || category || style ? rawFilter : "all";
  const rawSort = params.get("sort") || "new";
  return {
    filter,
    sort: WALL_SORTS.includes(rawSort) ? rawSort : "new",
  };
}

/** Keep other query values (such as lang) and write a clean address. */
export function searchForState(search = "", state = {}) {
  const params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
  if (state.filter && state.filter !== "all") params.set("filter", state.filter);
  else params.delete("filter");
  if (state.sort && state.sort !== "new") params.set("sort", state.sort);
  else params.delete("sort");
  const value = params.toString();
  return value ? `?${value}` : "";
}

export function filterLabel(filter, styles = []) {
  if (!filter || filter === "all") return "All";
  if (filter.startsWith("style:")) {
    const key = filter.slice(6);
    return styles.includes(key) || key ? styleLabel(key) : "Style";
  }
  return WALL_FILTERS.find((item) => item.key === filter)?.label || "All";
}

export function emptyFor(total, shown) {
  if (Number(shown) > 0) return "";
  return Number(total) > 0 ? WALL_FILTERED_EMPTY : WALL_EMPTY;
}
