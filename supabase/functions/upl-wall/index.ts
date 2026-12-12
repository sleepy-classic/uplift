// GENERATED FILE — do not edit by hand.
// Source: shared/wall.js + supabase/functions/upl-wall/handler.ts
// Rebuild with: npm run bundle

// ---- shared/wall.js ----
// Uplift — the public wall. Only rows the owner shows on the wall leave this
// function. Reaction counts are read from the entry row; the browser never
// supplies a count. One person can hold one kind per entry.

const WALL_ORIGINS = [
  "https://uplift-nro00c.freebuff.site",
  "https://uplift-nro00c-preview.freebuff.site",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

const REACTION_KINDS = ["nice", "wow", "same"];
const WALL_LIMIT = 60;

const HOST_SHAPE = /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])$/;
const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PERSON_SHAPE = /^[a-z0-9-]{16,80}$/i;
const SITE_FIELDS =
  "id,host,title,score_before,score_after,style,industry,took_upgrade,featured,visits,created_at,wall_image,reactions_nice,reactions_wow,reactions_same,reactions_total";

function allowedOrigin(origin) {
  return !origin || WALL_ORIGINS.includes(origin);
}

function cors(origin) {
  const headers = {
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization, x-uplift-device",
    "access-control-max-age": "86400",
    vary: "origin",
  };
  if (origin && WALL_ORIGINS.includes(origin)) headers["access-control-allow-origin"] = origin;
  return headers;
}

function json(payload, status = 200, origin = "") {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...cors(origin),
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function failure(status, code, message, origin = "") {
  return json({ ok: false, error: { code, message } }, status, origin);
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

function cleanImage(value) {
  const url = String(value ?? "").trim();
  if (!/^https?:\/\//i.test(url)) return "";
  return url.length <= 2048 ? url : "";
}

function count(value) {
  return Math.max(0, Math.round(Number(value) || 0));
}

function cleanSite(site) {
  const counts = {
    nice: count(site?.reactions_nice),
    wow: count(site?.reactions_wow),
    same: count(site?.reactions_same),
  };
  counts.total = count(site?.reactions_total) || counts.nice + counts.wow + counts.same;
  return {
    id: String(site?.id ?? ""),
    host: String(site?.host ?? ""),
    title: String(site?.title ?? ""),
    scoreBefore: count(site?.score_before),
    scoreAfter: count(site?.score_after),
    style: String(site?.style ?? ""),
    industry: String(site?.industry ?? ""),
    tookUpgrade: Boolean(site?.took_upgrade),
    featured: Boolean(site?.featured),
    visits: count(site?.visits),
    when: String(site?.created_at ?? ""),
    image: cleanImage(site?.wall_image),
    counts,
    myReaction: null,
  };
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

async function verifyUser(request, fetchImpl, env, base) {
  const header = request.headers.get("authorization") || "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return { userId: null, invalid: false };
  const key = env?.get?.("SUPABASE_ANON_KEY") || env?.get?.("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!key) return { userId: null, invalid: true };
  try {
    const response = await fetchImpl(`${base}/auth/v1/user`, {
      headers: { apikey: key, authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return { userId: null, invalid: true };
    const user = await response.json();
    return user?.id ? { userId: String(user.id), invalid: false } : { userId: null, invalid: true };
  } catch {
    return { userId: null, invalid: true };
  }
}

async function hashPerson(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function personOf(request, fetchImpl, env, base) {
  const user = await verifyUser(request, fetchImpl, env, base);
  if (user.invalid) return { personId: null, error: "Your session has ended. Sign in again." };
  if (user.userId) return { personId: await hashPerson(`user:${user.userId}`), userId: user.userId };
  const device = String(request.headers.get("x-uplift-device") || "").trim();
  if (!PERSON_SHAPE.test(device)) return { personId: null, error: "This device has no wall id yet." };
  return { personId: await hashPerson(`device:${device}`), userId: null };
}

async function rowsForSites(fetchImpl, base, key, personId, sites) {
  if (!personId || !sites.length) return;
  const ids = sites.map((site) => site.id).filter(Boolean);
  if (!ids.length) return;
  try {
    const { response, body } = await rest(
      fetchImpl,
      base,
      key,
      `upl_wall_reactions?select=site_id,kind&person_id=eq.${personId}&site_id=in.(${ids.join(",")})&limit=${WALL_LIMIT}`,
    );
    if (!response.ok || !Array.isArray(body)) return;
    const byId = new Map(body.map((row) => [String(row.site_id), String(row.kind)]));
    for (const site of sites) site.myReaction = byId.get(site.id) || null;
  } catch {
    /* Counts still show; only the person's own mark is missing. */
  }
}

async function readWall(request, fetchImpl, env, base, key, origin) {
  const url = new URL(request.url);
  const host = cleanHost(url.searchParams.get("host"));
  if (url.searchParams.has("host") && (!host || !HOST_SHAPE.test(host))) {
    return failure(400, "HOST", "That site address is not valid.", origin);
  }

  const path = host
    ? `upl_sites?select=${SITE_FIELDS}&shown_on_wall=eq.true&host=eq.${encodeURIComponent(host)}&order=created_at.desc&limit=1`
    : `upl_sites?select=${SITE_FIELDS}&shown_on_wall=eq.true&order=created_at.desc&limit=${WALL_LIMIT}`;

  let response;
  let body;
  try {
    ({ response, body } = await rest(fetchImpl, base, key, path));
  } catch {
    return failure(502, "UPSTREAM", "The wall is not reachable just now.", origin);
  }
  if (!response.ok) {
    return failure(502, "UPSTREAM", "The wall is not reachable just now.", origin);
  }

  const sites = (Array.isArray(body) ? body : [])
    .map(cleanSite)
    .filter((site) => site.id && site.host);
  await rowsForSites(fetchImpl, base, key, (await personOf(request, fetchImpl, env, base)).personId, sites);
  return json({ ok: true, sites, updatedAt: new Date().toISOString() }, 200, origin);
}

async function writeReaction(request, fetchImpl, env, base, key, origin) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return failure(400, "BAD_BODY", "Send a JSON reaction.", origin);
  }

  const siteId = String(payload?.siteId ?? "").trim();
  const kind = String(payload?.kind ?? "").trim().toLowerCase();
  if (!UUID_SHAPE.test(siteId)) return failure(400, "SITE", "That wall entry is not valid.", origin);
  if (!REACTION_KINDS.includes(kind)) return failure(400, "KIND", "Use nice, wow or same.", origin);

  const person = await personOf(request, fetchImpl, env, base);
  if (!person.personId) return failure(401, "PERSON", person.error || "A person id is needed.", origin);

  let siteResponse;
  let siteRows;
  try {
    ({ response: siteResponse, body: siteRows } = await rest(
      fetchImpl,
      base,
      key,
      `upl_sites?id=eq.${encodeURIComponent(siteId)}&shown_on_wall=eq.true&select=id&limit=1`,
    ));
  } catch {
    return failure(502, "UPSTREAM", "The wall is not reachable just now.", origin);
  }
  if (!siteResponse.ok) return failure(502, "UPSTREAM", "The wall is not reachable just now.", origin);
  if (!Array.isArray(siteRows) || siteRows.length === 0) {
    return failure(404, "SITE", "That wall entry is not here.", origin);
  }

  let saved;
  try {
    saved = await rest(fetchImpl, base, key, "upl_wall_reactions?on_conflict=site_id,person_id", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=minimal",
      body: { site_id: siteId, person_id: person.personId, kind },
    });
  } catch {
    return failure(502, "UPSTREAM", "The reaction could not be saved just now.", origin);
  }
  if (!saved.response.ok) {
    return failure(502, "UPSTREAM", "The reaction could not be saved just now.", origin);
  }

  let countsResponse;
  let countsRows;
  try {
    ({ response: countsResponse, body: countsRows } = await rest(
      fetchImpl,
      base,
      key,
      `upl_sites?id=eq.${encodeURIComponent(siteId)}&select=reactions_nice,reactions_wow,reactions_same,reactions_total&limit=1`,
    ));
  } catch {
    return failure(502, "UPSTREAM", "The reaction was saved, but its count could not be read.", origin);
  }
  if (!countsResponse.ok || !Array.isArray(countsRows) || !countsRows[0]) {
    return failure(502, "UPSTREAM", "The reaction was saved, but its count could not be read.", origin);
  }

  const row = countsRows[0];
  const counts = {
    nice: count(row.reactions_nice),
    wow: count(row.reactions_wow),
    same: count(row.reactions_same),
  };
  counts.total = count(row.reactions_total) || counts.nice + counts.wow + counts.same;
  return json({ ok: true, siteId, kind, counts, mine: kind }, 200, origin);
}

async function handleWall(request, deps = {}) {
  const env = deps.env;
  const fetchImpl = deps.fetch || fetch;
  const origin = request.headers.get("origin") || "";

  if (!allowedOrigin(origin)) {
    return json({ ok: false, error: { code: "ORIGIN", message: "This origin may not read the wall." } }, 403, origin);
  }
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (request.method !== "GET" && request.method !== "POST") {
    return json({ ok: false, error: { code: "METHOD", message: "Use GET or POST." } }, 405, origin);
  }

  const base = env?.get?.("SUPABASE_URL") ?? "";
  const key = env?.get?.("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!base || !key) {
    return json({ ok: false, error: { code: "NOT_CONFIGURED", message: "The wall is not set up." } }, 500, origin);
  }

  return request.method === "POST"
    ? writeReaction(request, fetchImpl, env, base, key, origin)
    : readWall(request, fetchImpl, env, base, key, origin);
}

// ---- handler ----
// Uplift — upl-wall. The public wall list, without emails, IPs or private rows.

Deno.serve((request: Request) =>
  handleWall(request, {
    env: Deno.env,
    fetch,
  }),
);
