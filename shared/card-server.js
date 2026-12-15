// Uplift — upl-card. One PNG for one real site and one card version.
// The score comes from the wall row or the check event, never from the query.
// A rendered card is kept in upl_cards and served again with a long cache.

import { BADGE_VERSION, badgePng, badgeScore, cardModel, scoreCardPng, shareCardPng, CARD_VERSION, SHARE_VERSION } from "./card.js";

const HOST_SHAPE = /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])$/;
const VERSION_SHAPE = /^[a-z0-9.]{1,12}$/;

function envValue(env, name) {
  if (!env) return "";
  if (typeof env.get === "function") return String(env.get(name) || "");
  return String(env[name] || "");
}

function pngHeaders(bytes, hit, cache = "public, max-age=31536000, immutable") {
  return {
    "content-type": "image/png",
    "content-length": String(bytes.length),
    "cache-control": cache,
    "access-control-allow-origin": "*",
    "x-uplift-card": hit ? "hit" : "miss",
    "x-content-type-options": "nosniff",
  };
}

function plain(status, message, cache = "no-store") {
  return new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": cache },
  });
}

function fromBase64(value) {
  const binary = atob(String(value || ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function rest(fetchImpl, base, key, path, options = {}) {
  const response = await fetchImpl(`${base}/rest/v1/${path}`, {
    method: options.method || "GET",
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      accept: "application/json",
      ...(options.prefer ? { prefer: options.prefer } : {}),
      ...(options.body ? { "content-type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });
  const body = await response.json().catch(() => null);
  return { response, body };
}

async function newestRow(fetchImpl, base, key, table, host, select, extra = "") {
  const { response, body } = await rest(
    fetchImpl,
    base,
    key,
    `${table}?select=${select}&host=eq.${encodeURIComponent(host)}${extra}&order=created_at.desc&limit=1`,
  );
  if (!response.ok || !Array.isArray(body) || body.length === 0) return null;
  return body[0];
}

export function cardKey(model, version) {
  const fixes = model.fixes.join(">");
  const lang = model.lang && model.lang !== "en" ? `|${model.lang}` : "";
  return `v${version}|${model.host}|${model.before ?? ""}|${model.after ?? ""}|${model.style}${lang}|${fixes}`.slice(0, 320);
}

export function badgeKey(host, score, version) {
  return `badge|v${version}|${host}|${score}`.slice(0, 320);
}

export function shareKey(host, score, shape, version, lang = "en") {
  const suffix = lang && lang !== "en" ? `|${lang}` : "";
  return `share|v${version}|${shape}|${host || "generic"}|${score ?? ""}${suffix}`.slice(0, 320);
}

/** The small badge. It reads the last score on record and nothing else. */
export async function handleBadge(request, deps = {}) {
  const env = deps.env;
  const fetchImpl = deps.fetch || fetch;
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, OPTIONS",
        "access-control-max-age": "86400",
      },
    });
  }
  if (request.method !== "GET" && request.method !== "HEAD") return plain(405, "Use GET.");

  const url = new URL(request.url);
  const host = String(url.searchParams.get("host") || "").trim().toLowerCase();
  if (!HOST_SHAPE.test(host)) return plain(404, "No badge for that site.");
  const lookup = host.replace(/^www\./, "");
  const version = VERSION_SHAPE.test(String(url.searchParams.get("v") || ""))
    ? String(url.searchParams.get("v"))
    : BADGE_VERSION;

  const base = envValue(env, "SUPABASE_URL");
  const key = envValue(env, "SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key) return plain(404, "No badge for that site.");

  let score = null;
  try {
    const site = await newestRow(
      fetchImpl,
      base,
      key,
      "upl_sites",
      lookup,
      "score_before,score_after,created_at",
    );
    if (site) score = badgeScore(site.score_after ?? site.score_before);
    if (score === null) {
      const check = await newestRow(
        fetchImpl,
        base,
        key,
        "upl_events",
        lookup,
        "score_before,score_after,created_at",
        "&kind=eq.check",
      );
      if (check) score = badgeScore(check.score_before ?? check.score_after);
    }
  } catch {
    return plain(404, "No badge for that site.");
  }

  if (score === null) return plain(404, "No badge for that site.");
  const cacheKey = badgeKey(host, score, version);
  const cache = "public, max-age=300, stale-while-revalidate=300";

  try {
    const { response, body } = await rest(
      fetchImpl,
      base,
      key,
      `upl_cards?select=png,bytes&key=eq.${encodeURIComponent(cacheKey)}&limit=1`,
    );
    if (response.ok && Array.isArray(body) && body[0]?.png) {
      const bytes = fromBase64(body[0].png);
      return new Response(request.method === "HEAD" ? null : bytes, { headers: pngHeaders(bytes, true, cache) });
    }
  } catch {
    /* A cache read failure falls through to a fresh render. */
  }

  const png = badgePng(score);
  if (!png || png.length === 0) return plain(404, "No badge for that site.");

  try {
    await rest(fetchImpl, base, key, "upl_cards", {
      method: "POST",
      prefer: "resolution=ignore-duplicates,return=minimal",
      body: { key: cacheKey, host, png: toBase64(png), bytes: png.length },
    });
  } catch {
    /* The badge still goes out even if the cache write fails. */
  }

  return new Response(request.method === "HEAD" ? null : png, { headers: pngHeaders(png, false, cache) });
}

export async function handleCard(request, deps = {}) {
  const env = deps.env;
  const fetchImpl = deps.fetch || fetch;
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, OPTIONS",
        "access-control-max-age": "86400",
      },
    });
  }
  if (request.method !== "GET") return plain(405, "Use GET.");

  const url = new URL(request.url);
  if (url.searchParams.get("kind") === "share") return handleShareCard(request, deps);
  const host = String(url.searchParams.get("host") || "").trim().toLowerCase();
  const lang = ["en", "de", "es", "fr", "tr"].includes(url.searchParams.get("lang")) ? url.searchParams.get("lang") : "en";
  if (!HOST_SHAPE.test(host)) return plain(404, "No card for that site.");
  // A www address uses the same wall row as its apex.
  const lookup = host.replace(/^www\./, "");
  const version = VERSION_SHAPE.test(String(url.searchParams.get("v") || ""))
    ? String(url.searchParams.get("v"))
    : CARD_VERSION;

  const base = envValue(env, "SUPABASE_URL");
  const key = envValue(env, "SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key) return plain(404, "No card for that site.");

  let model = null;
  try {
    const site = await newestRow(
      fetchImpl,
      base,
      key,
      "upl_sites",
      lookup,
      "score_before,score_after,style,fixes,created_at",
    );
    if (site) {
      model = cardModel({
        host,
        before: site.score_before,
        after: site.score_after,
        style: site.style,
        lang,
        fixes: Array.isArray(site.fixes) ? site.fixes : [],
      });
    } else {
      const check = await newestRow(
        fetchImpl,
        base,
        key,
        "upl_events",
        lookup,
        "score_before,score_after,style,created_at",
        "&kind=eq.check",
      );
      if (check) {
        const score = check.score_before ?? check.score_after;
        model = cardModel({
          host,
          before: score,
          after: null,
          style: check.style || "",
          lang,
          fixes: [],
        });
      }
    }
  } catch {
    return plain(404, "No card for that site.");
  }

  if (!model) return plain(404, "No card for that site.");
  const cacheKey = cardKey(model, version);

  try {
    const { response, body } = await rest(
      fetchImpl,
      base,
      key,
      `upl_cards?select=png,bytes&key=eq.${encodeURIComponent(cacheKey)}&limit=1`,
    );
    if (response.ok && Array.isArray(body) && body[0]?.png) {
      const bytes = fromBase64(body[0].png);
      return new Response(bytes, { headers: pngHeaders(bytes, true) });
    }
  } catch {
    /* A cache read failure falls through to a fresh render. */
  }

  const png = scoreCardPng(model);
  if (!png || png.length === 0) return plain(404, "No card for that site.");

  try {
    await rest(fetchImpl, base, key, "upl_cards", {
      method: "POST",
      prefer: "resolution=ignore-duplicates,return=minimal",
      body: { key: cacheKey, host, png: toBase64(png), bytes: png.length },
    });
  } catch {
    /* The card still goes out even if the cache write fails. */
  }

  return new Response(png, { headers: pngHeaders(png, false) });
}

/**
 * A share picture for links or posts. A known host gets its real score card;
 * no host or no score gets the generic "Checked by Uplift" card. Never a 404
 * for a missing score, because the invite page must always have a picture.
 */
export async function handleShareCard(request, deps = {}) {
  const env = deps.env;
  const fetchImpl = deps.fetch || fetch;
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, HEAD, OPTIONS",
        "access-control-max-age": "86400",
      },
    });
  }
  if (request.method !== "GET" && request.method !== "HEAD") return plain(405, "Use GET.");

  const url = new URL(request.url);
  const wanted = url.searchParams.get("shape");
  const shape = wanted === "square" || wanted === "story" ? wanted : "link";
  const host = String(url.searchParams.get("host") || "").trim().toLowerCase();
  const lang = ["en", "de", "es", "fr", "tr"].includes(url.searchParams.get("lang")) ? url.searchParams.get("lang") : "en";
  const version = VERSION_SHAPE.test(String(url.searchParams.get("v") || ""))
    ? String(url.searchParams.get("v"))
    : SHARE_VERSION;

  let model = null;
  let score = null;
  const base = envValue(env, "SUPABASE_URL");
  const key = envValue(env, "SUPABASE_SERVICE_ROLE_KEY");
  if (HOST_SHAPE.test(host) && base && key) {
    const lookup = host.replace(/^www\./, "");
    try {
      const site = await newestRow(
        fetchImpl,
        base,
        key,
        "upl_sites",
        lookup,
        "score_before,score_after,style,fixes,created_at",
      );
      if (site) {
        model = cardModel({
          host,
          before: site.score_before,
          after: site.score_after,
          style: site.style,
          lang,
          fixes: Array.isArray(site.fixes) ? site.fixes : [],
        });
      } else {
        const check = await newestRow(
          fetchImpl,
          base,
          key,
          "upl_events",
          lookup,
          "score_before,score_after,style,created_at",
          "&kind=eq.check",
        );
        if (check) {
          model = cardModel({
            host,
            before: check.score_before ?? check.score_after,
            after: null,
            style: check.style || "",
            lang,
            fixes: [],
          });
        }
      }
      score = model ? model.after ?? model.before : null;
    } catch {
      model = null;
      score = null;
    }
  }

  const cacheKey = shareKey(host, score, shape, version, lang);
  const cache = "public, max-age=31536000, immutable";

  if (base && key) {
    try {
      const { response, body } = await rest(
        fetchImpl,
        base,
        key,
        `upl_cards?select=png,bytes&key=eq.${encodeURIComponent(cacheKey)}&limit=1`,
      );
      if (response.ok && Array.isArray(body) && body[0]?.png) {
        const bytes = fromBase64(body[0].png);
        return new Response(request.method === "HEAD" ? null : bytes, { headers: pngHeaders(bytes, true, cache) });
      }
    } catch {
      /* A cache read failure falls through to a fresh render. */
    }
  }

  const png = shareCardPng(model, shape, lang);
  if (!png || png.length === 0) return plain(404, "No picture for that share.");

  if (base && key) {
    try {
      await rest(fetchImpl, base, key, "upl_cards", {
        method: "POST",
        prefer: "resolution=ignore-duplicates,return=minimal",
        body: { key: cacheKey, host: host || "generic", png: toBase64(png), bytes: png.length },
      });
    } catch {
      /* The picture still goes out even if the cache write fails. */
    }
  }

  return new Response(request.method === "HEAD" ? null : png, { headers: pngHeaders(png, false, cache) });
}
