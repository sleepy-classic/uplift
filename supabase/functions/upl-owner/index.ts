// GENERATED FILE — do not edit by hand.
// Source: shared/version.js + shared/owner.js + supabase/functions/upl-owner/handler.ts
// Rebuild with: npm run bundle

// ---- shared/version.js ----
const UPLIFT_VERSION = "1.51.0";

// ---- shared/owner.js ----
// Uplift — the owner console API. The owner key is checked once. Every console
// route then needs a signed, short-lived session token; the website worker puts
// that token in an HttpOnly cookie. No email, IP or key is returned here.


const DEMOS = ["sommer", "meyer", "feld"];
// The owner accounts. The email is read from a verified session on the server.
const OWNER_EMAILS = ["brojruh@gmail.com"];
const PAGE_SIZE = 50;
const MAX_EXPORT = 5000;
const MAX_FAILURES = 10;
const WINDOW_MS = 10 * 60 * 1000;
const BLOCK_MS = 10 * 60 * 1000;
const SESSION_MS = 12 * 60 * 60 * 1000;
const KINDS = ["page_view", "check", "upgrade_shown", "upgrade_shared", "waitlist", "download"];
const SITE_FIELDS = "id,host,title,score_before,score_after,style,industry,shown_on_wall,featured,took_upgrade,visits,share_id,created_at";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-max-age": "86400",
};

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function failure(status, code, message) {
  return json({ ok: false, error: { code, message } }, status);
}

function envValue(env, name) {
  if (!env) return "";
  if (typeof env.get === "function") return String(env.get(name) || "");
  return String(env[name] || "");
}

function normalizeOwnerKey(value) {
  return String(value ?? "")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

async function constantTimeEqual(a, b) {
  const encoder = new TextEncoder();
  const [left, right] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(String(a || ""))),
    crypto.subtle.digest("SHA-256", encoder.encode(String(b || ""))),
  ]);
  const x = new Uint8Array(left);
  const y = new Uint8Array(right);
  let diff = 0;
  for (let i = 0; i < x.length; i += 1) diff |= x[i] ^ y[i];
  return diff === 0;
}

function clientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const first = forwarded.split(",")[0].trim();
  return (first || request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || "unknown").slice(0, 64);
}

async function ipHash(ip) {
  const data = new TextEncoder().encode(`uplift-owner-v2:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function nextGuard(row, nowMs) {
  const failures = Math.max(0, Number(row?.failures) || 0);
  const blockedUntil = row?.blocked_until || row?.blockedUntil || null;
  const blockedAt = blockedUntil ? Date.parse(blockedUntil) : 0;
  if (blockedAt && blockedAt > nowMs) {
    return { blocked: true, failures, windowStart: row?.window_start || row?.windowStart || new Date(nowMs).toISOString(), blockedUntil, justBlocked: false };
  }
  let start = row?.window_start || row?.windowStart ? Date.parse(row.window_start || row.windowStart) : nowMs;
  if (!Number.isFinite(start) || nowMs - start > WINDOW_MS) {
    start = nowMs;
    return { blocked: false, failures: 1, windowStart: new Date(start).toISOString(), blockedUntil: null, justBlocked: false };
  }
  const next = failures + 1;
  const block = next >= MAX_FAILURES;
  return {
    blocked: false,
    failures: next,
    windowStart: new Date(start).toISOString(),
    blockedUntil: block ? new Date(nowMs + BLOCK_MS).toISOString() : null,
    justBlocked: block,
  };
}

function text(value, max) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Keep the demo copy shape small and predictable. Empty fields are omitted. */
function normalizeCopy(input) {
  const source = input && typeof input === "object" ? input : {};
  const out = {};
  for (const lang of ["de", "en"]) {
    const raw = source[lang];
    if (!raw || typeof raw !== "object") continue;
    const copy = {};
    for (const field of ["name", "tagline", "about", "hours", "phone", "address"]) {
      const value = text(raw[field], field === "about" ? 600 : 160);
      if (value) copy[field] = value;
    }
    if (Array.isArray(raw.items)) {
      const items = [];
      for (const item of raw.items.slice(0, 24)) {
        if (!item || typeof item !== "object") continue;
        const clean = {
          title: text(item.title, 120),
          note: text(item.note, 160),
          price: text(item.price, 40),
        };
        if (clean.title || clean.note || clean.price) items.push(clean);
      }
      copy.items = items;
    }
    if (Object.keys(copy).length) out[lang] = copy;
  }
  return out;
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64url(value) {
  const padded = String(value || "").replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(value || "").length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function hmac(secret, payload) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
}

async function makeToken(secret, nowMs) {
  const body = base64url(new TextEncoder().encode(JSON.stringify({ v: 1, exp: nowMs + SESSION_MS })));
  const signature = base64url(await hmac(secret, body));
  return `${body}.${signature}`;
}

async function verifyToken(token, secret, nowMs) {
  try {
    const [body, signature] = String(token || "").split(".");
    if (!body || !signature) return false;
    const expected = await hmac(secret, body);
    const given = fromBase64url(signature);
    if (given.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < expected.length; i += 1) diff |= expected[i] ^ given[i];
    if (diff !== 0) return false;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64url(body)));
    return payload.v === 1 && Number(payload.exp) > nowMs;
  } catch {
    // A real session token is not an owner token. Never throw on bad input.
    return false;
  }
}

function bearer(request) {
  const header = request.headers.get("authorization") || "";
  return header.replace(/^Bearer\s+/i, "").trim();
}

function ownerEmailSet(env) {
  const extra = envValue(env, "OWNER_EMAILS")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...OWNER_EMAILS, ...extra]);
}

/**
 * Read the email from a Supabase session on the server. The page never sends an
 * email, so a browser cannot claim to be the owner.
 */
async function sessionOwner(fetchImpl, env, request) {
  const token = bearer(request);
  if (!token || token.split(".").length !== 3) return { checked: false, allowed: false, email: "" };
  const base = envValue(env, "SUPABASE_URL").replace(/\/+$/, "");
  const key = envValue(env, "SUPABASE_ANON_KEY") || envValue(env, "SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key) return { checked: true, allowed: false, email: "" };
  try {
    const response = await fetchImpl(`${base}/auth/v1/user`, {
      headers: { apikey: key, authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return { checked: true, allowed: false, email: "" };
    const user = await response.json();
    const email = String(user?.email || "").trim().toLowerCase();
    return { checked: true, allowed: Boolean(email) && ownerEmailSet(env).has(email), email };
  } catch {
    return { checked: true, allowed: false, email: "" };
  }
}

function restHeaders(env, extra = {}) {
  const key = envValue(env, "SUPABASE_SERVICE_ROLE_KEY");
  return { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json", ...extra };
}

async function rest(fetchImpl, env, path, init = {}) {
  const base = envValue(env, "SUPABASE_URL").replace(/\/+$/, "");
  const service = envValue(env, "SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !service) throw new Error("not configured");
  return fetchImpl(`${base}/rest/v1/${path}`, {
    ...init,
    headers: restHeaders(env, init.headers || {}),
    cache: "no-store",
  });
}

async function readGuard(fetchImpl, env, hash) {
  try {
    const response = await rest(fetchImpl, env, `upl_owner_guard?ip=eq.${encodeURIComponent(hash)}&select=failures,window_start,blocked_until&limit=1`);
    if (!response.ok) return null;
    const rows = await response.json();
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  } catch {
    return null;
  }
}

async function writeGuard(fetchImpl, env, hash, next) {
  try {
    const response = await rest(fetchImpl, env, "upl_owner_guard?on_conflict=ip", {
      method: "POST",
      headers: { prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ ip: hash, failures: next.failures, window_start: next.windowStart, blocked_until: next.blockedUntil }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function clearGuard(fetchImpl, env, hash) {
  try {
    await rest(fetchImpl, env, `upl_owner_guard?ip=eq.${encodeURIComponent(hash)}`, { method: "DELETE" });
  } catch {
    // The right key must never be held back by a stale counter.
  }
}

async function publicDemo(fetchImpl, env, demo) {
  if (!DEMOS.includes(demo)) return failure(404, "DEMO", "That demo does not exist.");
  try {
    const response = await rest(fetchImpl, env, `upl_demo_copy?demo=eq.${encodeURIComponent(demo)}&select=copy,updated_at&limit=1`);
    if (!response.ok) return json({ ok: true, demo, copy: null, updatedAt: null });
    const rows = await response.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    return json({ ok: true, demo, copy: row?.copy || null, updatedAt: row?.updated_at || null });
  } catch {
    return json({ ok: true, demo, copy: null, updatedAt: null });
  }
}

async function readSettings(fetchImpl, env) {
  const fallback = { priceLine: "Free to look. 19 € to keep the code.", freeSiteLimit: 10, dailyCheckCap: 600, wallHeadline: "Real shops. Better pages." };
  try {
    const response = await rest(fetchImpl, env, "upl_settings?id=eq.1&select=price_line,free_site_limit,daily_check_cap,wall_headline,updated_at&limit=1");
    if (!response.ok) return fallback;
    const rows = await response.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) return fallback;
    return {
      priceLine: text(row.price_line, 160) || fallback.priceLine,
      freeSiteLimit: Math.min(100, Math.max(1, Number(row.free_site_limit) || fallback.freeSiteLimit)),
      dailyCheckCap: Math.min(10000, Math.max(1, Number(row.daily_check_cap) || fallback.dailyCheckCap)),
      wallHeadline: text(row.wall_headline, 120) || fallback.wallHeadline,
    };
  } catch {
    return fallback;
  }
}

async function readStats(fetchImpl, env) {
  const base = envValue(env, "SUPABASE_URL").replace(/\/+$/, "");
  try {
    const response = await fetchImpl(`${base}/functions/v1/upl-stats?owner=${Date.now()}`, {
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

async function readSeries(fetchImpl, env) {
  try {
    const response = await rest(fetchImpl, env, "rpc/upl_owner_series", {
      method: "POST",
      body: JSON.stringify({ p_days: 30 }),
    });
    if (!response.ok) return { checks: [], upgrades: [] };
    const body = await response.json();
    return {
      checks: Array.isArray(body?.checks) ? body.checks : [],
      upgrades: Array.isArray(body?.upgrades) ? body.upgrades : [],
    };
  } catch {
    return { checks: [], upgrades: [] };
  }
}

function cleanSite(row) {
  return {
    id: row.id,
    host: row.host,
    title: row.title || row.host,
    scoreBefore: Number(row.score_before) || 0,
    scoreAfter: Number(row.score_after) || 0,
    style: row.style || "brand",
    industry: row.industry || "",
    shown: row.shown_on_wall !== false,
    featured: Boolean(row.featured),
    tookUpgrade: Boolean(row.took_upgrade),
    visits: Number(row.visits) || 0,
    shareId: row.share_id || "",
    createdAt: row.created_at,
  };
}

async function readSites(fetchImpl, env) {
  const response = await rest(fetchImpl, env, `upl_sites?select=${SITE_FIELDS}&order=featured.desc,created_at.desc&limit=1000`);
  if (!response.ok) return null;
  const rows = await response.json();
  return (Array.isArray(rows) ? rows : []).map(cleanSite);
}

/** The three demo pages and the words inside them. */
async function readDemos(fetchImpl, env) {
  let rows = [];
  try {
    const response = await rest(fetchImpl, env, "upl_demo_copy?select=demo,copy,updated_at&order=demo.asc");
    if (response.ok) rows = await response.json();
  } catch {
    rows = [];
  }
  const seen = new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    seen.set(String(row.demo), {
      demo: String(row.demo),
      name: text(row.copy?.en?.name || row.copy?.de?.name, 80) || "Demo page",
      languages: ["de", "en"].filter((code) => Boolean(row.copy?.[code])),
      updatedAt: row.updated_at || null,
      url: `/demos/${encodeURIComponent(String(row.demo))}/`,
    });
  }
  for (const demo of DEMOS) {
    if (!seen.has(demo)) seen.set(demo, { demo, name: "Demo page", languages: [], updatedAt: null, url: `/demos/${demo}/` });
  }
  return json({ ok: true, demos: [...seen.values()] });
}

/** The newest builds, with the account name when there is one. */
async function readBuilds(fetchImpl, env) {
  let rows = [];
  let profiles = [];
  try {
    const [builds, people] = await Promise.all([
      rest(fetchImpl, env, "upl_builds?select=id,owner_id,style,language,score,version,created_at,expires_at&order=created_at.desc&limit=100"),
      rest(fetchImpl, env, "upl_profiles?select=id,name&limit=1000"),
    ]);
    if (builds.ok) rows = await builds.json();
    if (people.ok) profiles = await people.json();
  } catch {
    return failure(502, "UPSTREAM", "The builds could not be read.");
  }
  const names = new Map((Array.isArray(profiles) ? profiles : []).map((row) => [row.id, row.name]));
  const now = Date.now();
  const list = (Array.isArray(rows) ? rows : []).map((row) => ({
    id: String(row.id),
    style: row.style || "brand",
    language: row.language || "de",
    score: Number(row.score) || 0,
    version: Number(row.version) || 1,
    owner: row.owner_id ? names.get(row.owner_id) || "Account" : "Guest",
    createdAt: row.created_at,
    live: Boolean(row.expires_at && Date.parse(row.expires_at) > now),
  }));
  return json({ ok: true, builds: list, total: list.length });
}

/** The people with an account. No emails leave the auth server. */
async function readAccounts(fetchImpl, env) {
  let rows = [];
  try {
    const response = await rest(fetchImpl, env, "upl_profiles?select=id,name,plan,created_at&order=created_at.desc&limit=200");
    if (!response.ok) return failure(502, "UPSTREAM", "The accounts could not be read.");
    rows = await response.json();
  } catch {
    return failure(502, "UPSTREAM", "The accounts could not be read.");
  }
  const accounts = (Array.isArray(rows) ? rows : []).map((row) => ({
    id: String(row.id),
    name: text(row.name, 80) || "Account",
    plan: row.plan === "premium" ? "premium" : "free",
    createdAt: row.created_at,
  }));
  return json({ ok: true, accounts, total: accounts.length });
}

async function updateSite(fetchImpl, env, body) {
  const id = String(body?.id || "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return failure(400, "SITE", "Choose a site first.");
  }
  const patch = {};
  if (typeof body.title === "string") {
    const title = text(body.title, 120);
    if (!title) return failure(400, "TITLE", "The title cannot be empty.");
    patch.title = title;
  }
  if (typeof body.industry === "string") patch.industry = text(body.industry, 40);
  if (typeof body.shown === "boolean") patch.shown_on_wall = body.shown;
  if (typeof body.featured === "boolean") patch.featured = body.featured;
  if (!Object.keys(patch).length) return failure(400, "SITE", "There is nothing to change.");

  try {
    const response = await rest(fetchImpl, env, `upl_sites?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { prefer: "return=representation" },
      body: JSON.stringify(patch),
    });
    if (!response.ok) return failure(502, "SITE", "The site was not changed. Try again.");
    const rows = await response.json();
    if (!Array.isArray(rows) || !rows[0]) return failure(404, "SITE", "That site is not here any more.");
    return json({ ok: true, site: cleanSite(rows[0]) });
  } catch {
    return failure(502, "SITE", "The site was not changed. Try again.");
  }
}

async function deleteSite(fetchImpl, env, body) {
  const id = String(body?.id || "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return failure(400, "SITE", "Choose a site first.");
  }
  try {
    const response = await rest(fetchImpl, env, `upl_sites?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!response.ok) return failure(502, "SITE", "The site was not deleted. Try again.");
    return json({ ok: true });
  } catch {
    return failure(502, "SITE", "The site was not deleted. Try again.");
  }
}

function waitlistQuery(requestUrl, { exportAll = false } = {}) {
  const q = (requestUrl.searchParams.get("q") || "").replace(/[(),]/g, " ").trim().slice(0, 80);
  const requested = Number(requestUrl.searchParams.get("page") || "1");
  const page = Number.isFinite(requested) ? Math.min(10000, Math.max(1, Math.floor(requested))) : 1;
  const limit = exportAll ? MAX_EXPORT : PAGE_SIZE;
  const offset = exportAll ? 0 : (page - 1) * PAGE_SIZE;
  let path = `upl_waitlist?select=email,host,source,created_at,contacted_at&order=created_at.desc&limit=${limit}&offset=${offset}`;
  if (q) {
    const term = encodeURIComponent(`*${q}*`);
    path += `&or=(email.ilike.${term},host.ilike.${term},source.ilike.${term})`;
  }
  return { path, page, q };
}

async function readWaitlist(fetchImpl, env, requestUrl) {
  const all = requestUrl.searchParams.get("all") === "1";
  const { path, page } = waitlistQuery(requestUrl, { exportAll: all });
  let response;
  try {
    response = await rest(fetchImpl, env, path, { headers: { prefer: "count=exact" } });
  } catch {
    return failure(502, "UPSTREAM", "The waitlist could not be read.");
  }
  if (!response.ok) return failure(502, "UPSTREAM", "The waitlist could not be read.");

  const rows = await response.json().catch(() => []);
  const range = response.headers.get("content-range") || "";
  const total = Number(range.split("/").pop());
  const cleanRows = (Array.isArray(rows) ? rows : []).map((row) => ({
    email: row.email,
    host: row.host || "",
    date: row.created_at,
    source: row.source || "landing",
    contacted: Boolean(row.contacted_at),
  }));
  return json({
    ok: true,
    rows: cleanRows,
    total: Number.isFinite(total) ? total : cleanRows.length,
    page,
    pages: all ? 1 : Math.max(1, Math.ceil((Number.isFinite(total) ? total : cleanRows.length) / PAGE_SIZE)),
    pageSize: all ? cleanRows.length : PAGE_SIZE,
  });
}

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

async function downloadWaitlist(fetchImpl, env, requestUrl, nowIso) {
  const { path } = waitlistQuery(requestUrl, { exportAll: true });
  let response;
  try {
    response = await rest(fetchImpl, env, path);
  } catch {
    return failure(502, "UPSTREAM", "The waitlist could not be read.");
  }
  if (!response.ok) return failure(502, "UPSTREAM", "The waitlist could not be read.");
  const rows = await response.json().catch(() => []);
  const lines = ["email,host,date,source,contacted"];
  for (const row of Array.isArray(rows) ? rows : []) {
    lines.push([
      row.email,
      row.host || "",
      row.created_at || "",
      row.source || "landing",
      row.contacted_at ? "yes" : "no",
    ].map(csvCell).join(","));
  }
  const date = String(nowIso).slice(0, 10);
  return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
    status: 200,
    headers: {
      ...CORS,
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="uplift-waitlist-${date}.csv"`,
      "cache-control": "no-store",
    },
  });
}

async function contactWaitlist(fetchImpl, env, body, nowIso) {
  const email = String(body?.email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email) || email.length > 254) {
    return failure(400, "EMAIL", "Choose a waitlist row first.");
  }
  const contacted = body?.contacted !== false;
  try {
    const response = await rest(fetchImpl, env, `upl_waitlist?email=eq.${encodeURIComponent(email)}`, {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({ contacted_at: contacted ? nowIso : null }),
    });
    if (!response.ok) return failure(502, "WAITLIST", "That row was not changed. Try again.");
    return json({ ok: true, email, contacted });
  } catch {
    return failure(502, "WAITLIST", "That row was not changed. Try again.");
  }
}

async function readInbox(fetchImpl, env, requestUrl) {
  const kind = KINDS.includes(requestUrl.searchParams.get("kind") || "") ? requestUrl.searchParams.get("kind") : "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(requestUrl.searchParams.get("day") || "") ? requestUrl.searchParams.get("day") : "";
  let path = "upl_events?select=id,kind,host,created_at,score_before,score_after,style,took_upgrade&order=created_at.desc&limit=200";
  if (kind) path += `&kind=eq.${kind}`;
  if (day) {
    const next = new Date(`${day}T00:00:00.000Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    path += `&created_at=gte.${day}T00:00:00.000Z&created_at=lt.${next.toISOString()}`;
  }

  let events;
  let sites;
  try {
    const [eventResponse, siteResponse] = await Promise.all([
      rest(fetchImpl, env, path),
      rest(fetchImpl, env, `upl_sites?select=${SITE_FIELDS}&order=created_at.desc&limit=1000`),
    ]);
    if (!eventResponse.ok || !siteResponse.ok) return failure(502, "UPSTREAM", "The inbox could not be read.");
    events = await eventResponse.json();
    sites = await siteResponse.json();
  } catch {
    return failure(502, "UPSTREAM", "The inbox could not be read.");
  }

  const byHost = new Map();
  for (const site of Array.isArray(sites) ? sites : []) {
    if (!byHost.has(site.host)) byHost.set(site.host, site);
  }

  const items = (Array.isArray(events) ? events : []).map((event) => {
    const site = byHost.get(event.host) || null;
    return {
      id: String(event.id),
      kind: event.kind,
      host: event.host || site?.host || "",
      title: site?.title || "",
      when: event.created_at,
      scoreBefore: event.score_before ?? site?.score_before ?? null,
      scoreAfter: event.score_after ?? site?.score_after ?? null,
      style: event.style || site?.style || "",
      tookUpgrade: event.took_upgrade ?? site?.took_upgrade ?? false,
      shown: site ? site.shown_on_wall !== false : true,
      wallSiteId: site?.id || "",
      shareId: site?.share_id || "",
    };
  });
  return json({ ok: true, items, filters: { kind, day }, generatedAt: new Date().toISOString() });
}

async function readPublished(fetchImpl, env) {
  const response = await rest(
    fetchImpl,
    env,
    "upl_published?select=slug,owner_id,build_version,title,views,live,expires_at,created_at,updated_at&order=updated_at.desc&limit=1000",
  );
  if (!response.ok) return null;
  let rows = [];
  try {
    rows = await response.json();
  } catch {
    return null;
  }
  if (!Array.isArray(rows)) return null;
  const owners = [...new Set(rows.map((row) => row.owner_id).filter(Boolean))];
  const names = new Map();
  if (owners.length) {
    try {
      const profile = await rest(
        fetchImpl,
        env,
        `upl_profiles?id=in.(${owners.map((id) => encodeURIComponent(id)).join(",")})&select=id,name`,
      );
      if (profile.ok) {
        for (const row of await profile.json()) if (row?.id) names.set(row.id, row.name);
      }
    } catch {
      // The address and the views still render without a display name.
    }
  }
  const origin = (envValue(env, "PUBLIC_ORIGIN") || "https://uplift-nro00c.freebuff.site").replace(/\/+$/, "");
  const now = Date.now();
  const sites = rows
    .filter((row) => row.live && (!row.expires_at || Date.parse(row.expires_at) > now))
    .map((row) => ({
      slug: row.slug,
      address: `${origin}/s/${row.slug}`,
      title: row.title || row.slug,
      version: Number(row.build_version) || 1,
      views: Number(row.views) || 0,
      owner: row.owner_id ? names.get(row.owner_id) || "Account" : "Guest · 24 hours",
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  let freeSites = [];
  try {
    const freeResponse = await rest(
      fetchImpl,
      env,
      "upl_free_sites?select=owner_id,email_hash,granted_at,used_at,site_slug&order=granted_at.desc&limit=50",
    );
    if (freeResponse.ok) {
      const list = await freeResponse.json();
      if (Array.isArray(list)) {
        freeSites = list.map((row) => ({
          owner: row.owner_id ? names.get(row.owner_id) || "Account" : "Deleted account",
          emailHash: String(row.email_hash || "").slice(0, 10),
          grantedAt: row.granted_at,
          usedAt: row.used_at,
          siteSlug: row.site_slug || "",
        }));
      }
    }
  } catch {
    // The console still works before migration 0012 is applied.
  }
  return { sites, taken: rows.length, freeSites, freeUsed: freeSites.filter((row) => row.usedAt).length };
}

async function readLinks(fetchImpl, env) {
  const [listed, counted] = await Promise.all([
    rest(
      fetchImpl,
      env,
      "upl_links?select=discord_id,discord_name,created_at&discord_id=not.is.null&order=created_at.desc&limit=20",
    ),
    rest(fetchImpl, env, "upl_links?select=id&discord_id=not.is.null&limit=1000"),
  ]);
  if (!listed.ok || !counted.ok) return null;
  let rows;
  let all;
  try {
    rows = await listed.json();
    all = await counted.json();
  } catch {
    return null;
  }
  if (!Array.isArray(rows) || !Array.isArray(all)) return null;
  return {
    linked: all.length,
    links: rows.map((row) => ({
      discordId: row.discord_id,
      discordName: text(row.discord_name, 80) || "Discord user",
      createdAt: row.created_at,
    })),
  };
}

async function unlinkLink(fetchImpl, env, body) {
  const discordId = text(body.discordId, 64);
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(discordId)) return failure(400, "DISCORD", "Choose a linked Discord account.");
  const response = await rest(fetchImpl, env, `upl_links?discord_id=eq.${encodeURIComponent(discordId)}`, {
    method: "DELETE",
  });
  if (!response.ok) return failure(502, "SAVE", "The Discord link could not be removed.");
  return json({ ok: true });
}

async function setPublishedOffline(fetchImpl, env, body) {
  const slug = text(body.slug, 40).toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return failure(400, "SLUG", "Choose a published address.");
  const response = await rest(fetchImpl, env, `upl_published?slug=eq.${encodeURIComponent(slug)}`, {
    method: "PATCH",
    headers: { prefer: "return=minimal" },
    body: JSON.stringify({ live: false, updated_at: new Date().toISOString() }),
  });
  if (!response.ok) return failure(502, "SAVE", "The site could not be taken offline.");
  return json({ ok: true, live: false });
}

const ROOM_DAY = 24 * 60 * 60 * 1000;

function inWindow(value, from, to) {
  const at = Date.parse(value || "");
  return Number.isFinite(at) && at >= from && at < to;
}

function dayKey(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

/** The four numbers, seven daily bars and the last ten published sites. */
async function readRoom(fetchImpl, env, nowMs) {
  const weekAgo = nowMs - 7 * ROOM_DAY;
  const twoWeeksAgo = nowMs - 14 * ROOM_DAY;
  const [published, sites, profiles, free] = await Promise.all([
    rest(fetchImpl, env, "upl_published?select=slug,host,live,expires_at,created_at&order=created_at.desc&limit=3000"),
    rest(fetchImpl, env, "upl_sites?select=host,style,score_before,score_after,slug,created_at,took_upgrade&order=created_at.desc&limit=3000"),
    rest(fetchImpl, env, "upl_profiles?select=created_at&limit=3000"),
    rest(fetchImpl, env, "upl_free_sites?select=used_at&limit=3000"),
  ]);
  if (!published.ok && !sites.ok && !profiles.ok && !free.ok) return null;
  const read = async (response) => {
    if (!response.ok) return [];
    try {
      const body = await response.json();
      return Array.isArray(body) ? body : [];
    } catch {
      return [];
    }
  };
  const [publishedRows, siteRows, profileRows, freeRows] = await Promise.all([
    read(published),
    read(sites),
    read(profiles),
    read(free),
  ]);
  const upgrades = siteRows.filter((row) => row.took_upgrade);
  const usedFree = freeRows.filter((row) => row.used_at);
  const countWindow = (rows, field, from, to) => rows.filter((row) => inWindow(row[field], from, to)).length;

  const days = [];
  const today = new Date(nowMs);
  const cursor = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  for (let i = 6; i >= 0; i -= 1) {
    const key = new Date(cursor - i * ROOM_DAY).toISOString().slice(0, 10);
    days.push({
      date: key,
      upgrades: upgrades.filter((row) => dayKey(row.created_at) === key).length,
      publishes: publishedRows.filter((row) => dayKey(row.created_at) === key).length,
    });
  }

  const siteBySlug = new Map();
  for (const row of siteRows) if (row.slug) siteBySlug.set(row.slug, row);
  const liveRows = publishedRows.filter((row) => row.live !== false && (!row.expires_at || Date.parse(row.expires_at) > nowMs));
  const recent = liveRows.slice(0, 10).map((row) => {
    const site = siteBySlug.get(row.slug);
    return {
      host: row.host || site?.host || "",
      slug: row.slug,
      style: site?.style || "",
      before: site?.score_before ?? null,
      after: site?.score_after ?? null,
      publishedAt: row.created_at,
    };
  });

  return {
    publishedAll: publishedRows.length,
    publishedWeek: countWindow(publishedRows, "created_at", weekAgo, nowMs),
    publishedPrev: countWindow(publishedRows, "created_at", twoWeeksAgo, weekAgo),
    upgradesWeek: countWindow(upgrades, "created_at", weekAgo, nowMs),
    upgradesPrev: countWindow(upgrades, "created_at", twoWeeksAgo, weekAgo),
    signupsWeek: countWindow(profileRows, "created_at", weekAgo, nowMs),
    signupsPrev: countWindow(profileRows, "created_at", twoWeeksAgo, weekAgo),
    freeUsed: usedFree.length,
    freeWeek: countWindow(usedFree, "used_at", weekAgo, nowMs),
    freePrev: countWindow(usedFree, "used_at", twoWeeksAgo, weekAgo),
    daily: days,
    recent,
  };
}

/** The same ranking the /best build uses: gain first, then the better page. */
async function buildBest(fetchImpl, env, nowIso) {
  let response;
  try {
    response = await rest(fetchImpl, env, "upl_best_week?select=host,score_before,score_after,style&limit=1000");
  } catch {
    return failure(502, "UPSTREAM", "The best week could not be read.");
  }
  if (!response.ok) return failure(502, "UPSTREAM", "The best week could not be read.");
  let rows = [];
  try {
    rows = await response.json();
  } catch {
    rows = [];
  }
  const ranked = (Array.isArray(rows) ? rows : [])
    .filter((row) => row && row.host)
    .map((row) => ({
      host: String(row.host),
      style: String(row.style || ""),
      before: Number(row.score_before) || 0,
      after: Number(row.score_after) || 0,
    }))
    .sort((a, b) => b.after - b.before - (a.after - a.before) || b.after - a.after);
  const top = ranked[0] || null;
  return json({
    ok: true,
    count: ranked.length,
    top: top ? { ...top, gain: top.after - top.before } : null,
    builtAt: nowIso,
  });
}

async function dashboard(fetchImpl, env, nowIso) {
  const [stats, series, settings, room] = await Promise.all([
    readStats(fetchImpl, env),
    readSeries(fetchImpl, env),
    readSettings(fetchImpl, env),
    readRoom(fetchImpl, env, Date.parse(nowIso)),
  ]);
  return json({ ok: true, stats, series, room, settings, generatedAt: nowIso });
}

async function saveSettings(fetchImpl, env, body, nowIso) {
  const current = await readSettings(fetchImpl, env);
  const priceLine = body.priceLine === undefined ? current.priceLine : text(body.priceLine, 160);
  const wallHeadline = body.wallHeadline === undefined ? current.wallHeadline : text(body.wallHeadline, 120);
  const freeSiteLimit = body.freeSiteLimit === undefined ? current.freeSiteLimit : Math.round(Number(body.freeSiteLimit));
  const dailyCheckCap = body.dailyCheckCap === undefined ? current.dailyCheckCap : Math.round(Number(body.dailyCheckCap));
  if (!priceLine) return failure(400, "SETTING", "The price line cannot be empty.");
  if (!wallHeadline) return failure(400, "SETTING", "The wall headline cannot be empty.");
  if (!Number.isFinite(freeSiteLimit) || freeSiteLimit < 1 || freeSiteLimit > 100) {
    return failure(400, "SETTING", "The site limit must be between 1 and 100.");
  }
  if (!Number.isFinite(dailyCheckCap) || dailyCheckCap < 1 || dailyCheckCap > 10000) {
    return failure(400, "SETTING", "The daily check cap must be between 1 and 10000.");
  }

  const row = {
    price_line: priceLine,
    free_site_limit: freeSiteLimit,
    daily_check_cap: dailyCheckCap,
    wall_headline: wallHeadline,
    updated_at: nowIso,
  };
  try {
    const response = await rest(fetchImpl, env, "upl_settings?on_conflict=id", {
      method: "POST",
      headers: { prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({ id: 1, ...row }),
    });
    if (!response.ok) return failure(502, "SETTING", "The settings were not saved. Try again.");
    return json({ ok: true, settings: { priceLine, freeSiteLimit, dailyCheckCap, wallHeadline } });
  } catch {
    return failure(502, "SETTING", "The settings were not saved. Try again.");
  }
}

async function handleOwner(request, deps = {}) {
  const env = deps.env;
  const fetchImpl = deps.fetch || fetch;
  const nowMs = deps.now ? deps.now() : Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const url = new URL(request.url);

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

  // Public demo copy. No key, no console data.
  const demo = url.searchParams.get("demo");
  if (request.method === "GET" && demo) return publicDemo(fetchImpl, env, demo);

  const action = url.searchParams.get("action") || "";
  if (request.method === "GET" && action === "health") return json({ ok: true, version: UPLIFT_VERSION });

  const expected = normalizeOwnerKey(envValue(env, "OWNER_KEY"));
  const ip = clientIp(request);
  const hash = deps.hashIp ? await deps.hashIp(ip) : await ipHash(ip);

  if (request.method === "POST" && action === "login") {
    if (!expected) return failure(503, "NOT_CONFIGURED", "The owner key is not set on the server.");
    let body = {};
    try {
      body = await request.json();
    } catch {
      return failure(400, "BAD_BODY", "Send the key in a JSON body.");
    }
    const supplied = normalizeOwnerKey(body?.key);
    const guard = await readGuard(fetchImpl, env, hash);
    const blockedAt = guard?.blocked_until ? Date.parse(guard.blocked_until) : 0;
    if (blockedAt && blockedAt > nowMs) {
      return failure(429, "RATE_LIMIT", "Too many wrong keys. Wait ten minutes, then try again.");
    }
    if (!(await constantTimeEqual(supplied, expected))) {
      const next = nextGuard(guard, nowMs);
      await writeGuard(fetchImpl, env, hash, next);
      if (deps.sleep) await deps.sleep(1000);
      else await new Promise((resolve) => setTimeout(resolve, 1000));
      return failure(401, "KEY", "That key is not right. Check it and try again.");
    }
    await clearGuard(fetchImpl, env, hash);
    const token = await makeToken(expected, nowMs);
    return json({ ok: true, token, expiresAt: new Date(nowMs + SESSION_MS).toISOString() });
  }

  const token = bearer(request);
  const keyOwner = Boolean(expected) && Boolean(token) && (await verifyToken(token, expected, nowMs));
  let via = keyOwner ? "key" : "";
  let checkedSession = false;
  if (!keyOwner) {
    const session = await sessionOwner(fetchImpl, env, request);
    checkedSession = session.checked;
    if (session.allowed) via = "account";
    else if (checkedSession) return failure(403, "NOT_OWNER", "This account is not the owner.");
    else return failure(401, "SIGNIN", "Sign in as owner first.");
  }

  if (request.method === "GET" && action === "session") return json({ ok: true, owner: true, via });
  if (request.method === "POST" && action === "logout") return json({ ok: true });
  if (request.method === "GET" && action === "dashboard") return dashboard(fetchImpl, env, nowIso);
  if (request.method === "GET" && action === "sites") {
    const sites = await readSites(fetchImpl, env);
    if (!sites) return failure(502, "UPSTREAM", "The sites could not be read.");
    return json({ ok: true, sites });
  }
  if (request.method === "GET" && action === "waitlist") {
    if (url.searchParams.get("format") === "csv") return downloadWaitlist(fetchImpl, env, url, nowIso);
    return readWaitlist(fetchImpl, env, url);
  }
  if (request.method === "GET" && action === "inbox") return readInbox(fetchImpl, env, url);
  if (request.method === "GET" && action === "published") {
    const published = await readPublished(fetchImpl, env);
    if (!published) return failure(502, "UPSTREAM", "The published sites could not be read.");
    return json({ ok: true, ...published });
  }
  if (request.method === "GET" && action === "links") {
    const links = await readLinks(fetchImpl, env);
    if (!links) return failure(502, "UPSTREAM", "The Discord links could not be read.");
    return json({ ok: true, ...links });
  }
  if (request.method === "GET" && action === "demos") return readDemos(fetchImpl, env);
  if (request.method === "GET" && action === "builds") return readBuilds(fetchImpl, env);
  if (request.method === "GET" && action === "accounts") return readAccounts(fetchImpl, env);

  if (request.method === "POST") {
    let body = {};
    try {
      body = await request.json();
    } catch {
      return failure(400, "BAD_BODY", "Send a JSON body.");
    }
    if (body.action === "site") return updateSite(fetchImpl, env, body);
    if (body.action === "delete-site") return deleteSite(fetchImpl, env, body);
    if (body.action === "waitlist-contact") return contactWaitlist(fetchImpl, env, body, nowIso);
    if (body.action === "settings") return saveSettings(fetchImpl, env, body, nowIso);
    if (body.action === "published-offline") return setPublishedOffline(fetchImpl, env, body);
    if (body.action === "link-unlink") return unlinkLink(fetchImpl, env, body);
    if (body.action === "best-build") return buildBest(fetchImpl, env, nowIso);
    return failure(400, "ACTION", "Unknown action.");
  }

  return failure(405, "METHOD", "Use GET or POST.");
}

// ---- handler ----
// Uplift — upl-owner. The private owner API and the public demo copy.
// OWNER_KEY and SUPABASE_SERVICE_ROLE_KEY come from Supabase secrets.
// Build with: npm run bundle


Deno.serve((request: Request) =>
  handleOwner(request, {
    env: { get: (name: string) => Deno.env.get(name) },
    fetch,
  }),
);
