// Uplift — publish, serve, share and take a site offline.
// The browser talks to the same-origin /publish/api door. Files and claim keys
// are checked here; the service role never reaches a page.
import { parseBrief } from "./build.js";
import { shareMetaApply, shareMetaUrl, shareMetaValue } from "./meta.js";
import { applySearchPack, htmlLangOf } from "./search-pack.js";
import { wantsDetails, siteDetails } from "./site-details.js";
import { dataUrl, qrPng, siteShareCardPng } from "./png.js";
import { linkDisconnect, linkMakeCode, linkStatus } from "./link.js";
import { UPLIFT_VERSION } from "./version.js";

export const PUBLISH_VERSION = UPLIFT_VERSION;
export const SLUG_MIN = 3;
export const SLUG_MAX = 40;
export const PUBLISHED_PREFIX = "/s/";
export const OFFLINE_DAYS = 30;
export const ANON_PUBLISH_HOURS = 24;
export const MAX_PUBLISHED_BYTES = 9 * 1024 * 1024;
export const FREE_SITE_PRICE = "19 €";
export const KEEP_TAKEN_MESSAGE = "That name is taken. Try another.";
export const EDIT_KEY_MESSAGE = "This key does not open a page.";
export const KEEP_FREE_LINE = "Your page is free. It stays free.";
export const HEADLINE_MAX = 64;
export const LINE_MAX = 140;
export const EDIT_KEY_MIN = 32;
export const EDIT_KEY_MAX = 128;
export const DEFAULT_COLORS = { bg: "#fbf7ef", ink: "#18130e", accent: "#9a6828" };
const DEFAULT_ORIGIN = "https://uplift-nro00c.freebuff.site";
const PUBLISH_ORIGINS = [
  "https://uplift-nro00c.freebuff.site",
  "https://uplift-nro00c-preview.freebuff.site",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];
const RESERVED = new Set([
  "www", "app", "api", "admin", "owner", "account", "build", "wall", "s", "support", "help",
  "static", "assets", "uplift", "mail", "blog", "legal", "imprint", "privacy", "login", "signup",
  "check", "example", "demos", "demo", "media", "status", "docs", "system", "root", "test",
]);
const RUDE = /\b(?:fuck|fucking|shit|bullshit|bitch|cunt|asshole|bastard|porn|porno|sex|rape|raped|kill|killer|nazi|hitler|arschloch|scheisse|scheiße|wichser|hure|fotze|pimmel|penis|titten|verpiss|abfuck|spast|missgeburt)\b/i;

function pubEnv(env, name) {
  if (!env) return "";
  if (typeof env.get === "function") return String(env.get(name) || "");
  return String(env[name] || "");
}

function pubClean(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

// The host a published copy came from. Optional: a site can be published
// without one, and then it simply does not appear in the weekly best list.
function pubHost(value) {
  const host = String(value ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  return /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$/.test(host) ? host : "";
}

function pubHtmlCsp(env) {
  const api = pubEnv(env, "SUPABASE_URL").replace(/\/+$/, "");
  const connect = api ? `'self' ${api}` : "'self'";
  return `default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src ${connect}; base-uri 'self'; form-action 'self'`;
}

function pubCors(origin) {
  return {
    ...(origin && PUBLISH_ORIGINS.includes(origin) ? { "access-control-allow-origin": origin, vary: "Origin" } : {}),
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type, x-uplift-build, x-uplift-claim",
    "access-control-max-age": "86400",
  };
}

function pubJson(payload, status = 200, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...headers, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function pubFailure(status, code, message, headers = {}) {
  return pubJson({ ok: false, error: { code, message } }, status, headers);
}

function pubRestHeaders(env) {
  const key = pubEnv(env, "SUPABASE_SERVICE_ROLE_KEY");
  return { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
}

async function pubRest(fetchImpl, env, path, init = {}) {
  const base = pubEnv(env, "SUPABASE_URL").replace(/\/+$/, "");
  const key = pubEnv(env, "SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key) return null;
  return fetchImpl(`${base}/rest/v1/${path}`, {
    ...init,
    headers: { ...pubRestHeaders(env), ...(init.headers || {}) },
    cache: "no-store",
  });
}

async function rows(fetchImpl, env, path) {
  const response = await pubRest(fetchImpl, env, path);
  if (!response?.ok) return null;
  try {
    const value = await response.json();
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

async function ownerPlan(fetchImpl, env, ownerId) {
  if (!ownerId) return "free";
  const list = await rows(fetchImpl, env, `upl_profiles?select=plan&id=eq.${encodeURIComponent(ownerId)}&limit=1`);
  const plan = String(list?.[0]?.plan || "free").toLowerCase();
  return plan === "premium" || plan === "max" ? plan : "free";
}

async function pubHash(value, namespace = "pub") {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`uplift-${namespace}:${value}`));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function pubRandomKey() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function pubClientKey(request) {
  return request.headers.get("x-uplift-build") || "";
}

function claimKeyFromRequest(request) {
  return request.headers.get("x-uplift-claim") || pubClientKey(request) || "";
}

async function pubVerifyUser(request, fetchImpl, env) {
  const header = request.headers.get("authorization") || "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return { userId: null, invalid: false };
  const base = pubEnv(env, "SUPABASE_URL").replace(/\/+$/, "");
  const key = pubEnv(env, "SUPABASE_ANON_KEY") || pubEnv(env, "SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key) return { userId: null, invalid: true };
  try {
    const response = await fetchImpl(`${base}/auth/v1/user`, {
      headers: { apikey: key, authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return { userId: null, invalid: true };
    const user = await response.json();
    return { userId: user?.id || null, invalid: !user?.id };
  } catch {
    return { userId: null, invalid: true };
  }
}

export function slugify(value) {
  return String(value ?? "")
    .replace(/ä/gi, "ae")
    .replace(/ö/gi, "oe")
    .replace(/ü/gi, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, SLUG_MAX);
}

export function slugRule(value) {
  const slug = slugify(value);
  const raw = String(value ?? "").trim();
  if (!raw) return { ok: false, slug, reason: "empty", message: "Give the site a name first." };
  if (slug.length < SLUG_MIN) return { ok: false, slug, reason: "short", message: "Use at least 3 letters or numbers." };
  if (slug.length > SLUG_MAX) return { ok: false, slug: slug.slice(0, SLUG_MAX), reason: "long", message: "Keep the address under 40 characters." };
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) {
    return { ok: false, slug, reason: "invalid", message: "Use letters, numbers and dashes only." };
  }
  if (RESERVED.has(slug)) return { ok: false, slug, reason: "reserved", message: "That address is kept for Uplift. Try another name." };
  if (RUDE.test(slug.replace(/-/g, " ")) || RUDE.test(raw)) {
    return { ok: false, slug, reason: "rude", message: "That name is not allowed. Choose a plain, friendly name." };
  }
  return { ok: true, slug, reason: "free", message: "Free" };
}

export function siteOrigin(env) {
  return (pubEnv(env, "PUBLIC_ORIGIN") || DEFAULT_ORIGIN).replace(/\/+$/, "");
}

export function publishedUrl(env, slug) {
  return `${siteOrigin(env)}${PUBLISHED_PREFIX}${slug}`;
}

function hostFor(env, slug) {
  return `${siteOrigin(env).replace(/^https?:\/\//, "")}/s/${slug}`;
}

function titleFrom(html) {
  const match = String(html || "").match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return pubClean(match?.[1] || "").slice(0, 160);
}

function descriptionFrom(html) {
  const match = String(html || "").match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)
    || String(html || "").match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  return pubClean(match?.[1] || "").slice(0, 320);
}

function pubEsc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeFile(key) {
  const path = String(key || "").replace(/^\/+/, "");
  if (!path || path.length > 120 || path.includes("..") || path.includes("\\")) return "";
  if (!/^[a-zA-Z0-9._/-]+$/.test(path)) return "";
  return path;
}

function cleanFiles(input) {
  const out = {};
  let total = 0;
  if (!input || typeof input !== "object") return out;
  for (const [rawKey, rawValue] of Object.entries(input)) {
    const key = safeFile(rawKey);
    if (!key || typeof rawValue !== "string") continue;
    const value = rawValue.slice(0, 8 * 1024 * 1024);
    total += value.length;
    if (total > MAX_PUBLISHED_BYTES) break;
    out[key] = value;
  }
  return out;
}

function withHead(html, { url, title, description, image, base }) {
  let next = String(html || "");
  if (!/<head[\s>]/i.test(next)) {
    next = `<!doctype html><html lang="en"><head><title>${pubEsc(title)}</title><meta name="description" content="${pubEsc(description)}"></head><body>${next}</body></html>`;
  }
  next = next.replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title>${pubEsc(title)}</title>`);
  next = next.replace(/<meta[^>]+name=["']description["'][^>]*>/i, `<meta name="description" content="${pubEsc(description)}">`);
  if (!/<meta[^>]+name=["']description["']/i.test(next)) {
    next = next.replace(/<\/head>/i, `<meta name="description" content="${pubEsc(description)}"></head>`);
  }
  const baseTag = /<base[\s>]/i.test(next) ? "" : `<base href="${pubEsc(base || `${url}/`)}">`;
  if (baseTag) next = next.replace(/<head(\s[^>]*)?>/i, (match) => `${match}${baseTag}`);
  const siteName = shareMetaValue(next, "og:site_name");
  next = shareMetaApply(next, { title, description, siteName, url: shareMetaUrl(url) });
  const imageTags = [];
  if (image && !/<meta\b[^>]*\bproperty=["']og:image["']/i.test(next)) {
    imageTags.push(`<meta property="og:image" content="${pubEsc(image)}">`);
  }
  if (image && !/<meta\b[^>]*\bname=["']twitter:image["']/i.test(next)) {
    imageTags.push(`<meta name="twitter:image" content="${pubEsc(image)}">`);
  }
  if (imageTags.length) next = next.replace(/<\/head>/i, `${imageTags.join("\n")}\n</head>`);
  return next;
}

function publishPlainText(value) {
  return pubClean(String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " "));
}

/** One edit key: long, random and never stored in the clear. */
export function editKeyRule(value) {
  const key = String(value ?? "").trim();
  if (!/^[a-f0-9]+$/i.test(key)) return { ok: false, key: "", message: EDIT_KEY_MESSAGE };
  if (key.length < EDIT_KEY_MIN || key.length > EDIT_KEY_MAX) return { ok: false, key: "", message: EDIT_KEY_MESSAGE };
  return { ok: true, key: key.toLowerCase(), message: "" };
}

export function editKeyHash(key) {
  return pubHash(key, "edit");
}

/** A plain colour, or the one that is already there. */
export function colorRule(value) {
  const raw = String(value ?? "").trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(raw)) return raw;
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(raw);
  return short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : "";
}

export function cleanColors(input = {}, current = {}) {
  const base = { ...DEFAULT_COLORS, ...current };
  return {
    bg: colorRule(input?.bg) || colorRule(base.bg) || DEFAULT_COLORS.bg,
    ink: colorRule(input?.ink) || colorRule(base.ink) || DEFAULT_COLORS.ink,
    accent: colorRule(input?.accent) || colorRule(base.accent) || DEFAULT_COLORS.accent,
  };
}

/** The three colours a page starts with, read from its own CSS variables. */
export function readColors(html) {
  const source = String(html || "");
  const read = (name) => {
    const match = new RegExp(`--${name}\\s*:\\s*([^;}]+)`).exec(source);
    return colorRule(match?.[1]) || DEFAULT_COLORS[name];
  };
  return { bg: read("bg"), ink: read("ink"), accent: read("accent") };
}

/** The editable words on a page: its one headline and its short line. */
export function editFromHtml(html) {
  const source = String(html || "");
  const headline = publishPlainText(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(source)?.[1] || "");
  const line = publishPlainText(/<p\b[^>]*class=["'][^"']*(?:hero-lede|lede)[^"']*["'][^>]*>([\s\S]*?)<\/p>/i.exec(source)?.[1] || "");
  return {
    headline: cleanEditText(headline, HEADLINE_MAX),
    line: cleanEditText(line, LINE_MAX),
    colors: readColors(source),
  };
}

export function cleanEditText(value, max) {
  const text = pubClean(String(value ?? "").replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u007f]/g, " "));
  return text.slice(0, max);
}

/** Apply the private edit to the stored page. Bad colours keep the old one. */
export function editPage(html, edit = {}) {
  let next = String(html || "");
  const colors = cleanColors(edit.colors, readColors(next));
  const headline = cleanEditText(edit.headline, HEADLINE_MAX);
  const line = cleanEditText(edit.line, LINE_MAX);
  if (headline) {
    next = next.replace(/(<h1\b[^>]*>)[\s\S]*?(<\/h1>)/i, (match, open, close) => `${open}${pubEsc(headline)}${close}`);
  }
  if (line) {
    next = next.replace(
      /(<p\b[^>]*class=["'][^"']*(?:hero-lede|lede)[^"']*["'][^>]*>)[\s\S]*?(<\/p>)/i,
      (match, open, close) => `${open}${pubEsc(line)}${close}`,
    );
  }
  next = next.replace(/<style id="uplift-edit">[\s\S]*?<\/style>/i, "");
  const style = `<style id="uplift-edit">html[data-style],:root{--bg:${colors.bg} !important;--ink:${colors.ink} !important;--accent:${colors.accent} !important}</style>`;
  if (/<\/head>/i.test(next)) return next.replace(/<\/head>/i, `${style}</head>`);
  return `${style}${next}`;
}

function stripCredit(html) {
  return String(html || "").replace(
    /<p\b[^>]*>\s*<a\b[^>]*>(?:Made with Uplift|Gemacht mit Uplift)<\/a>\s*<\/p>/gi,
    "",
  );
}

export function credit(html, origin, lang = "en", plan = "free") {
  let next = String(html || "");
  // Premium and Max pages carry no badge. A page published on Free and then
  // published again on Premium loses the old line too.
  if (plan === "premium" || plan === "max") return stripCredit(next);
  const line = lang === "de"
    ? `<p style="margin:18px 0 0;font:600 12px/1.5 system-ui,sans-serif;letter-spacing:.04em"><a href="${pubEsc(origin)}" rel="noopener" style="color:inherit;text-underline-offset:3px">Gemacht mit Uplift</a></p>`
    : `<p style="margin:18px 0 0;font:600 12px/1.5 system-ui,sans-serif;letter-spacing:.04em"><a href="${pubEsc(origin)}" rel="noopener" style="color:inherit;text-underline-offset:3px">Made with Uplift</a></p>`;
  if (next.includes("Made with Uplift") || next.includes("Gemacht mit Uplift")) return next;
  if (/<\/footer>/i.test(next)) return next.replace(/<\/footer>/i, `${line}</footer>`);
  return next.replace(/<\/body>/i, `${line}</body>`);
}

function offlineHtml(title, message, lang = "en") {
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#08090b">
<title>This site is offline — Uplift</title>
<style>
:root{color-scheme:dark;--ink:#08090b;--gold:#e6d6b8;--text:#f2f0ea;--muted:#b6bcc2;--line:rgba(255,255,255,.14)}
*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;background:radial-gradient(70% 60% at 50% 0%,rgba(230,214,184,.13),transparent 70%),var(--ink);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;line-height:1.55;padding:24px}
main{width:min(620px,100%);border:1px solid var(--line);border-radius:28px;background:rgba(7,8,10,.8);padding:clamp(28px,8vw,54px);box-shadow:0 24px 70px rgba(0,0,0,.35)}
.mark{width:14px;height:14px;border-radius:50%;background:var(--gold);display:inline-block;margin-right:10px;vertical-align:-1px}
.eyebrow{margin:0 0 22px;color:var(--gold);font:600 .72rem/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase}
h1{margin:0 0 18px;font:500 clamp(2.4rem,9vw,4.8rem)/.98 ui-serif,Georgia,serif;letter-spacing:-.045em;max-width:9ch}
p{margin:0 0 18px;color:var(--muted);max-width:44ch} a{color:var(--gold);text-underline-offset:4px;display:inline-flex;min-height:44px;align-items:center}
</style>
</head>
<body><main>
<p class="eyebrow"><span class="mark" aria-hidden="true"></span>Offline</p>
<h1>${pubEsc(title)}</h1>
<p>${pubEsc(message)}</p>
<a href="${pubEsc(DEFAULT_ORIGIN)}">Go to Uplift</a>
</main></body></html>`;
}

function isExpired(row) {
  return Boolean(row?.expires_at && Date.parse(row.expires_at) < Date.now());
}

async function findRow(fetchImpl, env, slug) {
  const list = await rows(fetchImpl, env, `upl_published?select=*&slug=eq.${encodeURIComponent(slug)}&limit=1`);
  return list?.[0] || null;
}

async function findRowByEditKey(fetchImpl, env, hash) {
  if (!/^[a-f0-9]{64}$/.test(String(hash || ""))) return null;
  const list = await rows(fetchImpl, env, `upl_published?select=*&edit_key_hash=eq.${hash}&limit=1`);
  return list?.[0] || null;
}

function editSite(row, env, edit) {
  return {
    slug: row.slug,
    address: publishedUrl(env, row.slug),
    title: row.title,
    live: Boolean(row.live) && !isExpired(row),
    edit,
  };
}

async function pubFindBuild(fetchImpl, env, { ownerId, buildId, buildKey, version }) {
  if (!buildId && !buildKey) return null;
  let path = "upl_builds?select=*";
  if (buildId) path += `&id=eq.${encodeURIComponent(buildId)}`;
  else path += `&build_key=eq.${encodeURIComponent(buildKey)}`;
  if (Number(version) > 0) path += `&version=eq.${Math.round(Number(version))}`;
  path += "&order=version.desc&limit=1";
  const list = await rows(fetchImpl, env, path);
  const row = list?.[0] || null;
  if (!row) return null;
  if (ownerId) {
    if (row.owner_id !== ownerId) return null;
    return row;
  }
  if (row.owner_id) return null;
  if (row.expires_at && Date.parse(row.expires_at) < Date.now()) return null;
  if (buildKey && row.build_key !== buildKey) return null;
  return row;
}

function publicRow(row, env) {
  return {
    slug: row.slug,
    address: publishedUrl(env, row.slug),
    title: row.title,
    description: row.description,
    version: row.build_version,
    views: Number(row.views) || 0,
    live: Boolean(row.live) && !isExpired(row),
    expiresAt: row.expires_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** The free-site row for one account. null means the table is not there yet. */
async function freeSiteRow(fetchImpl, env, ownerId) {
  const list = await rows(fetchImpl, env, `upl_free_sites?select=*&owner_id=eq.${encodeURIComponent(ownerId)}&limit=1`);
  return list;
}

/** Read the reward, and grant it once for an account made before 0012. */
async function ensureFreeSite(fetchImpl, env, ownerId) {
  const list = await freeSiteRow(fetchImpl, env, ownerId);
  if (list === null) return { supported: false, available: false, row: null };
  if (list[0]) return { supported: true, available: !list[0].used_at, row: list[0] };
  const response = await pubRest(fetchImpl, env, "upl_free_sites", {
    method: "POST",
    headers: { prefer: "return=representation" },
    body: JSON.stringify({ owner_id: ownerId }),
  });
  if (!response?.ok) return { supported: true, available: false, row: null };
  const created = await response.json().catch(() => []);
  return { supported: true, available: true, row: Array.isArray(created) ? created[0] : null };
}

function freeSiteReport(free, env) {
  const row = free?.row || null;
  const site = row?.site_slug
    ? { slug: row.site_slug, address: publishedUrl(env, row.site_slug) }
    : null;
  return {
    supported: Boolean(free?.supported),
    available: Boolean(free?.available),
    usedAt: row?.used_at || null,
    site,
    price: FREE_SITE_PRICE,
  };
}

export async function handlePublish(request, deps = {}) {
  const env = deps.env;
  const fetchImpl = deps.fetch || fetch;
  const origin = request.headers.get("origin") || "";
  const headers = pubCors(origin);
  if (origin && !PUBLISH_ORIGINS.includes(origin)) return pubFailure(403, "ORIGIN", "This origin may not publish a site.", headers);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "";
  const detailsWanted = wantsDetails(url);
  if (request.method === "GET" && action === "health") return pubJson({ ok: true, version: PUBLISH_VERSION }, 200, headers);
  if (!pubEnv(env, "SUPABASE_URL") || !pubEnv(env, "SUPABASE_SERVICE_ROLE_KEY")) {
    return pubFailure(503, "NOT_CONFIGURED", "Publishing is not set up on the server yet.", headers);
  }

  if (action === "serve") {
    return serveSite(request, fetchImpl, env, url);
  }

  const user = await pubVerifyUser(request, fetchImpl, env);
  if (user.invalid) return pubFailure(401, "SESSION", "Your session has ended. Sign in again.", headers);
  const ownerId = user.userId;
  const plan = await ownerPlan(fetchImpl, env, ownerId);
  const suppliedKey = pubClientKey(request);
  const suppliedClaim = claimKeyFromRequest(request);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("cf-connecting-ip") || "";

  if (request.method === "GET" && action === "check") {
    const rule = slugRule(url.searchParams.get("slug") || "");
    if (!rule.ok) return pubJson({ ok: false, slug: rule.slug, reason: rule.reason, message: rule.message }, 200, headers);
    const existing = await findRow(fetchImpl, env, rule.slug);
    if (!existing) return pubJson({ ok: true, slug: rule.slug, reason: "free", message: "Free" }, 200, headers);
    const mine = ownerId
      ? existing.owner_id === ownerId
      : Boolean(suppliedClaim && existing.claim_key_hash === await pubHash(suppliedClaim, "claim"));
    if (mine) return pubJson({ ok: true, slug: rule.slug, reason: "yours", message: "Your address. Publishing again replaces the files here." }, 200, headers);
    if (!existing.live && !isExpired(existing) && Date.parse(existing.updated_at) < Date.now() - OFFLINE_DAYS * 864e5) {
      return pubJson({ ok: true, slug: rule.slug, reason: "free", message: "Free again" }, 200, headers);
    }
    return pubJson({
      ok: false,
      slug: rule.slug,
      reason: "taken",
      message: "That address is taken. Try another name.",
    }, 200, headers);
  }

  if (request.method === "GET" && action === "link-status") {
    if (!ownerId) return pubFailure(401, "SESSION", "Sign in to see your Discord link.", headers);
    const result = await linkStatus(fetchImpl, env, ownerId);
    return pubJson(result.payload, result.status, headers);
  }

  if (request.method === "GET" && action === "free-site") {
    if (!ownerId) return pubFailure(401, "SESSION", "Sign in to see your free site.", headers);
    const free = await ensureFreeSite(fetchImpl, env, ownerId);
    return pubJson({ ok: true, freeSite: freeSiteReport(free, env) }, 200, headers);
  }

  if (request.method === "GET" && action === "list") {
    if (!ownerId) return pubFailure(401, "SESSION", "Sign in to see your published sites.", headers);
    const list = await rows(fetchImpl, env, `upl_published?select=*&owner_id=eq.${encodeURIComponent(ownerId)}&order=updated_at.desc&limit=200`);
    if (!list) return pubFailure(502, "UPSTREAM", "Your published sites could not be read.", headers);
    const free = await ensureFreeSite(fetchImpl, env, ownerId);
    return pubJson({ ok: true, sites: list.map((row) => publicRow(row, env)), freeSite: freeSiteReport(free, env) }, 200, headers);
  }

  if (request.method !== "POST") return pubFailure(405, "METHOD", "Use GET or POST.", headers);
  let body = {};
  try {
    body = await request.json();
  } catch {
    return pubFailure(400, "BAD_INPUT", "Send a JSON body.", headers);
  }

  if (action === "edit-load" || action === "edit-save") {
    const key = editKeyRule(body.key);
    const row = key.ok ? await findRowByEditKey(fetchImpl, env, await editKeyHash(key.key)) : null;
    if (!row || typeof row.files?.["index.html"] !== "string") {
      return pubFailure(404, "KEY", EDIT_KEY_MESSAGE, headers);
    }
    const current = row.edit && typeof row.edit === "object"
      ? {
          headline: cleanEditText(row.edit.headline, HEADLINE_MAX),
          line: cleanEditText(row.edit.line, LINE_MAX),
          colors: cleanColors(row.edit.colors, readColors(row.files["index.html"])),
        }
      : editFromHtml(row.files["index.html"]);
    if (action === "edit-load") {
      return pubJson({ ok: true, site: editSite(row, env, current), edit: current, freeLine: KEEP_FREE_LINE }, 200, headers);
    }
    const nextEdit = {
      headline: cleanEditText(body.headline, HEADLINE_MAX) || current.headline,
      line: cleanEditText(body.line, LINE_MAX) || current.line,
      colors: cleanColors(body.colors || {}, current.colors),
    };
    const files = { ...row.files, "index.html": editPage(row.files["index.html"], nextEdit) };
    const response = await pubRest(fetchImpl, env, `upl_published?id=eq.${encodeURIComponent(row.id)}`, {
      method: "PATCH",
      headers: { prefer: "return=representation" },
      body: JSON.stringify({ files, edit: nextEdit, updated_at: new Date().toISOString() }),
    });
    if (!response?.ok) return pubFailure(502, "SAVE", "The page could not be saved. Try again.", headers);
    const list = await response.json().catch(() => []);
    const saved = Array.isArray(list) ? list[0] : { ...row, files };
    return pubJson({ ok: true, site: editSite(saved || row, env, nextEdit), edit: nextEdit, freeLine: KEEP_FREE_LINE }, 200, headers);
  }

  if (action === "keep") {
    const key = editKeyRule(body.key);
    if (!key.ok) return pubFailure(400, "KEY", EDIT_KEY_MESSAGE, headers);
    const rule = slugRule(body.slug || body.name || "");
    if (!rule.ok) return pubFailure(400, rule.reason.toUpperCase(), rule.message, headers);
    const rawHtml = typeof body.html === "string" ? body.html.slice(0, 8 * 1024 * 1024) : "";
    if (!rawHtml || !/<h1\b/i.test(rawHtml)) return pubFailure(400, "HTML", "There is no page to keep.", headers);

    const editHash = await editKeyHash(key.key);
    const existing = await findRow(fetchImpl, env, rule.slug);
    const sameKey = Boolean(existing?.edit_key_hash && existing.edit_key_hash === editHash);
    if (existing && !sameKey) {
      const freeAgain = !existing.owner_id && !existing.live && Date.parse(existing.updated_at) < Date.now() - OFFLINE_DAYS * 864e5;
      if (!freeAgain) return pubFailure(409, "TAKEN", KEEP_TAKEN_MESSAGE, headers);
    }

    const edit = editFromHtml(rawHtml);
    const title = pubClean(titleFrom(rawHtml) || "Uplift site").slice(0, 160);
    const description = pubClean(descriptionFrom(rawHtml) || "A clear, small website kept with Uplift.").slice(0, 320);
    const address = publishedUrl(env, rule.slug);
    let page = withHead(rawHtml, {
      url: `${address}/`,
      title,
      description,
      image: `${address}/share.png`,
      base: `${address}/`,
    });
    page = credit(page, siteOrigin(env), "en");
    const packed = applySearchPack({ "index.html": page }, {
      address,
      language: htmlLangOf(rawHtml, "en"),
      title,
      description,
      siteName: title,
    });
    if (!packed.pack?.written) return pubFailure(500, "SEARCH_PACK", "The page could not be kept with its search files. Try again.", headers);
    const files = packed.files;
    files["404.html"] = credit(files["404.html"], siteOrigin(env), htmlLangOf(rawHtml, "en"));
    const payload = {
      slug: rule.slug,
      host: null,
      owner_id: null,
      build_id: existing?.build_id || null,
      claim_key_hash: sameKey ? existing.claim_key_hash : null,
      edit_key_hash: editHash,
      edit,
      build_version: existing?.build_version || 1,
      title,
      description,
      files,
      live: true,
      expires_at: null,
      updated_at: new Date().toISOString(),
    };
    let saved = null;
    if (existing) {
      const response = await pubRest(fetchImpl, env, `upl_published?slug=eq.${encodeURIComponent(rule.slug)}`, {
        method: "PATCH",
        headers: { prefer: "return=representation" },
        body: JSON.stringify(payload),
      });
      if (!response?.ok) return pubFailure(502, "SAVE", "The page could not be kept. Try again.", headers);
      const list = await response.json().catch(() => []);
      saved = Array.isArray(list) ? list[0] : null;
    } else {
      const response = await pubRest(fetchImpl, env, "upl_published", {
        method: "POST",
        headers: { prefer: "return=representation" },
        body: JSON.stringify(payload),
      });
      if (!response?.ok) {
        if (response?.status === 409) return pubFailure(409, "TAKEN", KEEP_TAKEN_MESSAGE, headers);
        return pubFailure(502, "SAVE", "The page could not be kept. Try again.", headers);
      }
      const list = await response.json().catch(() => []);
      saved = Array.isArray(list) ? list[0] : null;
    }
    if (!saved) return pubFailure(502, "SAVE", "The page was saved, but the answer was empty.", headers);
    return pubJson({ ok: true, site: editSite(saved, env, edit), key: key.key, freeLine: KEEP_FREE_LINE, searchPack: true }, 200, headers);
  }

  if (action === "link-code" || action === "link-disconnect") {
    if (!ownerId) return pubFailure(401, "SESSION", "Sign in to link Discord.", headers);
    const result = action === "link-code"
      ? await linkMakeCode(fetchImpl, env, ownerId)
      : await linkDisconnect(fetchImpl, env, ownerId);
    return pubJson(result.payload, result.status, headers);
  }

  if (action === "offline" || action === "delete") {
    const slug = slugify(body.slug);
    const row = await findRow(fetchImpl, env, slug);
    if (!row) return pubFailure(404, "SLUG", "That address is not here.", headers);
    const allowed = ownerId ? row.owner_id === ownerId : Boolean(suppliedClaim && row.claim_key_hash === await pubHash(suppliedClaim, "claim"));
    if (!allowed) return pubFailure(403, "OWNER", "Only the person who published this site can change it.", headers);
    if (action === "offline") {
      const response = await pubRest(fetchImpl, env, `upl_published?slug=eq.${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: { prefer: "return=representation" },
        body: JSON.stringify({ live: false, updated_at: new Date().toISOString() }),
      });
      if (!response?.ok) return pubFailure(502, "SAVE", "The site could not be taken offline.", headers);
      return pubJson({ ok: true, live: false, address: publishedUrl(env, slug) }, 200, headers);
    }
    const response = await pubRest(fetchImpl, env, `upl_published?slug=eq.${encodeURIComponent(slug)}`, { method: "DELETE" });
    if (!response?.ok) return pubFailure(502, "SAVE", "The site could not be deleted.", headers);
    return pubJson({ ok: true, deleted: true }, 200, headers);
  }

  if (action !== "publish") return pubFailure(404, "ACTION", "That action is not known.", headers);

  const rule = slugRule(body.slug || body.name || "");
  if (!rule.ok) return pubFailure(400, rule.reason.toUpperCase(), rule.message, headers);

  const existing = await findRow(fetchImpl, env, rule.slug);
  const isNewSite = !existing || existing.owner_id !== ownerId;
  let free = null;
  if (ownerId) {
    free = await ensureFreeSite(fetchImpl, env, ownerId);
    if (free.supported && !free.available && isNewSite) {
      return pubFailure(402, "FREE_USED", `Your free site is used. Another published site costs ${FREE_SITE_PRICE}.`, headers);
    }
  }

  let build = null;
  let html = "";
  let buildId = null;
  let buildVersion = 1;
  let brief = pubClean(body.brief || "");
  if (body.buildId) {
    build = await pubFindBuild(fetchImpl, env, { ownerId, buildId: body.buildId || "", buildKey: suppliedKey, version: body.version });
    if (!build) return pubFailure(404, "BUILD", "That build is not here any more. Make it again or sign in.", headers);
    buildId = build.id;
    buildVersion = Number(build.version) || 1;
    if (!brief) brief = build.brief || "";
  }
  if (typeof body.html === "string" && body.html.length > 0) html = body.html.slice(0, 8 * 1024 * 1024);
  if (!build && !html) return pubFailure(400, "BUILD", "There is no built site to publish.", headers);

  const files = cleanFiles(build?.files || {});
  if (html) files["index.html"] = html;
  if (!files["index.html"]) return pubFailure(400, "BUILD", "The build has no home page to publish.", headers);

  const briefInfo = brief ? parseBrief(brief, build?.language || "en") : null;
  const title = pubClean(titleFrom(files["index.html"]) || briefInfo?.name || "Uplift site").slice(0, 160);
  const description = pubClean(
    descriptionFrom(files["index.html"])
    || (briefInfo ? `${briefInfo.name}: ${briefInfo.offerings.join(", ")}${briefInfo.city ? ` in ${briefInfo.city}` : ""}.` : "")
    || "A clear, small website made with Uplift.",
  ).slice(0, 320);
  const address = publishedUrl(env, rule.slug);
  const image = `${address}/share.png`;
  for (const name of Object.keys(files)) {
    if (!name.endsWith(".html")) continue;
    files[name] = withHead(files[name], {
      url: name === "index.html" ? `${address}/` : `${address}/${name}`,
      title: name === "index.html" ? title : titleFrom(files[name]) || title,
      description,
      image,
      base: `${address}/`,
    });
    files[name] = credit(files[name], siteOrigin(env), buildInfoLang(build, briefInfo), plan);
  }
  const packed = applySearchPack(files, {
    address,
    briefInfo,
    language: buildInfoLang(build, briefInfo),
    title,
    description,
    siteName: briefInfo?.name || title,
  });
  if (!packed.pack?.written) return pubFailure(500, "SEARCH_PACK", "The site could not be published with its search files. Try again.", headers);
  for (const oldKey of Object.keys(files)) {
    if (!Object.prototype.hasOwnProperty.call(packed.files, oldKey)) delete files[oldKey];
  }
  Object.assign(files, packed.files);
  files["404.html"] = credit(files["404.html"], siteOrigin(env), buildInfoLang(build, briefInfo), plan);
  files["qr.png"] = dataUrl(qrPng(address, 512));
  files["share.png"] = dataUrl(siteShareCardPng({ title, host: address.replace(/^https?:\/\//, ""), url: address }));

  const claim = ownerId ? "" : (suppliedClaim || body.claimKey || pubRandomKey());
  const claimHash = ownerId ? null : await pubHash(claim, "claim");
  if (existing) {
    const sameOwner = ownerId ? existing.owner_id === ownerId : Boolean(claimHash && existing.claim_key_hash === claimHash);
    const freeAgain = !existing.live && Date.parse(existing.updated_at) < Date.now() - OFFLINE_DAYS * 864e5;
    if (!sameOwner && !freeAgain) {
      return pubFailure(409, "TAKEN", "That address is taken. Try another name.", headers);
    }
  }

  const expiresAt = ownerId ? null : new Date(Date.now() + ANON_PUBLISH_HOURS * 3600 * 1000).toISOString();
  const host = pubHost(body.host);
  const payload = {
    slug: rule.slug,
    host: host || null,
    owner_id: ownerId || null,
    build_id: buildId,
    claim_key_hash: claimHash,
    build_version: buildVersion,
    title,
    description,
    files,
    live: true,
    expires_at: expiresAt,
    updated_at: new Date().toISOString(),
  };
  let saved = null;
  if (existing) {
    const response = await pubRest(fetchImpl, env, `upl_published?slug=eq.${encodeURIComponent(rule.slug)}`, {
      method: "PATCH",
      headers: { prefer: "return=representation" },
      body: JSON.stringify(payload),
    });
    if (!response?.ok) return pubFailure(502, "SAVE", "The site could not be published. Try again.", headers);
    const list = await response.json().catch(() => []);
    saved = Array.isArray(list) ? list[0] : null;
  } else {
    const response = await pubRest(fetchImpl, env, "upl_published", {
      method: "POST",
      headers: { prefer: "return=representation" },
      body: JSON.stringify(payload),
    });
    if (!response?.ok) {
      if (response?.status === 409) return pubFailure(409, "TAKEN", "That address is taken. Try another name.", headers);
      return pubFailure(502, "SAVE", "The site could not be published. Try again.", headers);
    }
    const list = await response.json().catch(() => []);
    saved = Array.isArray(list) ? list[0] : null;
  }
  if (!saved) return pubFailure(502, "SAVE", "The site was saved but the answer was empty. Reload your account.", headers);

  if (host) {
    try {
      await pubRest(fetchImpl, env, "rpc/upl_link_published", {
        method: "POST",
        body: JSON.stringify({ p_host: host, p_slug: saved.slug }),
      });
    } catch {
      /* the site is published; the weekly link can catch up next time */
    }
  }

  if (ownerId && free?.supported && free.available && isNewSite) {
    await pubRest(fetchImpl, env, `upl_free_sites?owner_id=eq.${encodeURIComponent(ownerId)}`, {
      method: "PATCH",
      body: JSON.stringify({ used_at: new Date().toISOString(), site_id: saved.id, site_slug: saved.slug }),
    });
  }

  const searchPack = Boolean(packed.pack?.written);
  const answer = {
    ok: true,
    site: publicRow(saved, env),
    claimKey: ownerId ? undefined : claim,
    anon: !ownerId,
    hours: ownerId ? null : ANON_PUBLISH_HOURS,
    freeSite: ownerId ? freeSiteReport({ ...free, available: false, row: { ...(free?.row || {}), used_at: new Date().toISOString(), site_slug: rule.slug } }, env) : null,
    lines: shareLines(env, rule.slug, title, buildInfoLang(build, briefInfo)),
    searchPack,
  };
  if (detailsWanted) {
    answer.details = siteDetails({
      files,
      rhythm: build?.rhythm || null,
      language: buildInfoLang(build, briefInfo),
      thirdParty: build?.third_party || null,
      searchPack,
    });
  }
  return pubJson(answer, 200, headers);
}

function buildInfoLang(build, briefInfo) {
  return build?.language === "de" || briefInfo?.lang === "de" ? "de" : "en";
}

export function shareLines(env, slug, title, lang = "en") {
  const address = publishedUrl(env, slug);
  const name = pubClean(title) || (lang === "de" ? "Meine neue Website" : "My new site");
  if (lang === "de") {
    return {
      whatsapp: `${name} ist online: ${address} — gemacht mit Uplift.`,
      instagram: `${name} ist live. Tippen Sie auf den Link in meinem Profil: ${address}\nGemacht mit Uplift.`,
      short: `${name}: ${address}`,
    };
  }
  return {
    whatsapp: `${name} is online: ${address} — made with Uplift.`,
    instagram: `${name} is live. Tap the link in my bio: ${address}\nMade with Uplift.`,
    short: `${name}: ${address}`,
  };
}

async function serveSite(request, fetchImpl, env, url) {
  const slug = slugify(url.searchParams.get("slug") || "");
  const rawFile = url.searchParams.get("file") || "index.html";
  const row = await findRow(fetchImpl, env, slug);
  if (!row) {
    return new Response(offlineHtml("This site is not here", "The address does not point to a published site. Check the link, or make a new site with Uplift.", "en"), {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
    });
  }
  if (!row.live || isExpired(row)) {
    const message = isExpired(row)
      ? "This free site has ended. The owner can publish it again from Uplift."
      : "The owner took this site offline. The address stays quiet for now.";
    return new Response(offlineHtml("This site is offline", message, "en"), {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
    });
  }
  const files = row.files && typeof row.files === "object" ? row.files : {};
  const safe = safeFile(rawFile);
  const notHere = () => files["404.html"] || offlineHtml("This page is not here", "The address is right, the page is not. Go back to the start.", "en");
  if (!safe) {
    return new Response(notHere(), {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
    });
  }
  let file = safe;
  if (file.endsWith("/")) file += "index.html";
  if (!file.includes(".")) file += ".html";
  if (file === "index" || file === "index/") file = "index.html";
  if (!Object.prototype.hasOwnProperty.call(files, file)) {
    return new Response(notHere(), {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
    });
  }
  const value = files[file];
  if (typeof value !== "string") return new Response("Not found", { status: 404 });
  const isHtml = /\.html?$/i.test(file);
  if (isHtml && request.method === "GET") {
    try {
      const hash = await pubHash(
        request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("cf-connecting-ip") || "unknown",
        "publish",
      );
      await pubRest(fetchImpl, env, "rpc/upl_publish_view", {
        method: "POST",
        body: JSON.stringify({ p_slug: slug, p_host: hostFor(env, slug), p_hash: hash }),
      });
    } catch {
      // A page view must never stop the page.
    }
  }
  const binary = /^data:([^;]+);base64,/i.exec(value);
  const imageFile = /^(?:assets\/)?[^/]+\.(?:png|jpe?g|webp)$/i.test(file);
  if (binary || (imageFile && /^[A-Za-z0-9+/=\s]+$/.test(value))) {
    const type = binary
      ? binary[1]
      : /\.png$/i.test(file) ? "image/png" : /\.webp$/i.test(file) ? "image/webp" : "image/jpeg";
    const base64 = binary ? value.slice(binary[0].length) : value;
    let bytes;
    try {
      const raw = atob(base64);
      bytes = Uint8Array.from(raw, (char) => char.charCodeAt(0));
    } catch {
      return new Response("Not found", { status: 404 });
    }
    return new Response(bytes, {
      status: 200,
      headers: {
        "content-type": type,
        "cache-control": file.endsWith(".png") ? "public, max-age=3600" : "public, max-age=300",
        "x-content-type-options": "nosniff",
      },
    });
  }
  const type = /\.css$/i.test(file) ? "text/css; charset=utf-8"
    : /\.js$/i.test(file) ? "text/javascript; charset=utf-8"
    : /\.xml$/i.test(file) ? "application/xml; charset=utf-8"
    : /\.txt$/i.test(file) ? "text/plain; charset=utf-8"
    : /\.html?$/i.test(file) ? "text/html; charset=utf-8"
    : "application/octet-stream";
  const headers = {
    "content-type": type,
    "cache-control": isHtml ? "public, max-age=30, stale-while-revalidate=30" : "public, max-age=300",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
  };
  if (isHtml) headers["content-security-policy"] = pubHtmlCsp(env);
  return new Response(value, { status: 200, headers });
}

export { hostFor, offlineHtml };
