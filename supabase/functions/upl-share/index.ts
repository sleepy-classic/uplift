// GENERATED FILE — do not edit by hand.
// Source: shared/share.js + supabase/functions/upl-share/handler.ts
// Rebuild with: npm run bundle

// ---- shared/share.js ----
// Uplift — temporary public pages for "Open the full site".
// The edge function stores one generated HTML file and serves it again at a
// real URL. No browser blob URL, no key, no raw IP address.

const SHARE_MAX_BYTES = 200_000;
const SHARE_TTL_HOURS = 24;
const SHARE_MAX_PER_HOUR = 10;
const SHARE_ID_LENGTH = 10;
const SHARE_ID_RE = /^[a-z0-9]{10}$/;

const SHARE_ORIGINS = [
  "https://uplift-nro00c.freebuff.site",
  "https://uplift-nro00c-preview.freebuff.site",
];

const SHARE_NOTE = "This page is public and expires in 24 hours.";

function allowedOrigin(origin) {
  return SHARE_ORIGINS.includes(String(origin || ""));
}

function cors(origin) {
  const headers = {
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
    "access-control-max-age": "86400",
  };
  if (allowedOrigin(origin)) headers["access-control-allow-origin"] = origin;
  return headers;
}

function json(payload, status, origin) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...cors(origin),
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function htmlPage(body, status, headers = {}) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Uplift shared page</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#08090b;color:#f4f1e9;font:16px/1.6 system-ui,sans-serif}main{max-width:34rem;padding:2rem}h1{font:600 2rem/1.1 Georgia,serif;margin:0 0 1rem}p{color:#c9c2b4}a{color:#e6d6b8}</style></head><body><main><h1>This shared page is not here.</h1><p>${body}</p><p><a href="https://uplift-nro00c.freebuff.site/">Back to Uplift</a></p></main></body></html>`, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...headers,
    },
  });
}

function byteLength(value) {
  return new TextEncoder().encode(value).length;
}

/** A short, URL-safe id. No ambiguous characters. */
function makeShareId(random) {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(SHARE_ID_LENGTH);
  if (typeof random === "function") {
    random(bytes);
  } else {
    globalThis.crypto.getRandomValues(bytes);
  }
  let id = "";
  for (const byte of bytes) id += alphabet[byte % alphabet.length];
  return id;
}

function getEnv(deps, name) {
  try {
    return deps?.env?.get?.(name) || "";
  } catch {
    return "";
  }
}

function serviceHeaders(key) {
  return {
    apikey: key,
    authorization: `Bearer ${key}`,
    "content-type": "application/json",
  };
}

async function defaultHashIp(value) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function clientIp(request) {
  return String(request.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    String(request.headers.get("x-real-ip") || "").trim() ||
    "unknown";
}

function shareUrlFor(request, id, publicBase, origin) {
  // The site worker serves the stored page as text/html. Supabase's function
  // gateway forces text/plain for HTML, so the public link never points there.
  if (allowedOrigin(origin)) return `${String(origin).replace(/\/$/, "")}/share/${encodeURIComponent(id)}`;
  const url = new URL(request.url);
  let base = `${url.origin}${url.pathname}`.replace(/\/$/, "");
  if (!/\/functions\/v1\//.test(base)) {
    base = `${String(publicBase || "").replace(/\/$/, "")}/functions/v1/upl-share`;
  }
  base = base.replace(/^http:\/\//i, "https://");
  return `${base}?id=${encodeURIComponent(id)}`;
}

function tableUrl(base, id, now) {
  const params = new URLSearchParams({
    id: `eq.${id}`,
    expires_at: `gt.${new Date(now).toISOString()}`,
    select: "html,expires_at",
  });
  return `${base}/rest/v1/upl_shared_pages?${params.toString()}`;
}

async function readShare(request, deps, now) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id") || url.pathname.split("/").filter(Boolean).pop() || "";
  if (!SHARE_ID_RE.test(id)) return htmlPage("The address is incomplete.", 404);
  const base = getEnv(deps, "SUPABASE_URL");
  const key = getEnv(deps, "SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key || typeof deps.fetch !== "function") {
    return htmlPage("The share service is not set up yet.", 503, { "x-uplift-error": "not-configured" });
  }
  let response;
  try {
    response = await deps.fetch(tableUrl(base, id, now), { headers: serviceHeaders(key) });
  } catch {
    return htmlPage("The share service is not reachable.", 503);
  }
  if (!response.ok) return htmlPage("The share service is not reachable.", 503);
  const rows = await response.json().catch(() => []);
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row?.html) return htmlPage("This link has expired, or it never existed.", 404);
  const expires = String(row.expires_at || "");
  return new Response(row.html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=60, stale-while-revalidate=30",
      "x-content-type-options": "nosniff",
      "x-uplift-expires": expires,
      "x-uplift-note": SHARE_NOTE,
      "content-security-policy":
        "sandbox allow-scripts allow-forms allow-popups allow-top-navigation-by-user-activation; default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'",
    },
  });
}

async function createShare(request, deps, now) {
  const origin = request.headers.get("origin") || "";
  if (origin && !allowedOrigin(origin)) {
    return json({ ok: false, error: { code: "ORIGIN", message: "This site cannot create share links." } }, 403, origin);
  }
  let body = {};
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: { code: "BAD_BODY", message: "Send a JSON body with { \"html\": \"...\" }." } }, 400, origin);
  }
  const html = typeof body?.html === "string" ? body.html : "";
  if (html.length < 50 || !/<html\b/i.test(html) || !/<body\b/i.test(html)) {
    return json({ ok: false, error: { code: "BAD_HTML", message: "The page is missing or empty." } }, 400, origin);
  }
  if (byteLength(html) > SHARE_MAX_BYTES) {
    return json({ ok: false, error: { code: "TOO_LARGE", message: "That page is too large to share." } }, 413, origin);
  }
  const base = getEnv(deps, "SUPABASE_URL");
  const key = getEnv(deps, "SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key || typeof deps.fetch !== "function") {
    return json({ ok: false, error: { code: "NOT_CONFIGURED", message: "Sharing is not set up yet." } }, 503, origin);
  }
  const ipHash = await (deps.hashIp || defaultHashIp)(clientIp(request));
  const id = makeShareId(deps.random);
  let response;
  try {
    response = await deps.fetch(`${base}/rest/v1/rpc/upl_share_create`, {
      method: "POST",
      headers: serviceHeaders(key),
      body: JSON.stringify({ p_id: id, p_html: html, p_ip_hash: ipHash }),
    });
  } catch {
    return json({ ok: false, error: { code: "UPSTREAM", message: "Sharing is not available just now." } }, 503, origin);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    return json({ ok: false, error: { code: "UPSTREAM", message: "Sharing is not available just now." } }, 503, origin);
  }
  if (payload?.ok === false) {
    if (payload.reason === "ip") {
      return json({
        ok: false,
        error: { code: "RATE_LIMITED", message: "You made too many share links. Try again in an hour." },
        retryAfter: Number(payload.retryAfter) || 3600,
      }, 429, origin);
    }
    return json({ ok: false, error: { code: "BAD_INPUT", message: "That page could not be shared." } }, 400, origin);
  }
  const expiresAt = String(payload?.expiresAt || new Date(now + SHARE_TTL_HOURS * 3600_000).toISOString());
  return json({
    ok: true,
    id,
    url: shareUrlFor(request, id, base, origin),
    expiresAt,
    expiresInHours: SHARE_TTL_HOURS,
    note: SHARE_NOTE,
  }, 200, origin);
}

/** One handler for tests and the edge runtime. */
async function handleShare(request, deps = {}) {
  const now = Number(deps.now) || Date.now();
  const origin = request.headers.get("origin") || "";
  if (request.method === "OPTIONS") {
    return new Response(null, { status: allowedOrigin(origin) ? 204 : 403, headers: cors(origin) });
  }
  if (request.method === "GET" || request.method === "HEAD") {
    return readShare(request, deps, now);
  }
  if (request.method === "POST") return createShare(request, deps, now);
  return json({ ok: false, error: { code: "METHOD", message: "Use GET or POST." } }, 405, origin);
}

// ---- handler ----
// Uplift — upl-share handler. This part is appended to shared/share.js by
// scripts/bundle-functions.mjs. The service role key stays on the server.
Deno.serve(async (request: Request) => {
  try {
    return await handleShare(request, {
      env: Deno.env,
      fetch,
      logger: console,
    });
  } catch (error) {
    console.error("upl-share failed", error);
    return new Response(
      JSON.stringify({ ok: false, error: { code: "INTERNAL", message: "Sharing failed. Try again." } }),
      { status: 500, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } },
    );
  }
});
