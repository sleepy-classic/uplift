// GENERATED FILE — do not edit by hand.
// Source: shared/stats.js + supabase/functions/upl-stats/handler.ts
// Rebuild with: npm run bundle

// ---- shared/stats.js ----
// Uplift — one public numbers endpoint and one event recorder.
// GET returns the exact aggregate shape the Discord bot reads. POST records a
// real event. Personal data never leaves the database: hashed IP only, no email.

const STATS_ORIGINS = [
  "https://uplift-nro00c.freebuff.site",
  "https://uplift-nro00c-preview.freebuff.site",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];
const STATS_CACHE_SECONDS = 60;
const STATS_MAX_HTML = 220000;
const STATS_KINDS = [
  "page_view",
  "check",
  "upgrade_shown",
  "upgrade_shared",
  "waitlist",
  "download",
];

let cache = { at: 0, payload: null };

function clearStatsCache() {
  cache = { at: 0, payload: null };
}

function allowedOrigin(origin) {
  return !origin || STATS_ORIGINS.includes(origin);
}

function cors(origin) {
  const headers = {
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization, apikey, x-client-info, x-uplift-version",
    "access-control-max-age": "86400",
    vary: "origin",
  };
  if (origin && STATS_ORIGINS.includes(origin)) headers["access-control-allow-origin"] = origin;
  return headers;
}

function json(payload, status = 200, headers = {}, origin = "") {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...cors(origin),
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

function failure(status, code, message, origin = "") {
  return json({ ok: false, error: { code, message } }, status, {}, origin);
}

function cleanHost(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
    .split("/")[0]
    .split("?")[0]
    .replace(/^www\./, "")
    .replace(/[^a-z0-9.-]/g, "")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 253);
}

function cleanText(value, max) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function firstImage(html) {
  const match = String(html ?? "").match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i);
  const url = match?.[1]?.replace(/&amp;/g, "&").trim() || "";
  return /^https?:\/\//i.test(url) && url.length <= 2048 ? url : null;
}

function exactSites(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 60).map((site) => ({
    host: String(site?.host ?? ""),
    title: String(site?.title ?? ""),
    scoreBefore: Number(site?.scoreBefore) || 0,
    scoreAfter: Number(site?.scoreAfter) || 0,
    firstPaintBefore: Number(site?.firstPaintBefore) || null,
    firstPaintAfter: Number(site?.firstPaintAfter) || null,
    style: String(site?.style ?? ""),
    tookUpgrade: Boolean(site?.tookUpgrade),
    when: String(site?.when ?? ""),
    visits: Number(site?.visits) || 0,
  }));
}

function exactStats(summary, now) {
  const visitors = summary?.visitors ?? {};
  const checks = summary?.checks ?? {};
  const upgrades = summary?.upgrades ?? {};
  return {
    visitors: {
      today: Number(visitors.today) || 0,
      week: Number(visitors.week) || 0,
      total: Number(visitors.total) || 0,
    },
    checks: {
      today: Number(checks.today) || 0,
      total: Number(checks.total) || 0,
    },
    upgrades: {
      today: Number(upgrades.today) || 0,
      total: Number(upgrades.total) || 0,
    },
    wall: Number(summary?.wall) || 0,
    published: Number(summary?.published) || 0,
    days: Array.isArray(summary?.days)
      ? summary.days.slice(-7).map((day) => ({
          date: String(day?.date ?? ""),
          checks: Number(day?.checks) || 0,
        }))
      : [],
    newest: summary?.newest && typeof summary.newest === "object"
      ? {
          host: String(summary.newest.host ?? ""),
          title: String(summary.newest.title ?? ""),
          slug: String(summary.newest.slug ?? ""),
          when: String(summary.newest.when ?? ""),
        }
      : null,
    lastCheck: summary?.lastCheck && typeof summary.lastCheck === "object"
      ? {
          host: String(summary.lastCheck.host ?? ""),
          score: Number(summary.lastCheck.score) || 0,
          when: String(summary.lastCheck.when ?? ""),
        }
      : null,
    shares: Number(summary?.shares) || 0,
    downloads: Number(summary?.downloads) || 0,
    waitlist: Number(summary?.waitlist) || 0,
    avgScoreBefore: Number(summary?.avgScoreBefore) || 0,
    avgScoreAfter: Number(summary?.avgScoreAfter) || 0,
    updatedAt: new Date(now).toISOString(),
    sites: exactSites(summary?.sites),
  };
}

function serviceHeaders(key, prefer = "return=minimal") {
  return {
    apikey: key,
    authorization: `Bearer ${key}`,
    "content-type": "application/json",
    prefer,
  };
}

async function rest(url, key, path, init = {}, fetchImpl = fetch) {
  const { prefer = "return=minimal", headers = {}, ...requestInit } = init;
  const response = await fetchImpl(`${url}/rest/v1/${path}`, {
    ...requestInit,
    headers: { ...serviceHeaders(key, prefer), ...headers },
  });
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { response, body };
}

async function handleStats(request, deps = {}) {
  const now = deps.now ?? Date.now();
  const env = deps.env;
  const fetchImpl = deps.fetch ?? fetch;
  const hashIp = deps.hashIp ?? (async () => null);
  const origin = request.headers.get("origin") || "";
  const url = new URL(request.url);

  if (!allowedOrigin(origin)) return failure(403, "ORIGIN", "This origin may not use the numbers endpoint.");
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (request.method !== "GET" && request.method !== "POST") {
    return failure(405, "METHOD", "Use GET for numbers or POST for one event.", origin);
  }

  const base = env?.get?.("SUPABASE_URL") ?? "";
  const key = env?.get?.("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!base || !key) {
    console.error("upl-stats: Supabase environment is missing");
    return failure(500, "NOT_CONFIGURED", "The numbers are not set up on the server yet.", origin);
  }

  if (request.method === "GET") {
    const siteHost = cleanHost(url.searchParams.get("site"));
    if (siteHost) {
      const { response, body } = await rest(
        base,
        key,
        `upl_sites?select=host,public_html&host=eq.${encodeURIComponent(siteHost)}&public_html=not.is.null&order=created_at.desc&limit=1`,
        { method: "GET" },
        fetchImpl,
      );
      const html = Array.isArray(body) ? body[0]?.public_html : null;
      if (!response.ok || typeof html !== "string" || !html) {
        return new Response("This upgraded page is not here.", {
          status: 404,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
        });
      }
      return new Response(html, {
        status: 200,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, max-age=60, stale-while-revalidate=30",
          "x-content-type-options": "nosniff",
          "content-security-policy":
            "sandbox allow-scripts allow-forms allow-popups allow-top-navigation-by-user-activation; default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'",
        },
      });
    }

    if (cache.payload && now - cache.at < STATS_CACHE_SECONDS * 1000) {
      return json(cache.payload, 200, {
        "cache-control": "public, max-age=60, s-maxage=60, stale-while-revalidate=30",
        "x-uplift-cache": "hit",
      }, origin);
    }

    let response;
    let summary;
    try {
      ({ response, body: summary } = await rest(base, key, "rpc/upl_stats_summary", {
        method: "POST",
        body: "{}",
      }, fetchImpl));
    } catch (error) {
      console.error("upl-stats: summary failed", error);
      return failure(502, "UPSTREAM", "The numbers are not reachable just now.", origin);
    }
    if (!response.ok) {
      console.error("upl-stats: summary rejected", response.status);
      return failure(502, "UPSTREAM", "The numbers are not reachable just now.", origin);
    }

    const payload = exactStats(summary, now);
    cache = { at: now, payload };
    return json(payload, 200, {
      "cache-control": "public, max-age=60, s-maxage=60, stale-while-revalidate=30",
      "x-uplift-cache": "miss",
    }, origin);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    return failure(400, "BAD_BODY", "Send a JSON event.", origin);
  }

  const kind = String(body?.kind ?? "").trim();
  if (!STATS_KINDS.includes(kind)) return failure(400, "BAD_KIND", "That event kind is not known.", origin);

  let host = cleanHost(body?.host);
  const shareId = String(body?.shareId ?? "").trim().toLowerCase();
  const validShare = /^[a-z0-9]{10}$/.test(shareId) ? shareId : "";
  const style = cleanText(body?.style, 40) || "brand";
  const title = cleanText(body?.title, 120);
  const before = Math.max(0, Math.min(100, Math.round(Number(body?.scoreBefore) || 0)));
  const after = Math.max(0, Math.min(100, Math.round(Number(body?.scoreAfter) || 0)));
  const html = typeof body?.html === "string" ? body.html : "";

  if (validShare && !host) {
    try {
      const { response, body: visitedHost } = await rest(base, key, "rpc/upl_site_visit", {
        method: "POST",
        body: JSON.stringify({ p_share_id: validShare }),
      }, fetchImpl);
      if (response.ok && typeof visitedHost === "string" && visitedHost) host = cleanHost(visitedHost);
    } catch {
      // A visit count must never break the shared page itself.
    }
  }

  const forwarded = request.headers.get("x-forwarded-for") || request.headers.get("cf-connecting-ip") || "";
  const ip = forwarded.split(",")[0].trim();
  let hash = null;
  try {
    hash = ip ? await hashIp(ip) : null;
  } catch {
    hash = null;
  }

  let eventResponse;
  let eventBody;
  try {
    ({ response: eventResponse, body: eventBody } = await rest(base, key, "rpc/upl_record_event", {
      method: "POST",
      body: JSON.stringify({
        p_kind: kind,
        p_host: host,
        p_hash: hash,
        p_user: null,
        p_score_before: before || null,
        p_score_after: after || null,
        p_style: style || null,
        p_took: typeof body?.tookUpgrade === "boolean" ? body.tookUpgrade : kind === "download" ? true : null,
      }),
    }, fetchImpl));
  } catch (error) {
    console.error("upl-stats: event failed", error);
    return failure(502, "UPSTREAM", "We could not count that just now.", origin);
  }

  if (!eventResponse.ok) {
    console.error("upl-stats: event rejected", eventResponse.status);
    return failure(502, "UPSTREAM", "We could not count that just now.", origin);
  }
  if (eventBody?.ok === false) {
    if (eventBody.reason === "cap") return failure(429, "CAP", "Too many events from here today.", origin);
    return failure(400, "BAD_EVENT", "That event was not accepted.", origin);
  }

  if (kind === "upgrade_shown") {
    if (!host || html.length < 20) return failure(400, "BAD_SITE", "The upgraded page is incomplete.", origin);
    if (html.length > STATS_MAX_HTML) return failure(413, "TOO_LARGE", "That page is too large for the wall.", origin);
    try {
      const { response } = await rest(base, key, "upl_sites", {
        method: "POST",
        prefer: "return=minimal",
        body: JSON.stringify({
          host,
          title: title || host,
          score_before: before,
          score_after: after,
          first_paint_before: Number(body?.firstPaintBefore) || null,
          first_paint_after: Number(body?.firstPaintAfter) || null,
          style,
          fixes: Array.isArray(body?.fixes)
            ? body.fixes.filter((item) => typeof item === "string" && item.trim()).slice(0, 2).map((item) => item.trim().replace(/\s+/g, " ").slice(0, 80))
            : null,
          public_html: html,
          wall_image: firstImage(html),
          took_upgrade: false,
          visits: 0,
        }),
      }, fetchImpl);
      if (!response.ok) console.error("upl-stats: wall row rejected", response.status);
    } catch (error) {
      console.error("upl-stats: wall row failed", error);
    }
  }

  if (kind === "upgrade_shared" && validShare && host) {
    try {
      await rest(base, key, "rpc/upl_site_shared", {
        method: "POST",
        body: JSON.stringify({ p_host: host, p_style: style, p_share_id: validShare }),
      }, fetchImpl);
    } catch {
      /* the share still works */
    }
  }

  if (kind === "download" && host) {
    try {
      await rest(base, key, "rpc/upl_site_downloaded", {
        method: "POST",
        body: JSON.stringify({ p_host: host, p_style: style }),
      }, fetchImpl);
    } catch {
      /* the download still works */
    }
  }

  return json({ ok: true }, 200, {}, origin);
}

// ---- handler ----
// Uplift — upl-stats. Public GET for the numbers, public POST for one event.
// The service role key stays in the Supabase runtime. Responses never include
// an email, a raw IP or a user id.


async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(`uplift-stats-v1:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve((request: Request) =>
  handleStats(request, {
    env: Deno.env,
    fetch,
    now: Date.now(),
    hashIp,
  })
);
