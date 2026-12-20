// Uplift — small, safe detail answer for the bot's ?details=1 request.
// Only the four named fields leave the server. Never put the brief, the legal
// details or a key in this object.

export function wantsDetails(source) {
  let url = null;
  if (source && typeof source.url === "string") {
    try {
      url = new URL(source.url);
    } catch {
      return false;
    }
  } else if (source && typeof source.searchParams?.get === "function") {
    url = source;
  } else if (typeof source === "string") {
    try {
      url = new URL(source);
    } catch {
      return false;
    }
  }
  if (!url) return false;
  const value = url.searchParams.get("details");
  return value !== null && value !== "0" && value !== "false";
}

export function rhythmPhrase(rhythm, language = "en") {
  const lang = String(language || "").toLowerCase().startsWith("de") ? "de" : "en";
  const report = rhythm && typeof rhythm === "object"
    ? (rhythm.report && typeof rhythm.report === "object" ? rhythm.report : rhythm)
    : null;
  if (!report) return "";
  const candidates = lang === "de"
    ? [report.de, report.plainDe, report.plain, report.en]
    : [report.en, report.plain, report.plainEn, report.de];
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function legalLinksInHtml(html) {
  const text = String(html || "");
  const link = (pattern) => new RegExp(`href\\s*=\\s*["'][^"']*(?:${pattern})[^"']*["']`, "i").test(text);
  return link("impressum\\.html|impressum|imprint\\.html|imprint")
    && link("datenschutz\\.html|datenschutz|privacy\\.html|privacy");
}

export function hasLegalPages(source) {
  if (typeof source === "string") return legalLinksInHtml(source);
  if (!source || typeof source !== "object") return false;
  const has = (name) => typeof source[name] === "string" && source[name].trim().length > 0;
  return has("impressum.html") && has("datenschutz.html");
}

export function thirdPartyReplaced(report) {
  const list = Array.isArray(report)
    ? report
    : Array.isArray(report?.actions)
      ? report.actions
      : Array.isArray(report?.findings)
        ? report.findings
        : [];
  return list.some((item) => item && (item.action === "replaced" || item.action === "removed"));
}

export function siteDetails({ files = null, html = "", rhythm = null, language = "en", thirdParty = null, searchPack = false } = {}) {
  const legalPages = files && typeof files === "object" ? hasLegalPages(files) : hasLegalPages(html);
  return {
    rhythmPhrase: rhythmPhrase(rhythm, language),
    legalPages,
    searchPack: searchPack === true,
    thirdPartyReplaced: thirdPartyReplaced(thirdParty),
  };
}
