// Uplift — static site worker for Freebuff Sites.
// Two clean routes need a small hop: shared pages (stored HTML) and the public
// wall (one generated page per host). The site pages themselves are static.

const SUPABASE = "https://lwxtgbleoysggleccprd.supabase.co";
const STATS = `${SUPABASE}/functions/v1/upl-stats`;
export const NUMBERS_CACHE_SECONDS = 120;
let numbersCache = { at: 0, payload: null };
export function clearNumbersCache() {
  numbersCache = { at: 0, payload: null };
}
const OWNER = `${SUPABASE}/functions/v1/upl-owner`;
const BUILD = `${SUPABASE}/functions/v1/upl-build`;
const PUBLISH = `${SUPABASE}/functions/v1/upl-publish`;
const CARD = `${SUPABASE}/functions/v1/upl-card`;
const WALL = `${SUPABASE}/functions/v1/upl-wall`;
const WALL_COOKIE = "upl_wall_device";
const WALL_COOKIE_MAX_AGE = 365 * 24 * 60 * 60;
const OWNER_COOKIE = "upl_owner_session";
const OWNER_MAX_AGE = 12 * 60 * 60;
const BUILD_COOKIE = "upl_build";
const BUILD_MAX_AGE = 24 * 60 * 60;
const FOR_SLUGS = ["gastronomie", "handwerk", "friseur", "praxis", "shop"];
const HTML_CSP =
  "sandbox allow-scripts allow-forms allow-popups allow-top-navigation-by-user-activation; default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'";
const PUBLISHED_CSP = `default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' ${SUPABASE}; base-uri 'self'; form-action 'self'`;

function hasVisitCookie(request) {
  return /(?:^|;\s*)upl_sess=1(?:;|$)/.test(request.headers.get("cookie") || "");
}

function readCookie(request, name) {
  const match = (request.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : "";
}

function ownerCookie(token, maxAge = OWNER_MAX_AGE) {
  return `${OWNER_COOKIE}=${encodeURIComponent(token)}; Max-Age=${maxAge}; Path=/owner; HttpOnly; Secure; SameSite=Lax`;
}

function buildCookie(token, maxAge = BUILD_MAX_AGE) {
  // Path=/ so the publish door can see the same HttpOnly build key. The key is
  // still unreadable by page scripts.
  return `${BUILD_COOKIE}=${encodeURIComponent(token)}; Max-Age=${maxAge}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

function numbersJson(payload, state) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${NUMBERS_CACHE_SECONDS}, s-maxage=${NUMBERS_CACHE_SECONDS}, stale-while-revalidate=30`,
      "x-uplift-cache": state,
    },
  });
}

async function numbersApi(request) {
  if (request.method !== "GET") {
    return ownerJson({ ok: false, error: { code: "METHOD", message: "Use GET for the numbers." } }, 405);
  }
  const now = Date.now();
  if (numbersCache.payload && now - numbersCache.at < NUMBERS_CACHE_SECONDS * 1000) {
    return numbersJson(numbersCache.payload, "hit");
  }
  let upstream;
  try {
    upstream = await fetch(STATS, { headers: { accept: "application/json" }, cache: "no-store" });
  } catch {
    return ownerJson({ ok: false, error: { code: "UPSTREAM", message: "The numbers are not reachable just now." } }, 502);
  }
  if (!upstream.ok) {
    return ownerJson({ ok: false, error: { code: "UPSTREAM", message: "The numbers are not reachable just now." } }, 502);
  }
  let payload;
  try {
    payload = await upstream.json();
  } catch {
    return ownerJson({ ok: false, error: { code: "UPSTREAM", message: "The numbers sent no answer." } }, 502);
  }
  if (!payload || typeof payload !== "object") {
    return ownerJson({ ok: false, error: { code: "UPSTREAM", message: "The numbers sent no answer." } }, 502);
  }
  numbersCache = { at: now, payload };
  return numbersJson(payload, "miss");
}

function ownerJson(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function ownerNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? new Intl.NumberFormat("en").format(number) : "—";
}

function ownerNoScriptValues(dashboard) {
  const stats = dashboard?.stats || {};
  const visitors = stats.visitors || {};
  const checks = stats.checks || {};
  const upgrades = stats.upgrades || {};
  const before = Number(stats.avgScoreBefore) || 0;
  const after = Number(stats.avgScoreAfter) || 0;
  return {
    __OWNER_VISITORS_TODAY__: ownerNumber(visitors.today),
    __OWNER_VISITORS_WEEK__: ownerNumber(visitors.week),
    __OWNER_VISITORS_TOTAL__: ownerNumber(visitors.total),
    __OWNER_CHECKS_TODAY__: ownerNumber(checks.today),
    __OWNER_CHECKS_TOTAL__: ownerNumber(checks.total),
    __OWNER_UPGRADES_TOTAL__: ownerNumber(upgrades.total),
    __OWNER_SHARES__: ownerNumber(stats.shares),
    __OWNER_DOWNLOADS__: ownerNumber(stats.downloads),
    __OWNER_WAITLIST__: ownerNumber(stats.waitlist),
    __OWNER_AVG_BEFORE__: ownerNumber(before),
    __OWNER_AVG_AFTER__: ownerNumber(after),
    __OWNER_AVG_GAIN__: ownerNumber(after - before),
    __OWNER_UPDATED__: dashboard?.generatedAt ? new Date(dashboard.generatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—",
  };
}

async function ownerPage(env, url, request) {
  const page = await env.ASSETS.fetch(new URL("/owner.html", url.origin).toString());
  if (!page.ok) return null;
  const token = readCookie(request, OWNER_COOKIE);
  let dashboard = null;
  if (token) {
    try {
      const response = await fetch(`${OWNER}?action=dashboard`, {
        headers: { authorization: `Bearer ${token}`, accept: "application/json" },
        cache: "no-store",
      });
      if (response.ok) dashboard = await response.json();
    } catch {
      dashboard = null;
    }
  }
  let html = await page.text();
  const values = ownerNoScriptValues(dashboard);
  for (const [placeholder, value] of Object.entries(values)) html = html.replaceAll(placeholder, value);
  html = html.replaceAll(/__OWNER_[A-Z_]+__/g, "—");
  const headers = new Headers(page.headers);
  headers.set("x-robots-tag", "noindex, nofollow");
  headers.set("cache-control", "private, no-cache");
  return new Response(html, { status: page.status, headers });
}

async function buildApi(request, env, url) {
  const method = request.method.toUpperCase();
  const body = method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();
  const headers = new Headers({ accept: request.headers.get("accept") || "application/json" });
  if (body) headers.set("content-type", request.headers.get("content-type") || "application/json");
  const auth = request.headers.get("authorization");
  if (auth) headers.set("authorization", auth);
  const cookieKey = readCookie(request, BUILD_COOKIE);
  if (cookieKey) headers.set("x-uplift-build", cookieKey);

  let upstream;
  try {
    upstream = await fetch(`${BUILD}?${url.searchParams.toString()}`, {
      method,
      headers,
      body,
      cache: "no-store",
    });
  } catch {
    return ownerJson({ ok: false, error: { code: "UPSTREAM", message: "The builder is not reachable just now." } }, 502);
  }

  const content = upstream.headers.get("content-type") || "application/json; charset=utf-8";
  const newHeaders = {
    "content-type": content,
    "cache-control": "no-store",
    ...(upstream.headers.get("content-disposition") ? { "content-disposition": upstream.headers.get("content-disposition") } : {}),
  };
  const action = url.searchParams.get("action") || "";
  if (action === "build" && content.includes("application/x-ndjson")) {
    // Stream progress lines through untouched, but redact the signed-out key
    // from the final done line and hand it to the browser as the HttpOnly cookie.
    const streamKey = upstream.headers.get("x-uplift-build-key") || "";
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
    let buffer = "";
    const cleanLine = (line) => {
      if (!line.includes("\"done\"") || !line.includes("buildKey")) return line;
      try {
        const event = JSON.parse(line);
        if (event?.type === "done" && event.payload && typeof event.payload === "object") {
          delete event.payload.buildKey;
          return `${JSON.stringify(event)}\n`;
        }
      } catch {
        /* leave the line as the function sent it */
      }
      return line;
    };
    const transform = new TransformStream({
      transform(chunk, controller) {
        buffer += decoder.decode(chunk, { stream: true });
        let cut = buffer.indexOf("\n");
        while (cut >= 0) {
          controller.enqueue(encoder.encode(cleanLine(buffer.slice(0, cut + 1))));
          buffer = buffer.slice(cut + 1);
          cut = buffer.indexOf("\n");
        }
      },
      flush(controller) {
        buffer += decoder.decode();
        if (buffer) controller.enqueue(encoder.encode(cleanLine(buffer)));
      },
    });
    const response = new Response(upstream.body.pipeThrough(transform), { status: upstream.status, headers: newHeaders });
    if (streamKey) response.headers.append("set-cookie", buildCookie(streamKey));
    return response;
  }
  if (action === "build" && content.includes("application/json")) {
    let payload = null;
    try {
      payload = await upstream.json();
    } catch {
      payload = null;
    }
    if (!payload) return ownerJson({ ok: false, error: { code: "UPSTREAM", message: "The builder sent no answer. Try again." } }, 502);
    const key = payload.buildKey;
    delete payload.buildKey;
    const response = new Response(JSON.stringify(payload), { status: upstream.status, headers: newHeaders });
    if (key && upstream.ok) response.headers.append("set-cookie", buildCookie(String(key)));
    return response;
  }
  return new Response(upstream.body, { status: upstream.status, headers: newHeaders });
}

async function publishApi(request, env, url) {
  const method = request.method.toUpperCase();
  const body = method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();
  const headers = new Headers({ accept: request.headers.get("accept") || "application/json" });
  if (body) headers.set("content-type", request.headers.get("content-type") || "application/json");
  const auth = request.headers.get("authorization");
  if (auth) headers.set("authorization", auth);
  const cookieKey = readCookie(request, BUILD_COOKIE);
  if (cookieKey) headers.set("x-uplift-build", cookieKey);
  const claim = request.headers.get("x-uplift-claim");
  if (claim) headers.set("x-uplift-claim", claim);
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) headers.set("x-forwarded-for", ip);
  let upstream;
  try {
    upstream = await fetch(`${PUBLISH}?${url.searchParams.toString()}`, {
      method,
      headers,
      body,
      cache: "no-store",
    });
  } catch {
    return ownerJson({ ok: false, error: { code: "UPSTREAM", message: "Publishing is not reachable just now." } }, 502);
  }
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...(upstream.headers.get("content-disposition") ? { "content-disposition": upstream.headers.get("content-disposition") } : {}),
    },
  });
}

// One score card per site and version. The function renders once and keeps the
// PNG; this door makes the image same-origin and passes its long cache through.
async function cardImage(request, url, kind = "card") {
  const target = new URL(CARD);
  if (kind !== "card") target.searchParams.set("kind", kind);
  for (const name of ["host", "v", "shape"]) {
    const value = url.searchParams.get(name);
    if (value) target.searchParams.set(name, value);
  }
  let upstream;
  try {
    upstream = await fetch(target.toString(), { headers: { accept: "image/png" } });
  } catch {
    return new Response("No card for that site.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  const headers = new Headers();
  headers.set("content-type", upstream.headers.get("content-type") || "image/png");
  headers.set("cache-control", upstream.headers.get("cache-control") || "public, max-age=31536000, immutable");
  const card = upstream.headers.get("x-uplift-card");
  if (card) headers.set("x-uplift-card", card);
  headers.set("x-content-type-options", "nosniff");
  return new Response(upstream.body, { status: upstream.status, headers });
}

async function publishedSite(request, env, url) {
  const match = url.pathname.match(/^\/s\/([^/]+)(\/.*)?$/);
  if (!match) return null;
  let slug = "";
  try {
    slug = decodeURIComponent(match[1]);
  } catch {
    slug = "";
  }
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) {
    return new Response("That address is not here.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  const file = (match[2] || "/").replace(/^\/+/, "") || "index.html";
  const target = new URL(`${PUBLISH}`);
  target.searchParams.set("action", "serve");
  target.searchParams.set("slug", slug);
  target.searchParams.set("file", file);
  const headers = new Headers({ accept: request.headers.get("accept") || "text/html" });
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) headers.set("x-forwarded-for", ip);
  let upstream;
  try {
    upstream = await fetch(target.toString(), { method: "GET", headers, cache: "no-store" });
  } catch {
    return new Response("This site is not reachable just now.", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  const responseHeaders = new Headers(upstream.headers);
  responseHeaders.delete("content-encoding");
  responseHeaders.delete("content-length");
  // The function host labels HTML as plain text and adds a sandbox CSP. The
  // published site is our own static page, so restore the real type and the
  // same policy the function sets for inline styles and scripts.
  const ext = (file.split(".").pop() || "").toLowerCase();
  if (ext === "html" || ext === "htm" || !file.includes(".")) {
    responseHeaders.set("content-type", "text/html; charset=utf-8");
    responseHeaders.set("content-security-policy", PUBLISHED_CSP);
  } else if (ext === "css") responseHeaders.set("content-type", "text/css; charset=utf-8");
  else if (ext === "js") responseHeaders.set("content-type", "text/javascript; charset=utf-8");
  else if (ext === "xml") responseHeaders.set("content-type", "application/xml; charset=utf-8");
  else if (ext === "txt") responseHeaders.set("content-type", "text/plain; charset=utf-8");
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

async function ownerApi(request, env, url) {
  const action = url.searchParams.get("action") || "";
  const token = readCookie(request, OWNER_COOKIE);
  const method = request.method.toUpperCase();
  const body = method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();
  const headers = new Headers({ accept: request.headers.get("accept") || "application/json" });
  if (body) headers.set("content-type", request.headers.get("content-type") || "application/json");
  if (action !== "login") {
    if (!token) return ownerJson({ ok: false, error: { code: "SESSION", message: "Sign in with the owner key first." } }, 401);
    headers.set("authorization", `Bearer ${token}`);
  }

  let upstream;
  try {
    upstream = await fetch(`${OWNER}?${url.searchParams.toString()}`, {
      method,
      headers,
      body,
      cache: "no-store",
    });
  } catch {
    return ownerJson({ ok: false, error: { code: "UPSTREAM", message: "The console is not reachable just now." } }, 502);
  }

  if (action === "login" && upstream.ok) {
    let payload = null;
    try {
      payload = await upstream.json();
    } catch {
      payload = null;
    }
    if (!payload?.token) return ownerJson({ ok: false, error: { code: "SESSION", message: "The session was not made. Try again." } }, 502);
    const response = ownerJson({ ok: true, expiresAt: payload.expiresAt });
    response.headers.append("set-cookie", ownerCookie(payload.token));
    return response;
  }

  const response = new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...(upstream.headers.get("content-disposition")
        ? { "content-disposition": upstream.headers.get("content-disposition") }
        : {}),
    },
  });
  if (action === "logout" && upstream.ok) response.headers.append("set-cookie", ownerCookie("", 0));
  return response;
}

/** Count one visit per 30 minute session, server-side, never with a raw IP in the page. */
async function countShareVisit(request, id) {
  if (request.method !== "GET" || hasVisitCookie(request)) return;
  const headers = { "content-type": "application/json", accept: "application/json" };
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) headers["x-forwarded-for"] = ip;
  try {
    await fetch(STATS, {
      method: "POST",
      headers,
      body: JSON.stringify({ kind: "page_view", shareId: id }),
    });
  } catch {
    // A failed count never breaks the shared page.
  }
}

// A file with ?v= never changes under that address. Let the browser keep it
// for a year and skip the recheck on the next visit.
const IMMUTABLE = "public, max-age=31536000, immutable";

// Each page already preloads its own language font with the correct file name.
// The old header pointed at a font that does not exist (fraunces-latin.woff2),
// so /result got a 404 preload. Keep the filter hook, add no Link header.
export function withFontPreload(response) {
  return response;
}
export function versionedAsset(request, response) {
  try {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/assets/") || !url.searchParams.get("v")) return response;
    if (!response.ok) return response;
    const headers = new Headers(response.headers);
    headers.set("cache-control", IMMUTABLE);
    return new Response(response.body, { status: response.status, headers });
  } catch {
    return response;
  }
}

async function serveCleanPage(env, url, file, extraHeaders = {}) {
  const page = await env.ASSETS.fetch(new URL(file, url.origin).toString());
  if (!page.ok) return null;
  const headers = new Headers(page.headers);
  for (const [key, value] of Object.entries(extraHeaders)) headers.set(key, value);
  return new Response(page.body, { status: page.status, headers });
}

function wallDeviceCookie(value, maxAge = WALL_COOKIE_MAX_AGE) {
  // First-party, HttpOnly and long lived. Page scripts never see the id.
  return `${WALL_COOKIE}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

/** The same-origin wall door gives a device its first-party id and forwards
 *  the request to the public function. The count is still made on the server. */
async function wallApi(request, url) {
  const method = request.method.toUpperCase();
  if (!["GET", "POST"].includes(method)) {
    return ownerJson({ ok: false, error: { code: "METHOD", message: "Use GET or POST." } }, 405);
  }
  const existing = readCookie(request, WALL_COOKIE);
  const device = existing || crypto.randomUUID();
  const headers = new Headers({ accept: "application/json" });
  headers.set("x-uplift-device", device);
  const auth = request.headers.get("authorization");
  if (auth) headers.set("authorization", auth);
  let body;
  if (method === "POST") {
    body = await request.arrayBuffer();
    headers.set("content-type", request.headers.get("content-type") || "application/json");
  }

  let upstream;
  try {
    upstream = await fetch(`${WALL}?${url.searchParams.toString()}`, {
      method,
      headers,
      body,
      cache: "no-store",
    });
  } catch {
    return ownerJson({ ok: false, error: { code: "UPSTREAM", message: "The wall is not reachable just now." } }, 502);
  }

  const response = new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
  if (!existing) response.headers.append("set-cookie", wallDeviceCookie(device));
  return response;
}

function wallEsc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]),
  );
}

/** One entry has one small share page with real numbers in its meta tags. */
async function wallSharePage(request, url) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Use GET.", { status: 405, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const host = String(url.searchParams.get("host") || "").trim().toLowerCase();
  if (!/^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])$/.test(host)) {
    return new Response("That wall entry is not here.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }

  let payload = null;
  try {
    const response = await fetch(`${WALL}?host=${encodeURIComponent(host)}`, {
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (response.ok) payload = await response.json();
  } catch {
    payload = null;
  }
  const site = Array.isArray(payload?.sites) ? payload.sites[0] : null;
  if (!site) {
    return new Response("That wall entry is not here.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }

  const title = String(site.title || site.host || host);
  const before = Number(site.scoreBefore) || 0;
  const after = Number(site.scoreAfter) || 0;
  const style = String(site.style || "brand");
  const lang = ["en", "de", "es", "fr", "tr"].includes(url.searchParams.get("lang")) ? url.searchParams.get("lang") : "en";
  const shareWords = {
    en: { open: "Open the page", wall: "The wall" },
    de: { open: "Die Seite öffnen", wall: "Die Wand" },
    es: { open: "Abrir la página", wall: "El muro" },
    fr: { open: "Ouvrir la page", wall: "Le mur" },
    tr: { open: "Sayfayı aç", wall: "Duvar" },
  }[lang];
  const pageUrl = new URL(`/wall/card?host=${encodeURIComponent(host)}&lang=${lang}`, url.origin).toString();
  const imageUrl = new URL(`/share-card?host=${encodeURIComponent(host)}&v=1&lang=${lang}`, url.origin).toString();
  const openUrl = new URL(`/upgrade/${encodeURIComponent(host)}`, url.origin).toString();
  const description = `${before} → ${after}. Style ${style}. A real page rebuilt by Uplift.`;
  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${wallEsc(title)} — ${before} → ${after} · Uplift</title>
<meta name="description" content="${wallEsc(description)}">
<meta property="og:type" content="article">
<meta property="og:title" content="${wallEsc(title)} — ${before} → ${after} · Uplift">
<meta property="og:description" content="${wallEsc(description)}">
<meta property="og:url" content="${wallEsc(pageUrl)}">
<meta property="og:image" content="${wallEsc(imageUrl)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${wallEsc(imageUrl)}">
<style>
:root{color-scheme:dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#08090b;color:#f2f0ea;font:16px/1.55 system-ui,sans-serif}main{width:min(540px,calc(100vw - 32px));padding:28px;border:1px solid rgba(255,255,255,.14);border-radius:22px;background:linear-gradient(158deg,rgba(255,255,255,.08),rgba(255,255,255,.03));box-shadow:0 30px 80px rgba(0,0,0,.45)}h1{margin:0 0 8px;font:400 2rem/1.05 Georgia,serif;letter-spacing:-.03em}.meta{color:#a0a7ae;font-size:.9rem}.score{display:flex;align-items:baseline;gap:10px;margin:20px 0;font:400 2.8rem/1 Georgia,serif;color:#e6d6b8}.score span{color:#c3c8cd;font-size:1.6rem}img{display:block;width:100%;max-width:420px;height:auto;border-radius:14px;border:1px solid rgba(255,255,255,.12);margin:18px 0}.links{display:flex;gap:14px;flex-wrap:wrap}.links a{color:#e6d6b8;text-underline-offset:3px}
</style>
</head>
<body><main>
<p class="meta">${wallEsc(host)} · ${wallEsc(style)} · ${wallEsc(String(site.when || "").slice(0, 10))}</p>
<h1>${wallEsc(title)}</h1>
<div class="score"><span>${before}</span> → ${after}</div>
<img src="${wallEsc(imageUrl)}" width="600" height="315" alt="Score card for ${wallEsc(title)}">
<div class="links"><a href="${wallEsc(openUrl)}">${wallEsc(shareWords.open)}</a><a href="/wall?lang=${lang}">${wallEsc(shareWords.wall)}</a></div>
</main></body></html>`;
  return new Response(request.method === "HEAD" ? null : html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=60, stale-while-revalidate=30",
      "x-content-type-options": "nosniff",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // A temporary generated page. The edge function owns storage and expiry;
    // this route gives it a normal text/html address on the site.
    const share = url.pathname.match(/^\/share\/([a-z0-9]{10})\/?$/);
    if (share) {
      const count = countShareVisit(request, share[1]);
      let upstream;
      try {
        upstream = await fetch(
          `${SUPABASE}/functions/v1/upl-share?id=${share[1]}`,
          { headers: { accept: "text/html" } },
        );
      } catch {
        return new Response("This shared page is not reachable just now.", {
          status: 502,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
        });
      }
      if (upstream.ok) await count;
      const headers = new Headers();
      headers.set("content-type", "text/html; charset=utf-8");
      headers.set("cache-control", "private, no-store");
      headers.set("x-content-type-options", "nosniff");
      headers.set("content-security-policy", HTML_CSP);
      headers.set("x-robots-tag", "noindex");
      if (!hasVisitCookie(request)) {
        headers.append(
          "set-cookie",
          "upl_sess=1; Max-Age=1800; Path=/; HttpOnly; SameSite=Lax; Secure",
        );
      }
      const expires = upstream.headers.get("x-uplift-expires");
      if (expires) headers.set("x-uplift-expires", expires);
      return new Response(upstream.body, { status: upstream.status, headers });
    }

    // A wall card opens the page that was kept. The public function returns the
    // stored HTML; this route gives it a real text/html address.
    const upgrade = url.pathname.match(/^\/upgrade\/([^/]+)\/?$/);
    if (upgrade) {
      let host = "";
      try {
        host = decodeURIComponent(upgrade[1]).toLowerCase();
      } catch {
        host = "";
      }
      if (!/^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$/.test(host)) {
        return new Response("That page is not here.", {
          status: 404,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
        });
      }
      let upstream;
      try {
        upstream = await fetch(`${STATS}?site=${encodeURIComponent(host)}`, {
          headers: { accept: "text/html" },
        });
      } catch {
        return new Response("That upgraded page is not reachable just now.", {
          status: 502,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
        });
      }
      const headers = new Headers();
      headers.set("content-type", "text/html; charset=utf-8");
      headers.set(
        "cache-control",
        upstream.ok ? "public, max-age=60, stale-while-revalidate=30" : "no-store",
      );
      headers.set("x-content-type-options", "nosniff");
      headers.set("content-security-policy", HTML_CSP);
      headers.set("x-robots-tag", "noindex");
      return new Response(upstream.body, { status: upstream.status, headers });
    }

    // The public numbers page and its one cached answer.
    if (url.pathname === "/numbers/") {
      return Response.redirect(new URL("/numbers", url.origin).toString(), 308);
    }
    if (url.pathname === "/numbers/api") return numbersApi(request);
    if (url.pathname === "/numbers") {
      const page = await serveCleanPage(env, url, "/numbers.html", {
        "cache-control": "no-cache",
      });
      if (page) return page;
    }

    // Clean account and wall URLs.
    if (url.pathname === "/reset/") {
      return Response.redirect(new URL("/reset", url.origin).toString(), 308);
    }
    if (url.pathname === "/reset") {
      const page = await serveCleanPage(env, url, "/reset.html", {
        "x-robots-tag": "noindex, nofollow",
      });
      if (page) return page;
    }
    if (url.pathname === "/pricing/") {
      return Response.redirect(new URL("/pricing", url.origin).toString(), 308);
    }
    if (url.pathname === "/pricing") {
      const page = await serveCleanPage(env, url, "/pricing.html", {
        "cache-control": "no-cache",
      });
      if (page) return page;
    }
    if (url.pathname === "/account/") {
      return Response.redirect(new URL("/account", url.origin).toString(), 308);
    }
    if (url.pathname === "/account") {
      const page = await serveCleanPage(env, url, "/account.html", {
        "x-robots-tag": "noindex, nofollow",
      });
      if (page) return page;
    }
    if (url.pathname === "/wall/") {
      return Response.redirect(new URL("/wall", url.origin).toString(), 308);
    }
    if (url.pathname === "/bot/") {
      return Response.redirect(new URL("/bot", url.origin).toString(), 308);
    }
    if (url.pathname === "/bot") {
      const page = await serveCleanPage(env, url, "/bot.html");
      if (page) return page;
    }
    if (url.pathname === "/wall") {
      const page = await serveCleanPage(env, url, "/wall.html");
      if (page) return page;
    }
    if (url.pathname === "/wall/api") return wallApi(request, url);
    if (url.pathname === "/wall/card") return wallSharePage(request, url);
    if (url.pathname === "/search/") {
      return Response.redirect(new URL("/search", url.origin).toString(), 308);
    }
    if (url.pathname === "/search") {
      const page = await serveCleanPage(env, url, "/search.html");
      if (page) return page;
    }

    // The builder uses the same-origin door for its HttpOnly build key. A
    // signed-out site is then reachable only from this browser.
    if (url.pathname === "/build/") {
      return Response.redirect(new URL("/build", url.origin).toString(), 308);
    }
    if (url.pathname === "/build") {
      const page = await serveCleanPage(env, url, "/build.html", {
        "cache-control": "no-cache",
        "x-robots-tag": "noindex, nofollow",
      });
      if (page) return page;
    }
    if (url.pathname === "/build/api") return buildApi(request, env, url);

    if (url.pathname === "/card/") {
      return Response.redirect(new URL(`/card${url.search}`, url.origin).toString(), 308);
    }
    if (url.pathname === "/card") return cardImage(request, url);
    if (url.pathname === "/badge/") {
      return Response.redirect(new URL(`/badge${url.search}`, url.origin).toString(), 308);
    }
    if (url.pathname === "/badge") return cardImage(request, url, "badge");
    if (url.pathname === "/share-card/") {
      return Response.redirect(new URL(`/share-card${url.search}`, url.origin).toString(), 308);
    }
    if (url.pathname === "/share-card") return cardImage(request, url, "share");

    // The invite page is public and needs no account.
    if (url.pathname === "/invite/") {
      return Response.redirect(new URL("/invite", url.origin).toString(), 308);
    }
    if (url.pathname === "/invite") {
      const page = await serveCleanPage(env, url, "/invite.html", {
        "cache-control": "no-cache",
      });
      if (page) return page;
    }

    // The device-only check list. The page reads browser storage; the worker
    // only serves the file and never sees the list.
    if (url.pathname === "/mine/") {
      return Response.redirect(new URL("/mine", url.origin).toString(), 308);
    }
    if (url.pathname === "/mine") {
      const page = await serveCleanPage(env, url, "/mine.html", {
        "cache-control": "no-cache",
      });
      if (page) return page;
    }

    // The public status page. It checks the parts from the browser; the worker
    // only serves the file and never runs a check itself.
    if (url.pathname === "/status/") {
      return Response.redirect(new URL("/status", url.origin).toString(), 308);
    }
    if (url.pathname === "/status") {
      const page = await serveCleanPage(env, url, "/status.html", {
        "cache-control": "no-cache",
      });
      if (page) return page;
    }

    // The five kinds of business. Each one is a real public landing page and
    // a static file; the worker only gives it the clean address.
    const forMatch = url.pathname.match(/^\/for\/([a-z-]+)\/?$/);
    if (forMatch && FOR_SLUGS.includes(forMatch[1])) {
      if (url.pathname.endsWith("/")) {
        return Response.redirect(new URL(`/for/${forMatch[1]}`, url.origin).toString(), 308);
      }
      const page = await serveCleanPage(env, url, `/for/${forMatch[1]}/index.html`, {
        "cache-control": "no-cache",
      });
      if (page) return page;
    }

    // The free keep page. It asks one name and opens the private edit page.
    if (url.pathname === "/keep") {
      const page = await serveCleanPage(env, url, "/keep.html", {
        "cache-control": "no-cache",
        "x-robots-tag": "noindex, nofollow",
      });
      if (page) return page;
    }

    // The private edit page. The key stays in the address; the server checks it.
    if (url.pathname === "/edit") {
      const page = await serveCleanPage(env, url, "/edit.html", {
        "cache-control": "no-cache",
        "x-robots-tag": "noindex, nofollow",
      });
      if (page) return page;
    }
    if (/^\/edit\/[a-f0-9]{32,128}$/i.test(url.pathname)) {
      const page = await serveCleanPage(env, url, "/edit.html", {
        "cache-control": "no-cache",
        "x-robots-tag": "noindex, nofollow",
      });
      if (page) return page;
    }

    // Published sites live at a real static address. The function returns the
    // file bytes, a normal content type and the offline page when it is quiet.
    if (url.pathname === "/publish/api") return publishApi(request, env, url);
    if (url.pathname.startsWith("/s/")) {
      const site = await publishedSite(request, env, url);
      if (site) return site;
    }

    // The console API is same-origin. The signed HttpOnly cookie never leaves
    // this site; the worker forwards its token to the private function.
    if (url.pathname === "/owner/api") return ownerApi(request, env, url);

    // The owner area is private: clean URL, no index header, never listed.
    if (url.pathname === "/owner/") {
      return Response.redirect(new URL("/owner", url.origin).toString(), 308);
    }
    if (url.pathname === "/owner") {
      const page = await ownerPage(env, url, request);
      if (page) return page;
    }

    // The worker script is checked on every visit, so a new deploy is never
    // hidden behind a cached copy.
    if (url.pathname === "/sw.js") {
      const script = await env.ASSETS.fetch(request);
      const headers = new Headers(script.headers);
      headers.set("cache-control", "no-cache, must-revalidate");
      headers.set("service-worker-allowed", "/");
      return new Response(script.body, { status: script.status, headers });
    }

    // A page on a path without a file gets the 404 page, not a directory listing.
    const response = await env.ASSETS.fetch(request);
    if (response.status === 404) {
      const notFound = await env.ASSETS.fetch(new URL("/404.html", url.origin));
      if (notFound.ok) {
        return new Response(notFound.body, {
          status: 404,
          headers: notFound.headers,
        });
      }
    }
    return withFontPreload(versionedAsset(request, response));
  },
};
