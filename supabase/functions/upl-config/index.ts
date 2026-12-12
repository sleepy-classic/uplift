// GENERATED FILE — do not edit by hand.
// Source: shared/settings.js + supabase/functions/upl-config/handler.ts
// Rebuild with: npm run bundle

// ---- shared/settings.js ----
// Uplift — public settings. The private table is read with the service role;
// only the four safe fields leave the function. Every page uses these values,
// and the defaults are today's values when the row is missing.

const SETTINGS_DEFAULTS = {
  priceLine: "Free to look. 29 € to keep the code.",
  freeSiteLimit: 10,
  dailyCheckCap: 600,
  wallHeadline: "Real shops. Better pages.",
};

const SETTINGS_ORIGINS = [
  "https://uplift-nro00c.freebuff.site",
  "https://uplift-nro00c-preview.freebuff.site",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

function allowedOrigin(origin) {
  return !origin || SETTINGS_ORIGINS.includes(origin);
}

function cors(origin) {
  const headers = {
    "access-control-allow-methods": "GET, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    vary: "origin",
  };
  if (origin && SETTINGS_ORIGINS.includes(origin)) headers["access-control-allow-origin"] = origin;
  return headers;
}

function json(payload, status = 200, headers = {}, origin = "") {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...cors(origin),
      "content-type": "application/json; charset=utf-8",
      ...headers,
    },
  });
}

function text(value, max, fallback) {
  const clean = String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  return clean || fallback;
}

function integer(value, min, max, fallback) {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

function normalizeSettings(row) {
  return {
    priceLine: text(row?.price_line, 160, SETTINGS_DEFAULTS.priceLine),
    freeSiteLimit: integer(row?.free_site_limit, 1, 100, SETTINGS_DEFAULTS.freeSiteLimit),
    dailyCheckCap: integer(row?.daily_check_cap, 1, 10000, SETTINGS_DEFAULTS.dailyCheckCap),
    wallHeadline: text(row?.wall_headline, 120, SETTINGS_DEFAULTS.wallHeadline),
  };
}

async function handleConfig(request, deps = {}) {
  const env = deps.env;
  const fetchImpl = deps.fetch || fetch;
  const origin = request.headers.get("origin") || "";

  if (!allowedOrigin(origin)) {
    return json({ ok: false, error: { code: "ORIGIN", message: "This origin may not read the settings." } }, 403, {}, origin);
  }
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (request.method !== "GET") {
    return json({ ok: false, error: { code: "METHOD", message: "Use GET." } }, 405, {}, origin);
  }

  const base = env?.get?.("SUPABASE_URL") ?? "";
  const key = env?.get?.("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  let settings = SETTINGS_DEFAULTS;
  if (base && key) {
    try {
      const response = await fetchImpl(`${base}/rest/v1/upl_settings?id=eq.1&select=price_line,free_site_limit,daily_check_cap,wall_headline`, {
        headers: { apikey: key, authorization: `Bearer ${key}`, accept: "application/json" },
        cache: "no-store",
      });
      if (response.ok) {
        const rows = await response.json();
        if (Array.isArray(rows) && rows[0]) settings = normalizeSettings(rows[0]);
      }
    } catch {
      // A missing row or a short outage must not break the public pages.
    }
  }

  return json(
    { ok: true, ...settings },
    200,
    { "cache-control": "public, max-age=15, s-maxage=15, stale-while-revalidate=15" },
    origin,
  );
}

// ---- handler ----
// Uplift — upl-config. Public, safe settings for every page.

Deno.serve((request: Request) =>
  handleConfig(request, {
    env: Deno.env,
    fetch,
  }),
);
