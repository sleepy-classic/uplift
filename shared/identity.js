// Uplift — the customer's own look.
//
// Read the real palette, fonts and logo from their page (styles, variables and
// markup), then make the written page use them. Their colours win over the
// style seed; the seed only decides layout, spacing and the type scale.
//
// Pure JS: no fetch, no DOM. Runs in Node tests and in the Deno function.

const HEX = /#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})\b/gi;

const SYSTEM_FONT = /^(sans-serif|serif|monospace|cursive|fantasy|system-ui|ui-[\w-]+|inherit|initial|unset|revert|-apple-system|blinkmacsystemfont|segoe ui|arial|helvetica|helvetica neue|times|times new roman|courier|courier new|verdana|tahoma|trebuchet ms)$/i;

const DEFAULT_BODY = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
const DEFAULT_SERIF = 'Georgia, "Times New Roman", serif';

export function normalizeHex(value) {
  const raw = String(value ?? "").trim().replace(/^#/, "");
  if (!/^[0-9a-f]{3,8}$/i.test(raw)) return "";
  if (raw.length === 3) return `#${raw.split("").map((c) => c + c).join("").toLowerCase()}`;
  if (raw.length === 4) return `#${raw.slice(0, 3).split("").map((c) => c + c).join("").toLowerCase()}`;
  if (raw.length === 6) return `#${raw.toLowerCase()}`;
  if (raw.length === 8) return `#${raw.slice(0, 6).toLowerCase()}`;
  return "";
}

export function hexToRgb(hex) {
  const value = normalizeHex(hex) || "#000000";
  const n = parseInt(value.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }) {
  const part = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const channel = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2 contrast ratio, 1 to 21. */
export function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return Math.round(((light + 0.05) / (dark + 0.05)) * 100) / 100;
}

function mixColor(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex({
    r: ca.r + (cb.r - ca.r) * t,
    g: ca.g + (cb.g - ca.g) * t,
    b: ca.b + (cb.b - ca.b) * t,
  });
}

/**
 * Move a colour toward black or white until it passes the target ratio.
 * @returns {{hex: string, ratio: number, adjusted: boolean}}
 */
export function ensureContrast(fg, bg, target = 4.5) {
  const start = normalizeHex(fg) || "#000000";
  const back = normalizeHex(bg) || "#ffffff";
  const ratio = contrastRatio(start, back);
  if (ratio >= target) return { hex: start, ratio, adjusted: false };
  const toward = contrastRatio("#000000", back) >= contrastRatio("#ffffff", back) ? "#000000" : "#ffffff";
  for (let step = 1; step <= 20; step += 1) {
    const next = mixColor(start, toward, step / 20);
    const nextRatio = contrastRatio(next, back);
    if (nextRatio >= target) return { hex: next, ratio: nextRatio, adjusted: true };
  }
  return { hex: toward, ratio: contrastRatio(toward, back), adjusted: true };
}

export function isDark(hex) {
  return luminance(hex) < 0.42;
}

function splitRules(css) {
  const source = String(css ?? "").replace(/\/\*[\s\S]*?\*\//g, " ");
  const rules = [];
  let buffer = "";
  let selector = "";
  let depth = 0;
  for (let index = 0; index < source.length; index += 1) {
    const ch = source[index];
    if (ch === "{") {
      if (depth === 0) {
        selector = buffer.trim();
        buffer = "";
      } else {
        buffer += ch;
      }
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth <= 0) {
        depth = 0;
        if (selector && !selector.startsWith("@")) rules.push({ selector, body: buffer });
        buffer = "";
        selector = "";
      } else {
        buffer += ch;
      }
    } else {
      buffer += ch;
    }
  }
  return rules;
}

function declarations(body) {
  const out = {};
  for (const part of String(body ?? "").split(";")) {
    const at = part.indexOf(":");
    if (at <= 0) continue;
    const name = part.slice(0, at).trim().toLowerCase();
    const value = part.slice(at + 1).trim();
    if (name && !name.startsWith("--")) out[name] = value;
  }
  return out;
}

function cssVars(css) {
  const vars = {};
  for (const match of String(css ?? "").matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}]+)/gi)) {
    const hex = normalizeHex(match[2].match(HEX)?.[0] || "");
    if (hex) vars[match[1]] = hex;
  }
  return vars;
}

function rawVars(css) {
  const vars = {};
  for (const match of String(css ?? "").matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}]+)/gi)) {
    const value = match[2].trim().replace(/!important/i, "").trim();
    if (value) vars[match[1]] = value;
  }
  return vars;
}

function resolveRaw(value, vars) {
  return String(value ?? "").replace(/var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^)]+))?\)/gi, (match, name, fallback) => {
    if (vars[name]) return vars[name];
    if (fallback) return fallback;
    return "";
  }).replace(/var\([^)]*\)/gi, "");
}

function resolveVars(value, vars) {
  return String(value ?? "").replace(/var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^)]+))?\)/gi, (match, name, fallback) => {
    if (vars[name]) return vars[name];
    const hex = normalizeHex(String(fallback || "").match(HEX)?.[0] || "");
    return hex || match;
  });
}

function firstHex(value) {
  const match = String(value ?? "").match(HEX);
  return match ? normalizeHex(match[0]) : "";
}

function saturation(hex) {
  const { r, g, b } = hexToRgb(hex);
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  return l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
}

function parseFontFamilies(value) {
  const names = [];
  for (const part of String(value ?? "").split(",")) {
    const name = part.trim().replace(/^["']|["']$/g, "").replace(/;+$/, "").trim();
    if (!name || /var\(/i.test(name)) continue;
    names.push(name);
  }
  return names;
}

function fontStack(names, serif) {
  const fallback = serif ? DEFAULT_SERIF : DEFAULT_BODY;
  const fallbackNames = new Set(parseFontFamilies(fallback).map((name) => name.toLowerCase()));
  const usable = names.filter((name) => !SYSTEM_FONT.test(name) && !fallbackNames.has(name.toLowerCase())).slice(0, 2);
  if (!usable.length) return fallback;
  const quoted = usable.map((name) => (/^[a-z0-9-]+$/i.test(name) ? `"${name}"` : name));
  return `${quoted.join(", ")}, ${fallback}`;
}

function looksSerif(names) {
  return names.filter((name) => !SYSTEM_FONT.test(name)).some((name) => /\b(serif|georgia|times|garamond|playfair|merriweather|lora|baskerville|palatino|iowan|didot|bodoni)\b/i.test(name));
}

function findLogo(html, facts, base) {
  if (facts?.logo?.src) {
    return {
      src: facts.logo.src,
      alt: facts.logo.alt || `${facts.siteName || facts.host || "Site"} logo`,
      width: facts.logo.width || 0,
      height: facts.logo.height || 0,
    };
  }
  const header = String(html).match(/<header\b[\s\S]*?<\/header>/i)?.[0] || String(html);
  for (const match of header.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = {};
    for (const attr of match[0].matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) attrs[attr[1].toLowerCase()] = attr[2];
    const hay = `${attrs.class || ""} ${attrs.id || ""} ${attrs.alt || ""} ${attrs.src || ""}`;
    if (!/logo|brand|mark|wappen/i.test(hay) || !attrs.src) continue;
    let src = attrs.src;
    try {
      src = new URL(attrs.src, base || undefined).toString();
    } catch {
      continue;
    }
    return {
      src,
      alt: attrs.alt || "",
      width: Math.round(Number(attrs.width) || 0),
      height: Math.round(Number(attrs.height) || 0),
    };
  }
  return null;
}

/**
 * Read the customer's real palette, fonts and logo.
 * @param {string} html the original page
 * @param {object} facts facts from extractFacts (logo, siteName)
 * @param {string} base final page address, for relative logo URLs
 * @param {{bg?: string, ink?: string, accent?: string, link?: string}} fallback
 */
export function extractIdentity(html, facts = {}, base = "", fallback = {}) {
  const source = String(html ?? "");
  const styles = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join("\n");
  const bodyTag = source.match(/<body\b[^>]*>/i)?.[0] || "";
  const bodyInline = bodyTag.match(/style\s*=\s*"([^"]*)"/i)?.[1] || "";
  const css = `${styles}\n${bodyInline}`;
  const vars = cssVars(css);
  const counts = new Map();

  const add = (hex, role) => {
    const value = normalizeHex(hex);
    if (!value) return;
    const entry = counts.get(value) || { hex: value, count: 0, roles: new Set() };
    entry.count += 1;
    entry.roles.add(role);
    counts.set(value, entry);
  };

  const byRole = { bg: new Map(), ink: new Map(), accent: new Map(), link: new Map(), bodyBg: new Map(), bodyInk: new Map() };
  const bump = (role, hex) => {
    const value = normalizeHex(hex);
    if (!value) return;
    byRole[role].set(value, (byRole[role].get(value) || 0) + 1);
  };

  for (const rule of splitRules(css)) {
    const selectors = rule.selector.split(",").map((part) => part.trim().toLowerCase());
    const isBody = selectors.some((sel) => /^(html|body|:root)$/.test(sel));
    const isLink = selectors.some((sel) => /^a$/.test(sel) || /^a[:\[]/.test(sel));
    const isAction = selectors.some((sel) => /(button|\.btn\b|\.button\b|\.cta\b|\.call\b|\.accent\b|\.primary\b|input\[type=["']?submit)/.test(sel));
    const decls = declarations(rule.body);
    for (const [name, raw] of Object.entries(decls)) {
      const value = resolveVars(raw, vars);
      const hexes = [...value.matchAll(HEX)].map((match) => normalizeHex(match[0])).filter(Boolean);
      if (!hexes.length) continue;
      if (name === "background" || name === "background-color") {
        const hex = hexes[0];
        add(hex, isAction ? "accent" : isBody ? "bg" : "surface");
        if (isAction) bump("accent", hex);
        else if (isBody) bump("bg", hex);
        if (isBody) bump("bodyBg", hex);
      } else if (name === "color") {
        const hex = hexes[0];
        add(hex, isLink ? "link" : isBody ? "ink" : isAction ? "accentText" : "ink");
        if (isLink) bump("link", hex);
        else if (isBody) bump("ink", hex);
        else if (isAction) bump("accent", hex);
        if (isBody) bump("bodyInk", hex);
      }
    }
  }

  // The page's theme colour is a real signal, never a guess.
  const theme = normalizeHex(source.match(/<meta\b[^>]*name\s*=\s*["']theme-color["'][^>]*content\s*=\s*["'](#[0-9a-f]{3,8})/i)?.[1] || "");
  if (theme) add(theme, "theme");

  const best = (role) => {
    let winner = "";
    let top = 0;
    for (const [hex, count] of byRole[role]) {
      if (count > top) {
        top = count;
        winner = hex;
      }
    }
    return winner;
  };

  const all = [...counts.values()].sort((a, b) => b.count - a.count);
  const bg = best("bodyBg") || best("bg") || (isDark(theme || "#ffffff") ? "#101114" : "#ffffff");
  let ink = best("bodyInk") || best("ink") || (isDark(bg) ? "#f4f3ef" : "#1b1b1f");
  // A brand accent is a real colour, not a white card or a grey border.
  const neutral = (hex) => {
    const l = luminance(hex);
    return saturation(hex) < 0.24 || l > 0.9 || l < 0.06;
  };
  const accentCandidates = [...byRole.accent.entries()].filter(([hex]) => !neutral(hex));
  const accent = (accentCandidates.length
    ? accentCandidates.sort((a, b) => b[1] + saturation(b[0]) * 6 - (a[1] + saturation(a[0]) * 6))[0][0]
    : "") || best("accent") || best("link") || all
    .filter((entry) => entry.hex !== bg && entry.hex !== ink && !neutral(entry.hex))
    .sort((a, b) => saturation(b.hex) - saturation(a.hex))[0]?.hex || normalizeHex(fallback.accent) || "#b4532a";
  let link = best("link") || accent;

  const inkFit = ensureContrast(ink, bg, 4.5);
  ink = inkFit.hex;
  // The applied link colour is the readable one; the palette keeps the real hex.
  const inkRatio = inkFit.ratio;

  const accentInk = ensureContrast(contrastRatio(accent, "#ffffff") >= contrastRatio(accent, "#101114") ? "#ffffff" : "#101114", accent, 4.5);
  // Links sit on cards that are a shade away from the page, so keep a margin.
  const linkFit = ensureContrast(link, bg, 5);
  link = linkFit.hex;

  const fonts = { body: { names: [], stack: DEFAULT_BODY }, heading: { names: [], stack: DEFAULT_BODY } };
  const familyVars = rawVars(styles);
  const bodyNames = [];
  const headingNames = [];
  const familyCount = new Map();
  for (const rule of splitRules(styles)) {
    const decl = declarations(rule.body);
    if (!decl["font-family"]) continue;
    const value = resolveRaw(decl["font-family"], familyVars);
    const names = parseFontFamilies(value);
    if (!names.length) continue;
    for (const name of names) {
      if (SYSTEM_FONT.test(name)) continue;
      familyCount.set(name, (familyCount.get(name) || 0) + 1);
    }
    const selectors = rule.selector.split(",").map((part) => part.trim().toLowerCase());
    if (selectors.some((sel) => /^(html|body)$/.test(sel)) && !bodyNames.length) bodyNames.push(...names);
    if (selectors.some((sel) => /^h[1-3]$/.test(sel)) && !headingNames.length) headingNames.push(...names);
  }
  if (!bodyNames.length) {
    const common = [...familyCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (common) bodyNames.push(common);
  }
  if (!headingNames.length) headingNames.push(...bodyNames);
  const serifBody = looksSerif(bodyNames);
  const serifHeading = looksSerif(headingNames) || serifBody;
  fonts.body = { names: bodyNames.filter((name) => !SYSTEM_FONT.test(name)), stack: fontStack(bodyNames, serifBody) };
  fonts.heading = { names: headingNames.filter((name) => !SYSTEM_FONT.test(name)), stack: fontStack(headingNames, serifHeading) };

  const palette = all.slice(0, 8).map((entry) => ({
    hex: entry.hex,
    count: entry.count,
    role:
      entry.hex === bg ? "background"
        : entry.hex === ink ? "text"
          : entry.hex === accent ? "accent"
            : entry.hex === link ? "link"
              : [...entry.roles][0] || "extra",
  }));

  return {
    bg,
    ink,
    accent,
    link,
    accentInk: accentInk.hex,
    dark: isDark(bg),
    palette,
    fonts,
    logo: findLogo(source, facts, base),
    contrast: {
      inkBg: inkRatio,
      linkBg: linkFit.ratio,
      accentText: accentInk.ratio,
      aa: inkRatio >= 4.5 && linkFit.ratio >= 5 && accentInk.ratio >= 4.5,
      adjusted: inkFit.adjusted || linkFit.adjusted || accentInk.adjusted,
    },
  };
}

/** The small, plain report the result page shows. */
export function identityReport(identity) {
  if (!identity) return null;
  return {
    bg: identity.bg,
    ink: identity.ink,
    accent: identity.accent,
    link: identity.link,
    accentInk: identity.accentInk,
    dark: identity.dark,
    palette: identity.palette,
    fonts: {
      body: identity.fonts.body.names[0] || "",
      heading: identity.fonts.heading.names[0] || "",
      bodyStack: identity.fonts.body.stack,
      headingStack: identity.fonts.heading.stack,
    },
    logo: identity.logo ? { src: identity.logo.src, width: identity.logo.width, height: identity.logo.height, alt: identity.logo.alt } : null,
    contrast: identity.contrast,
  };
}

/**
 * Put the customer's colours and fonts above the model's CSS.
 * The seed still decides layout, spacing and the type scale.
 */
export function applyIdentity(html, identity) {
  if (!identity || !html) return html;
  const page = String(html);
  const rgba = (hex, alpha) => {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r},${g},${b},${alpha})`;
  };
  const css = `
:root{--u-bg:${identity.bg};--u-ink:${identity.ink};--u-accent:${identity.accent};--u-accent-ink:${identity.accentInk};--u-link:${identity.link};--u-line:${rgba(identity.ink, 0.14)}}
html{background:var(--u-bg)}
body{background-color:var(--u-bg)!important;color:var(--u-ink)!important;font-family:${identity.fonts.body.stack}}
h1,h2,h3,h4,.hero__title{font-family:${identity.fonts.heading.stack}}
a{color:var(--u-link)}
a:hover,a:focus-visible{color:var(--u-link)}
button,.btn,.button,[class*="btn-"],[class*="cta"],input[type="submit"]{background-color:var(--u-accent);color:var(--u-accent-ink);border-color:var(--u-accent)}
::selection{background:var(--u-accent);color:var(--u-accent-ink)}
`.trim();
  const block = `<style data-uplift-brand>${css}</style>`;
  let pageHtml = page.replace(/<style\b[^>]*data-uplift-brand[^>]*>[\s\S]*?<\/style>/gi, "");
  if (/<\/head>/i.test(pageHtml)) pageHtml = pageHtml.replace(/<\/head>/i, `${block}</head>`);
  else pageHtml = `${block}${pageHtml}`;
  return pageHtml;
}
