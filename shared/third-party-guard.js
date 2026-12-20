// Uplift — third-party guard.
// Runs inside the build before a site is saved. It scans generated HTML and CSS
// for anything that would load from a host that is not the site's own address.
// Map and video embeds are replaced with local, click-free versions. Anything
// that cannot be made safe stops the build and names the host.

export const OWN_HOSTS = ["uplift-nro00c.freebuff.site"];

export const PRIVACY_LINE = {
  en: "Fonts are served from this site. No map or video loads until you click.",
  de: "Schriften werden von dieser Seite geladen. Keine Karte und kein Video lädt, bevor Sie klicken.",
};

export const PLAIN_LINE = {
  en: "Nothing loads from another company.",
  de: "Nichts wird von einem anderen Unternehmen geladen.",
};

export class ThirdPartyError extends Error {
  constructor(host, detail = {}) {
    super(`This page loads ${host}, a server run by another company. Uplift stopped the build before anything was saved. Remove or replace that request.`);
    this.name = "ThirdPartyError";
    this.code = "THIRD_PARTY";
    this.host = host;
    this.file = detail.file || "";
    this.kind = detail.kind || "request";
  }
}

function escHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escXml(value) {
  return escHtml(value);
}

function decodeGuardEntities(value) {
  return String(value ?? "")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function ownHostList(options = {}) {
  const own = new Set(OWN_HOSTS.map((host) => host.toLowerCase()));
  for (const value of options.ownHosts || []) {
    const host = String(value || "").toLowerCase().trim();
    if (host) own.add(host);
  }
  if (options.url) {
    try {
      const parsed = new URL(String(options.url));
      if (parsed.hostname) own.add(parsed.hostname.toLowerCase());
    } catch {
      /* not a full URL */
    }
  }
  return own;
}

function isOwnHost(host, ownHosts) {
  const clean = String(host || "").toLowerCase().replace(/\.$/, "");
  if (!clean) return true;
  for (const own of ownHosts) {
    if (clean === own || clean.endsWith(`.${own}`)) return true;
  }
  return false;
}

// Returns the external host for a URL, or null when the URL is local, a data
// URI, a click-only scheme, or one of our own hosts.
export function hostOf(value, ownHosts = new Set(OWN_HOSTS)) {
  let raw = decodeGuardEntities(String(value ?? "").trim());
  if (!raw) return null;
  if (/^(?:#|data:|blob:|mailto:|tel:|sms:|javascript:)/i.test(raw)) return null;
  if (raw.startsWith("//")) raw = `https:${raw}`;
  if (!/^https?:\/\//i.test(raw)) return null;
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    if (!host || isOwnHost(host, ownHosts)) return null;
    return host;
  } catch {
    return null;
  }
}

function findHostsInText(text, ctx) {
  const hosts = [];
  const re = /(?:https?:)?\/\/[^\s"'()<>\\]+/gi;
  for (const match of String(text || "").matchAll(re)) {
    const value = match[0].replace(/[.,;]+$/, "");
    const host = hostOf(value, ctx.ownHosts);
    if (host) hosts.push(host);
  }
  return [...new Set(hosts)];
}

function parseAttrs(raw) {
  const attrs = {};
  const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of String(raw || "").matchAll(re)) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[name] = decodeGuardEntities(value);
  }
  return attrs;
}

function attrExternal(attrs, names, ctx) {
  for (const name of names) {
    const value = attrs[name];
    if (!value) continue;
    if (name === "srcset") {
      for (const entry of String(value).split(",")) {
        const candidate = entry.trim().split(/\s+/)[0];
        const host = hostOf(candidate, ctx.ownHosts);
        if (host) return { host, attr: name };
      }
    } else {
      const host = hostOf(value, ctx.ownHosts);
      if (host) return { host, attr: name };
    }
  }
  return null;
}

function addAction(ctx, host, kind, action, replacement = "") {
  if (!Array.isArray(ctx.actions)) return;
  ctx.actions.push({
    file: ctx.file || "",
    host,
    kind,
    action,
    ...(replacement ? { replacement } : {}),
  });
}

function sanitizeCss(css, ctx) {
  let out = String(css ?? "");

  // External @font-face: remove the whole rule; the page falls back to local
  // system fonts. Record the host that was removed.
  out = out.replace(/@font-face\s*\{[^}]*\}/gi, (block) => {
    const hosts = findHostsInText(block, ctx);
    if (!hosts.length) return block;
    for (const host of hosts) addAction(ctx, host, "font", "removed", "local fallback");
    return "";
  });

  // External @import: remove the statement.
  out = out.replace(/@import\s+[^;]+;/gi, (statement) => {
    const hosts = findHostsInText(statement, ctx);
    if (!hosts.length) return statement;
    for (const host of hosts) addAction(ctx, host, "import", "removed");
    return "";
  });

  // External url() in a declaration: replace with none and keep the rest of
  // the stylesheet intact.
  out = out.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (match, _quote, value) => {
    const host = hostOf(value, ctx.ownHosts);
    if (!host) return match;
    addAction(ctx, host, "css-url", "replaced", "none");
    return "none";
  });

  return out;
}

function sanitizeStyleAttr(tag, ctx) {
  return String(tag).replace(/\bstyle\s*=\s*("([^"]*)"|'([^']*)')/i, (match, quoted, double, single) => {
    const value = double ?? single ?? "";
    const cleaned = sanitizeCss(value, ctx);
    if (cleaned === value) return match;
    return `style=${quoted[0]}${cleaned}${quoted[0]}`;
  });
}

function isMapUrl(value) {
  const text = String(value || "").toLowerCase();
  if (!text) return false;
  if (/openstreetmap\.org\/.*embed|bing\.com\/maps|mapbox\.com\/.*map|maps\.apple\.com/.test(text)) return true;
  if (/google\.[a-z.]+\/maps/.test(text)) return true;
  if (/maps\.google\.[a-z.]+\//.test(text)) return true;
  if (/[?&](?:output=embed|q=).*/.test(text) && /google\.[a-z.]+\/maps/.test(text)) return true;
  return false;
}

function isVideoUrl(value) {
  const text = String(value || "").toLowerCase();
  return /youtube(?:-nocookie)?\.com\/embed|youtu\.be\/|youtube\.com\/watch|youtube\.com\/shorts|player\.vimeo\.com\/video|vimeo\.com\/video|vimeo\.com\/\d+/.test(text);
}

function mapQueryFromSrc(src, ctx) {
  try {
    const parsed = new URL(String(src), "https://example.invalid/");
    const query = parsed.searchParams.get("q")
      || parsed.searchParams.get("query")
      || parsed.searchParams.get("destination")
      || parsed.searchParams.get("ll")
      || parsed.searchParams.get("center")
      || parsed.searchParams.get("sll");
    if (query) return query;
  } catch {
    /* use fallback below */
  }
  return ctx.options?.mapQuery || ctx.options?.address || ctx.options?.city || ctx.options?.name || "";
}

function isGerman(ctx) {
  return (ctx.lang || ctx.options?.lang || "en").toLowerCase().startsWith("de");
}

function staticMapMarkup(query, ctx) {
  const de = isGerman(ctx);
  const label = String(query || (de ? "Karte" : "Map")).replace(/\s+/g, " ").trim();
  const href = label && query
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(label)}`
    : "https://www.google.com/maps";
  const alt = de
    ? `Statische Karte von ${query || "der Umgebung"}`
    : `Static map of ${query || "the area"}`;
  const caption = de ? "Statische Karte. Die Karte lädt erst, wenn Sie den Link öffnen." : "Static map. The map loads only when you open the link.";
  const linkLabel = de ? "Route öffnen" : "Open route";
  return `<figure class="static-embed static-embed--map" data-third-party-replaced="map"><img src="assets/static-map.svg" alt="${escHtml(alt)}" width="800" height="500" loading="lazy"><figcaption><span>${escHtml(caption)}</span><a href="${escHtml(href)}" target="_blank" rel="noopener noreferrer">${escHtml(linkLabel)}</a></figcaption></figure>`;
}

function videoInfo(src, ctx) {
  const text = String(src || "");
  let id = "";
  let list = "";
  let service = "YouTube";
  let host = "www.youtube.com";
  const watch = /(?:youtube\.com\/watch\?[^#]*\bv=|youtu\.be\/|youtube(?:-nocookie)?\.com\/embed\/|youtube\.com\/shorts\/)([\w-]{6,})/i.exec(text);
  if (watch) id = watch[1];
  try {
    const parsed = new URL(text, "https://example.invalid/");
    host = parsed.hostname.toLowerCase();
    if (/youtube/i.test(host)) service = "YouTube";
    if (/vimeo/i.test(host)) service = "Vimeo";
    if (!id && parsed.searchParams.get("list")) {
      list = parsed.searchParams.get("list");
      if (parsed.searchParams.get("listType") === "search") service = "YouTube";
    }
    if (!id && /vimeo/i.test(host)) {
      const vimeo = /\/video\/(\d+)|\/(\d+)/.exec(parsed.pathname);
      id = vimeo?.[1] || vimeo?.[2] || "";
    }
  } catch {
    /* keep defaults */
  }
  let watchHref = "https://www.youtube.com";
  if (service === "Vimeo") watchHref = id ? `https://vimeo.com/${encodeURIComponent(id)}` : "https://vimeo.com";
  else if (id) watchHref = `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
  else if (list) watchHref = `https://www.youtube.com/results?search_query=${encodeURIComponent(list)}`;
  const label = list || `${service} video`;
  return { host: hostOf(text, ctx.ownHosts) || host, service, id, list, label, watchHref };
}

function staticVideoMarkup(info, ctx) {
  const de = isGerman(ctx);
  const alt = de
    ? `Vorschaubild für das Video auf ${info.service}`
    : `Poster for the video on ${info.service}`;
  const caption = de ? "Das Video lädt erst nach Ihrem Klick." : "The video loads only after you click.";
  const linkLabel = de
    ? (info.service === "Vimeo" ? "Auf Vimeo ansehen" : "Auf YouTube ansehen")
    : (info.service === "Vimeo" ? "Watch on Vimeo" : "Watch on YouTube");
  return `<figure class="static-embed static-embed--video" data-third-party-replaced="video"><a class="static-embed__link" href="${escHtml(info.watchHref)}" target="_blank" rel="noopener noreferrer"><img src="assets/video-poster.svg" alt="${escHtml(alt)}" width="800" height="450" loading="lazy"></a><figcaption><span>${escHtml(caption)}</span><a href="${escHtml(info.watchHref)}" target="_blank" rel="noopener noreferrer">${escHtml(linkLabel)}</a></figcaption></figure>`;
}

function shouldKeepScriptType(type) {
  const value = String(type || "").toLowerCase().trim();
  if (!value || value === "module" || /javascript|ecmascript/.test(value)) return false;
  return true;
}

function sanitizeHtml(html, ctx) {
  const source = String(html ?? "");
  const tokenRe = /<(script|style|iframe|video|audio|object)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<![^>]*>|<[^>]+>/gi;
  let out = "";
  let last = 0;
  let mapReplacement = null;
  let videoReplacement = null;

  for (const match of source.matchAll(tokenRe)) {
    out += source.slice(last, match.index);
    const token = match[0];
    last = match.index + token.length;

    if (/^<!--/.test(token) || /^<!/.test(token)) {
      out += token;
      continue;
    }

    const tagMatch = /^<([a-zA-Z][\w:-]*)/.exec(token);
    const tag = tagMatch ? tagMatch[1].toLowerCase() : "";
    if (!tag) {
      out += token;
      continue;
    }

    const openEnd = token.indexOf(">");
    const opening = openEnd >= 0 ? token.slice(0, openEnd + 1) : token;
    const attrs = parseAttrs(opening.replace(/^<[^\s>]+/, "").replace(/\/?>$/, ""));

    if (tag === "script") {
      const srcHost = attrs.src ? hostOf(attrs.src, ctx.ownHosts) : null;
      if (srcHost) throw new ThirdPartyError(srcHost, { file: ctx.file, kind: "script" });
      const inner = token.replace(/^<script\b[^>]*>/i, "").replace(/<\/script>$/i, "");
      if (!attrs.src && !shouldKeepScriptType(attrs.type)) {
        const network = /\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|import\s*\()\b/i.test(inner);
        if (network) {
          const hosts = findHostsInText(inner, ctx);
          if (hosts.length) throw new ThirdPartyError(hosts[0], { file: ctx.file, kind: "inline-script" });
        }
      }
      out += token;
      continue;
    }

    if (tag === "style") {
      const inner = token.replace(/^<style\b[^>]*>/i, "").replace(/<\/style>$/i, "");
      const cleaned = sanitizeCss(inner, ctx);
      if (cleaned === inner) out += token;
      else out += `${opening}${cleaned}</style>`;
      continue;
    }

    if (tag === "iframe") {
      const src = attrs.src || "";
      const host = src ? hostOf(src, ctx.ownHosts) : null;
      if (!host) {
        out += sanitizeStyleAttr(token, ctx);
        continue;
      }
      if (isMapUrl(src)) {
        const query = mapQueryFromSrc(src, ctx);
        addAction(ctx, host, "map", "replaced", "static-map");
        mapReplacement = { query };
        out += staticMapMarkup(query, ctx);
        continue;
      }
      if (isVideoUrl(src)) {
        const info = videoInfo(src, ctx);
        addAction(ctx, host, "video", "replaced", "poster");
        videoReplacement = info;
        out += staticVideoMarkup(info, ctx);
        continue;
      }
      throw new ThirdPartyError(host, { file: ctx.file, kind: "iframe" });
    }

    if (tag === "video" || tag === "audio" || tag === "object") {
      const attrsExternal = attrExternal(attrs, ["src", "poster", "data", "srcset"], ctx);
      const tokenHosts = attrsExternal ? [attrsExternal.host] : findHostsInText(token, ctx);
      if (tokenHosts.length) {
        for (const host of tokenHosts) addAction(ctx, host, tag === "video" ? "video" : tag, "removed");
        continue;
      }
      out += sanitizeStyleAttr(token, ctx);
      continue;
    }

    if (tag === "link") {
      const rel = String(attrs.rel || "").toLowerCase();
      const href = attrs.href || "";
      const host = href ? hostOf(href, ctx.ownHosts) : null;
      if (!host) {
        out += sanitizeStyleAttr(token, ctx);
        continue;
      }
      if (rel.split(/\s+/).includes("stylesheet")) {
        throw new ThirdPartyError(host, { file: ctx.file, kind: "stylesheet" });
      }
      const loadRel = /(?:preload|prefetch|preconnect|dns-prefetch|modulepreload|icon|manifest|apple-touch-icon)/.test(rel);
      if (loadRel) {
        addAction(ctx, host, rel.includes("icon") ? "icon" : "preload", "removed");
        continue;
      }
      // Canonical/alternate links are metadata, not a request. Keep them.
      out += sanitizeStyleAttr(token, ctx);
      continue;
    }

    if (tag === "img") {
      const external = attrExternal(attrs, ["src", "srcset"], ctx);
      if (external) {
        addAction(ctx, external.host, "image", "removed");
        continue;
      }
      out += sanitizeStyleAttr(token, ctx);
      continue;
    }

    if (tag === "source" || tag === "track" || tag === "embed") {
      const external = attrExternal(attrs, ["src", "srcset"], ctx);
      if (external) {
        addAction(ctx, external.host, tag === "embed" ? "embed" : "image", "removed");
        continue;
      }
      out += sanitizeStyleAttr(token, ctx);
      continue;
    }

    if (tag === "meta") {
      const httpEquiv = String(attrs["http-equiv"] || "").toLowerCase();
      if (httpEquiv === "refresh") {
        const hosts = findHostsInText(attrs.content || "", ctx);
        if (hosts.length) {
          for (const host of hosts) addAction(ctx, host, "meta-refresh", "removed");
          continue;
        }
      }
      out += token;
      continue;
    }

    if (tag === "image" || tag === "use") {
      const external = attrExternal(attrs, ["href", "xlink:href"], ctx);
      if (external) {
        addAction(ctx, external.host, "svg-ref", "removed");
        continue;
      }
      out += sanitizeStyleAttr(token, ctx);
      continue;
    }

    // Any other element type: a link the visitor clicks is fine, everything
    // else that loads a source is checked.
    if (tag !== "a" && tag !== "area") {
      const external = attrExternal(attrs, ["src", "srcset", "poster", "data"], ctx);
      if (external) {
        if (tag === "input" || tag === "body" || tag === "table" || tag === "td") {
          addAction(ctx, external.host, external.attr, "removed");
          continue;
        }
        throw new ThirdPartyError(external.host, { file: ctx.file, kind: tag });
      }
    }

    out += sanitizeStyleAttr(token, ctx);
  }

  out += source.slice(last);
  return { html: out, mapReplacement, videoReplacement };
}

function mapLabelLines(value) {
  const words = String(value || "Map").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    if ((line ? `${line} ${word}` : word).length > 26 && line) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
    if (lines.length === 2) break;
  }
  if (line && lines.length < 2) lines.push(line);
  return lines;
}

function staticMapSvg(query, lang) {
  const de = String(lang || "en").toLowerCase().startsWith("de");
  const lines = mapLabelLines(query || (de ? "Karte" : "Map"));
  const text = lines.map((line, index) => `<text x="400" y="${360 + index * 26}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#1f1a14">${escXml(line)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" role="img" aria-label="${escXml(de ? "Statische Karte" : "Static map")}">
<rect width="800" height="500" fill="#eae4d7"/>
<path d="M-20 110 H820 M-20 380 H820 M160 -20 V520 M590 -20 V520" stroke="#cfc5b1" stroke-width="22" fill="none"/>
<path d="M-20 110 H820 M-20 380 H820 M160 -20 V520 M590 -20 V520" stroke="#f8f5ee" stroke-width="10" fill="none"/>
<path d="M330 520 L520 -20" stroke="#d5cbb8" stroke-width="14" fill="none"/>
<path d="M330 520 L520 -20" stroke="#fbf8f2" stroke-width="5" fill="none"/>
<rect x="195" y="150" width="100" height="70" rx="5" fill="#d8cfbd"/>
<rect x="205" y="160" width="80" height="50" rx="3" fill="#c8bda8"/>
<rect x="410" y="160" width="145" height="95" rx="5" fill="#dad1bf"/>
<rect x="425" y="175" width="115" height="65" rx="3" fill="#c9bea8"/>
<rect x="200" y="285" width="110" height="72" rx="5" fill="#d6ccb9"/>
<rect x="625" y="280" width="130" height="78" rx="5" fill="#dcd3c1"/>
<circle cx="400" cy="250" r="34" fill="#f8f5ee" opacity=".9"/>
<path d="M400 205 C378 205 362 222 362 243 C362 273 400 315 400 315 C400 315 438 273 438 243 C438 222 422 205 400 205 Z" fill="#9a6828"/>
<circle cx="400" cy="243" r="13" fill="#fbf7ef"/>
${text}
</svg>`;
}

function staticPosterSvg(label, lang) {
  const de = String(lang || "en").toLowerCase().startsWith("de");
  const lines = mapLabelLines(label || (de ? "Video" : "Video"));
  const text = lines.map((line, index) => `<text x="400" y="${352 + index * 28}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="700" fill="#fbf7ef">${escXml(line)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" role="img" aria-label="${escXml(de ? "Video-Vorschaubild" : "Video poster")}">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#241c14"/><stop offset="1" stop-color="#0d0b09"/></linearGradient>
</defs>
<rect width="800" height="450" fill="url(#bg)"/>
<circle cx="400" cy="205" r="76" fill="#fbf7ef" opacity=".14"/>
<circle cx="400" cy="205" r="58" fill="#9a6828"/>
<path d="M386 173 L386 237 L436 205 Z" fill="#fbf7ef"/>
${text}
<text x="400" y="402" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="17" fill="#d8cdb9">${escXml(de ? "Klicken zum Abspielen" : "Click to play")}</text>
</svg>`;
}

function plainOutcome(actions, lang = "en") {
  const de = String(lang).toLowerCase().startsWith("de");
  if (!actions.length) return PLAIN_LINE[de ? "de" : "en"];
  const maps = actions.filter((item) => item.kind === "map").length;
  const videos = actions.filter((item) => item.kind === "video" && item.replacement === "poster").length;
  const removed = actions.length - maps - videos;
  const parts = [];
  if (de) {
    if (maps) parts.push(`die Karteneinbettung durch eine statische Karte${maps === 1 ? "" : ` (${maps}x)`}`);
    if (videos) parts.push(`die Videoeinbettung durch ein lokales Vorschaubild${videos === 1 ? "" : ` (${videos}x)`}`);
    const removedText = removed ? `${removed === 1 ? "eine externe Anfrage" : `${removed} externe Anfragen`} entfernt` : "";
    const replacedText = parts.length ? `${parts.join(" und ")} ersetzt` : "";
    const actionText = [replacedText, removedText].filter(Boolean).join(" und ");
    return `Wir haben ${actionText}. ${PLAIN_LINE.de}`;
  }
  if (maps) parts.push(`${maps === 1 ? "the map embed" : `${maps} map embeds`} with a static map`);
  if (videos) parts.push(`${videos === 1 ? "the video embed" : `${videos} video embeds`} with a local poster`);
  const removedText = removed ? `${removed === 1 ? "one outside request" : `${removed} outside requests`} removed` : "";
  const replacedText = parts.length ? `replaced ${parts.join(" and ")}` : "";
  const actionText = [replacedText, removedText].filter(Boolean).join(" and ");
  return `We ${actionText}. ${PLAIN_LINE.en}`;
}

function buildReport(actions, fileCount) {
  const hosts = [...new Set(actions.map((item) => item.host))];
  const plain = {
    en: plainOutcome(actions, "en"),
    de: plainOutcome(actions, "de"),
  };
  return {
    ok: true,
    clean: true,
    findings: actions,
    actions,
    hosts,
    checkedFiles: fileCount,
    plain,
    summary: plain.en,
  };
}

export function scanThirdParty(files, options = {}) {
  try {
    const result = guardThirdParty(files, options);
    return result.report;
  } catch (error) {
    if (!(error instanceof ThirdPartyError)) throw error;
    return {
      ok: false,
      clean: false,
      blocked: true,
      findings: [{ file: error.file, host: error.host, kind: error.kind, action: "blocked" }],
      actions: [{ file: error.file, host: error.host, kind: error.kind, action: "blocked" }],
      hosts: [error.host],
      plain: {
        en: `This page tried to load ${error.host}, another company.`,
        de: `Diese Seite wollte ${error.host} laden, ein anderes Unternehmen.`,
      },
      summary: `This page tried to load ${error.host}, another company.`,
    };
  }
}

export function guardThirdParty(files, options = {}) {
  if (!files || typeof files !== "object") {
    return { ok: true, files, report: buildReport([], 0) };
  }
  const ctx = {
    ownHosts: ownHostList(options),
    actions: [],
    options,
  };
  const out = { ...files };
  let mapSvgData = null;
  let posterSvgData = null;

  for (const [name, content] of Object.entries(files)) {
    if (typeof content !== "string") continue;
    if (/\.html?$/i.test(name)) {
      const langMatch = /<html[^>]*\blang\s*=\s*["']?([a-z]{2})/i.exec(content);
      const lang = langMatch?.[1] || options.lang || "en";
      const fileCtx = { ...ctx, file: name, lang };
      const result = sanitizeHtml(content, fileCtx);
      if (result.html !== content) out[name] = result.html;
      if (result.mapReplacement && !mapSvgData) mapSvgData = { query: result.mapReplacement.query, lang };
      if (result.videoReplacement && !posterSvgData) posterSvgData = { label: result.videoReplacement.label, lang };
    } else if (/\.css$/i.test(name)) {
      const fileCtx = { ...ctx, file: name };
      const cleaned = sanitizeCss(content, fileCtx);
      if (cleaned !== content) out[name] = cleaned;
    }
  }

  if (mapSvgData) {
    out["assets/static-map.svg"] = out["assets/static-map.svg"] || staticMapSvg(mapSvgData.query, mapSvgData.lang);
  }
  if (posterSvgData) {
    out["assets/video-poster.svg"] = out["assets/video-poster.svg"] || staticPosterSvg(posterSvgData.label, posterSvgData.lang);
  }

  const report = buildReport(ctx.actions, Object.keys(files).length);
  return { ok: true, files: out, report };
}

export function thirdPartyFailure(error) {
  if (error instanceof ThirdPartyError) return { status: 422, code: "THIRD_PARTY", message: error.message, host: error.host };
  return null;
}

export function addThirdPartyPrivacyLine(files, lang = "en", report = null) {
  if (!files || typeof files !== "object") return files;
  if (!report || report.clean !== true) return files;
  const key = String(lang || "en").toLowerCase().startsWith("de") ? "de" : "en";
  const line = PRIVACY_LINE[key];
  const html = files["datenschutz.html"];
  if (typeof html !== "string" || html.includes(line)) return files;
  const paragraph = `<p class="legal-privacy-line" data-third-party-line>${line}</p>`;
  let next;
  const beforeNote = /(<p class="legal-note[^"]*"[^>]*>[\s\S]*?<\/p>\s*<\/section>)/i;
  if (beforeNote.test(html)) {
    next = html.replace(beforeNote, `${paragraph}\n$1`);
  } else if (/<\/section>/i.test(html)) {
    next = html.replace(/<\/section>(?![\s\S]*<\/section>)/i, `${paragraph}\n</section>`);
  } else {
    next = `${html}\n${paragraph}`;
  }
  return { ...files, "datenschutz.html": next };
}

export function thirdPartyPlainLine(report, lang = "en") {
  const key = String(lang || "en").toLowerCase().startsWith("de") ? "de" : "en";
  return report?.plain?.[key] || report?.plain?.en || PLAIN_LINE[key];
}

// Alias names kept small and predictable for callers.
export const checkThirdParty = guardThirdParty;
export const guardThirdPartyFiles = guardThirdParty;
export default guardThirdParty;
