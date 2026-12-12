// GENERATED FILE — do not edit by hand.
// Source: shared/link.js + supabase/functions/upl-link/handler.ts
// Rebuild with: npm run bundle

// ---- shared/link.js ----
// Uplift — Discord links. The bot gets one small, read-only view of one
// account. Codes are hashed, one use only, ten minutes, and every call is
// logged without an IP. Only the service role touches these tables.

const LINK_DEFAULT_ORIGIN = "https://uplift-nro00c.freebuff.site";
const LINK_CODE_MINUTES = 10;
const LINK_LOCK_MINUTES = 60;
const LINK_RATE_ID = 20;
const LINK_RATE_ALL = 200;

function linkEnv(env, name) {
  if (!env) return "";
  if (typeof env.get === "function") return String(env.get(name) || "");
  return String(env[name] || "");
}

function linkClean(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function linkOrigin(env) {
  return (linkEnv(env, "PUBLIC_ORIGIN") || LINK_DEFAULT_ORIGIN).replace(/\/+$/, "");
}

function linkJson(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function linkResult(status, payload) {
  return { status, payload };
}

function linkRestHeaders(env) {
  const key = linkEnv(env, "SUPABASE_SERVICE_ROLE_KEY");
  return { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
}

async function linkRest(fetchImpl, env, path, init = {}) {
  const base = linkEnv(env, "SUPABASE_URL").replace(/\/+$/, "");
  const key = linkEnv(env, "SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key) return null;
  return fetchImpl(`${base}/rest/v1/${path}`, {
    ...init,
    headers: { ...linkRestHeaders(env), ...(init.headers || {}) },
    cache: "no-store",
  });
}

async function linkRows(fetchImpl, env, path) {
  const response = await linkRest(fetchImpl, env, path);
  if (!response?.ok) return null;
  try {
    const value = await response.json();
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

async function linkHash(code) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`uplift-link:${code}`));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function linkCode() {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const value = new DataView(bytes.buffer).getUint32(0) % 1000000;
  return String(value).padStart(6, "0");
}

function linkAvatar(value) {
  const url = linkClean(value).slice(0, 500);
  return /^https:\/\/[^\s]+$/i.test(url) ? url : "";
}

function linkDiscordId(value) {
  const id = linkClean(value);
  return /^[A-Za-z0-9_-]{1,64}$/.test(id) ? id : "";
}

function linkFuture(value, now = Date.now()) {
  const time = Date.parse(value || "");
  return Number.isFinite(time) && time > now;
}

async function linkFindByUser(fetchImpl, env, userId) {
  const list = await linkRows(
    fetchImpl,
    env,
    `upl_links?select=*&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
  );
  return list?.[0] || null;
}

async function linkFindByDiscord(fetchImpl, env, discordId) {
  const list = await linkRows(
    fetchImpl,
    env,
    `upl_links?select=*&discord_id=eq.${encodeURIComponent(discordId)}&limit=1`,
  );
  return list?.[0] || null;
}

async function linkFindByCode(fetchImpl, env, hash) {
  const now = encodeURIComponent(new Date().toISOString());
  const list = await linkRows(
    fetchImpl,
    env,
    `upl_links?select=*&code_hash=eq.${hash}&code_expires_at=gt.${now}&limit=1`,
  );
  return list?.[0] || null;
}

async function linkPatch(fetchImpl, env, id, patch) {
  const response = await linkRest(fetchImpl, env, `upl_links?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { prefer: "return=representation" },
    body: JSON.stringify(patch),
  });
  return Boolean(response?.ok);
}

async function linkDelete(fetchImpl, env, filter) {
  const response = await linkRest(fetchImpl, env, `upl_links?${filter}`, { method: "DELETE" });
  return Boolean(response?.ok);
}

async function linkLog(fetchImpl, env, discordId, action, ok) {
  try {
    await linkRest(fetchImpl, env, "upl_link_log", {
      method: "POST",
      body: JSON.stringify({ discord_id: discordId, action, ok: Boolean(ok) }),
    });
  } catch {
    // A missing log must never break a link.
  }
}

async function linkRecentFailures(fetchImpl, env, discordId) {
  const since = encodeURIComponent(new Date(Date.now() - 10 * 60_000).toISOString());
  const list = await linkRows(
    fetchImpl,
    env,
    `upl_link_log?select=id&discord_id=eq.${encodeURIComponent(discordId)}&action=eq.exchange&ok=eq.false&created_at=gte.${since}&limit=5`,
  );
  return list?.length || 0;
}

async function linkWrong(fetchImpl, env, discordId, row) {
  if (!row) return;
  const next = (await linkRecentFailures(fetchImpl, env, discordId)) + 1;
  await linkPatch(fetchImpl, env, row.id, {
    tries: next,
    locked_until: next >= 5 ? new Date(Date.now() + LINK_LOCK_MINUTES * 60_000).toISOString() : null,
  });
}

async function linkRate(fetchImpl, env, discordId) {
  const since = encodeURIComponent(new Date(Date.now() - 60_000).toISOString());
  const mine = await linkRows(
    fetchImpl,
    env,
    `upl_link_log?select=id&discord_id=eq.${encodeURIComponent(discordId)}&created_at=gte.${since}&limit=${LINK_RATE_ID}`,
  );
  if (mine && mine.length >= LINK_RATE_ID) return "id";
  const all = await linkRows(
    fetchImpl,
    env,
    `upl_link_log?select=id&created_at=gte.${since}&limit=${LINK_RATE_ALL}`,
  );
  if (all && all.length >= LINK_RATE_ALL) return "all";
  return "";
}

async function linkCount(fetchImpl, env, userId, kind) {
  const list = await linkRows(
    fetchImpl,
    env,
    `upl_events?select=id&user_id=eq.${encodeURIComponent(userId)}&kind=eq.${kind}&limit=10000`,
  );
  return list?.length || 0;
}

async function linkPayload(fetchImpl, env, userId) {
  const profiles = await linkRows(
    fetchImpl,
    env,
    `upl_profiles?select=name,created_at&id=eq.${encodeURIComponent(userId)}&limit=1`,
  );
  const sites = await linkRows(
    fetchImpl,
    env,
    `upl_published?select=slug,title,live,build_version,views,expires_at&owner_id=eq.${encodeURIComponent(userId)}&order=updated_at.desc&limit=100`,
  );
  const builds = await linkRows(
    fetchImpl,
    env,
    `upl_builds?select=id,score,style,created_at&owner_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=50`,
  );
  const [checks, upgrades] = await Promise.all([
    linkCount(fetchImpl, env, userId, "check"),
    linkCount(fetchImpl, env, userId, "upgrade_shown"),
  ]);
  if (!profiles || !sites || !builds) return null;
  const profile = profiles[0];
  const now = Date.now();
  return {
    ok: true,
    account: {
      name: linkClean(profile?.name || "Friend").slice(0, 80),
      createdAt: profile?.created_at || "",
    },
    sites: sites.map((row) => ({
      slug: String(row.slug || ""),
      title: linkClean(row.title || row.slug || "").slice(0, 160),
      live: Boolean(row.live) && !(row.expires_at && Date.parse(row.expires_at) <= now),
      views: Number(row.views) || 0,
      version: Number(row.build_version) || 1,
      url: `${linkOrigin(env)}/s/${row.slug}`,
    })),
    builds: builds.map((row) => ({
      id: String(row.id || ""),
      score: Number(row.score) || 0,
      style: String(row.style || ""),
      createdAt: row.created_at || "",
    })),
    score: { checks, upgrades },
  };
}

function linkLockMessage() {
  return "Too many wrong codes. New codes are paused for an hour.";
}

async function linkStatus(fetchImpl, env, userId) {
  const row = await linkFindByUser(fetchImpl, env, userId);
  if (!row) return linkResult(200, { ok: true, linked: false });
  return linkResult(200, {
    ok: true,
    linked: Boolean(row.discord_id),
    discordName: linkClean(row.discord_name || "").slice(0, 80),
    discordAvatar: linkAvatar(row.discord_avatar),
    createdAt: row.discord_id ? row.created_at : "",
    codeExpiresAt: row.code_hash && linkFuture(row.code_expires_at) ? row.code_expires_at : "",
    lockedUntil: linkFuture(row.locked_until) ? row.locked_until : "",
  });
}

async function linkMakeCode(fetchImpl, env, userId) {
  const row = await linkFindByUser(fetchImpl, env, userId);
  if (row && linkFuture(row.locked_until)) {
    return linkResult(429, { ok: false, reason: "locked", message: linkLockMessage(), lockedUntil: row.locked_until });
  }
  const code = linkCode();
  const expiresAt = new Date(Date.now() + LINK_CODE_MINUTES * 60_000).toISOString();
  const response = await linkRest(fetchImpl, env, "upl_links?on_conflict=user_id", {
    method: "POST",
    headers: { prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({
      user_id: userId,
      code_hash: await linkHash(code),
      code_expires_at: expiresAt,
      tries: 0,
      locked_until: null,
    }),
  });
  if (!response?.ok) {
    const status = response?.status === 409 ? 409 : 502;
    return linkResult(status, {
      ok: false,
      reason: "save",
      message: "The code could not be made just now. Try again.",
    });
  }
  return linkResult(200, { ok: true, code, expiresAt, minutes: LINK_CODE_MINUTES });
}

async function linkDisconnect(fetchImpl, env, userId) {
  const response = await linkRest(fetchImpl, env, `upl_links?user_id=eq.${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
  if (!response?.ok) {
    return linkResult(502, { ok: false, reason: "save", message: "The Discord link could not be removed." });
  }
  return linkResult(200, { ok: true });
}

async function linkExchange(fetchImpl, env, body, discordId) {
  const existing = await linkFindByDiscord(fetchImpl, env, discordId);
  if (existing && linkFuture(existing.locked_until)) {
    return linkResult(429, { ok: false, reason: "locked", message: linkLockMessage() });
  }
  const code = linkClean(body.code);
  if (!/^\d{6}$/.test(code)) {
    await linkWrong(fetchImpl, env, discordId, existing);
    await linkLog(fetchImpl, env, discordId, "exchange", false);
    return linkResult(200, { ok: false, reason: "code" });
  }

  const hash = await linkHash(code);
  const target = await linkFindByCode(fetchImpl, env, hash);
  if (!target) {
    await linkWrong(fetchImpl, env, discordId, existing);
    await linkLog(fetchImpl, env, discordId, "exchange", false);
    return linkResult(200, { ok: false, reason: "code" });
  }

  let replaced = false;
  if (existing && existing.id !== target.id) {
    replaced = true;
    await linkDelete(fetchImpl, env, `id=eq.${encodeURIComponent(existing.id)}`);
  }

  const name = linkClean(body.discordName || "Discord user").slice(0, 80);
  const saved = await linkPatch(fetchImpl, env, target.id, {
    discord_id: discordId,
    discord_name: name,
    discord_avatar: linkAvatar(body.discordAvatar),
    created_at: new Date().toISOString(),
    code_hash: null,
    code_expires_at: null,
    tries: 0,
    locked_until: null,
  });
  if (!saved) {
    await linkLog(fetchImpl, env, discordId, "exchange", false);
    return linkResult(502, { ok: false, reason: "save", message: "The link could not be saved. Try again." });
  }

  const payload = await linkPayload(fetchImpl, env, target.user_id);
  if (!payload) {
    await linkLog(fetchImpl, env, discordId, "exchange", false);
    return linkResult(502, { ok: false, reason: "upstream", message: "The account could not be read. Try again." });
  }
  await linkLog(fetchImpl, env, discordId, "exchange", true);
  if (replaced) payload.replaced = true;
  return linkResult(200, payload);
}

async function linkMe(fetchImpl, env, discordId) {
  const row = await linkFindByDiscord(fetchImpl, env, discordId);
  if (!row) {
    await linkLog(fetchImpl, env, discordId, "me", false);
    return linkResult(200, { ok: false, reason: "none" });
  }
  const payload = await linkPayload(fetchImpl, env, row.user_id);
  if (!payload) {
    await linkLog(fetchImpl, env, discordId, "me", false);
    return linkResult(502, { ok: false, reason: "upstream", message: "The account could not be read. Try again." });
  }
  await linkLog(fetchImpl, env, discordId, "me", true);
  return linkResult(200, payload);
}

async function linkUnlink(fetchImpl, env, discordId) {
  const row = await linkFindByDiscord(fetchImpl, env, discordId);
  if (row) await linkDelete(fetchImpl, env, `id=eq.${encodeURIComponent(row.id)}`);
  await linkLog(fetchImpl, env, discordId, "unlink", Boolean(row));
  return linkResult(200, { ok: true });
}

async function linkSame(a, b) {
  if (!a || !b) return false;
  const [left, right] = await Promise.all([
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(a)),
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(b)),
  ]);
  const x = new Uint8Array(left);
  const y = new Uint8Array(right);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

async function handleBotLink(request, deps = {}) {
  const env = deps.env;
  const fetchImpl = deps.fetch || fetch;
  const secret = linkEnv(env, "UPL_BOT_KEY");
  if (!secret) {
    return linkJson({ ok: false, reason: "not_configured", message: "Discord linking is not set up on the server yet." }, 503);
  }
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  if (request.method !== "POST") return linkJson({ ok: false, reason: "method", message: "Use POST." }, 405);
  const supplied = request.headers.get("x-upl-bot-key") || "";
  if (!(await linkSame(supplied, secret))) {
    return linkJson({ ok: false, reason: "key", message: "The bot key is not right." }, 403);
  }
  if (!linkEnv(env, "SUPABASE_URL") || !linkEnv(env, "SUPABASE_SERVICE_ROLE_KEY")) {
    return linkJson({ ok: false, reason: "not_configured", message: "Discord linking is not set up on the server yet." }, 503);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    return linkJson({ ok: false, reason: "body", message: "Send a JSON body." }, 400);
  }
  const action = linkClean(body.action);
  if (!["exchange", "me", "unlink"].includes(action)) {
    return linkJson({ ok: false, reason: "action", message: "That action is not known." }, 400);
  }
  const discordId = linkDiscordId(body.discordId);
  if (!discordId) {
    return linkJson({ ok: false, reason: "discord", message: "Send a Discord id." }, 400);
  }

  const rate = await linkRate(fetchImpl, env, discordId);
  if (rate) {
    return linkJson({
      ok: false,
      reason: "rate",
      message: "Too many link calls. Wait a minute and try again.",
    }, 429);
  }

  let result;
  if (action === "exchange") result = await linkExchange(fetchImpl, env, body, discordId);
  else if (action === "me") result = await linkMe(fetchImpl, env, discordId);
  else result = await linkUnlink(fetchImpl, env, discordId);
  return linkJson(result.payload, result.status);
}

// ---- handler ----
Deno.serve((request: Request) => handleBotLink(request, { env: Deno.env, fetch }));
