// Uplift — search rules. Pure: the page and the tests use the same matching,
// filters and address bar format. The list comes from a prebuilt index.

export const PAGE_SIZE = 20;
export const EMPTY_LINE = "Nothing matches that yet.";
export const BANDS = ["all", "high", "mid", "low"];
export const KINDS = ["all", "upgrade", "check"];

function text(value) {
  return String(value ?? "").trim().toLowerCase();
}

/** Case does not matter, and part of a word is enough. */
export function matchesSite(site, query) {
  const needle = text(query);
  if (!needle) return true;
  return [site?.host, site?.title, site?.styleName, site?.style].some((value) =>
    text(value).includes(needle),
  );
}

export function inBand(score, band) {
  const value = Number(score) || 0;
  if (band === "high") return value >= 80;
  if (band === "mid") return value >= 50 && value < 80;
  if (band === "low") return value < 50;
  return true;
}

function newestFirst(a, b) {
  const time = (site) => {
    const value = Date.parse(site?.when);
    return Number.isNaN(value) ? 0 : value;
  };
  return time(b) - time(a);
}

/** All filters together, then newest first. */
export function filterSites(sites, { q = "", style = "all", band = "all", kind = "all" } = {}) {
  return (Array.isArray(sites) ? sites : [])
    .filter((site) => site && site.host)
    .filter((site) => matchesSite(site, q))
    .filter((site) => style === "all" || String(site.style || "brand") === style)
    .filter((site) => inBand(site.score, band))
    .filter(
      (site) =>
        kind === "all" ||
        (kind === "upgrade" && site.tookUpgrade) ||
        (kind === "check" && !site.tookUpgrade),
    )
    .sort(newestFirst);
}

export function readSearch(search = "") {
  const params = new URLSearchParams(search);
  const band = params.get("band") || "all";
  const kind = params.get("kind") || "all";
  return {
    q: String(params.get("q") || "").trim(),
    style: String(params.get("style") || "all"),
    band: BANDS.includes(band) ? band : "all",
    kind: KINDS.includes(kind) ? kind : "all",
  };
}

/** The address bar keeps only real choices, so a link shows the same list. */
export function searchParamsFor(state) {
  const params = new URLSearchParams();
  if (state.q) params.set("q", String(state.q).trim());
  if (state.style && state.style !== "all") params.set("style", state.style);
  if (state.band && state.band !== "all") params.set("band", state.band);
  if (state.kind && state.kind !== "all") params.set("kind", state.kind);
  return params.toString();
}
