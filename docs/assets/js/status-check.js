// Uplift — the six cheap checks behind /status. Pure functions: no DOM, no
// secrets, and no AI call. A check that cannot answer returns "unknown".

export const STATUS_WORDS = ["working", "slow", "down", "unknown"];
export const SLOW_MS = 3000;
export const CHECK_TIMEOUT_MS = 8000;
export const TEST_PAGE = "https://example.com/";

/** The one rule for every row: over three seconds is slow, not down. */
export function statusFor(ok, ms, unknown = false) {
  if (unknown) return "unknown";
  if (!ok) return "down";
  return Number(ms) > SLOW_MS ? "slow" : "working";
}

/** A bot write time from the numbers payload, or an empty string. */
export function botWriteTime(payload) {
  const raw = payload?.botLastWrite
    ?? payload?.bot?.lastWrite
    ?? payload?.bot?.last_write
    ?? payload?.bot?.updatedAt
    ?? "";
  const time = Date.parse(raw);
  return Number.isFinite(time) ? new Date(time).toISOString() : "";
}

/** Fetch with a hard stop. A timeout is a failed try, not a slow answer. */
export async function timedFetch(fetchImpl, url, init = {}, timeoutMs = CHECK_TIMEOUT_MS) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { ...init, signal: controller.signal, cache: "no-store" });
    return { response, ms: Date.now() - started, timedOut: false };
  } catch (error) {
    return { response: null, ms: Date.now() - started, timedOut: error?.name === "AbortError", error };
  } finally {
    clearTimeout(timer);
  }
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function result(state, ms, extra = {}) {
  return { state, ms, at: new Date().toISOString(), ...extra };
}

/** A public page fetch for the site itself. */
export async function checkSite(fetchImpl, origin) {
  const url = new URL("/?status=1", origin).toString();
  const tried = await timedFetch(fetchImpl, url, { headers: { accept: "text/html" } });
  if (!tried.response) return result("down", tried.ms);
  const type = tried.response.headers.get("content-type") || "";
  const ok = tried.response.ok && type.includes("text/html");
  return result(statusFor(ok, tried.ms), tried.ms);
}

/** A real check with a harmless public page. It uses rules, not a model. */
export async function checkAnalyze(fetchImpl, endpoint) {
  const tried = await timedFetch(fetchImpl, endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: TEST_PAGE }),
  });
  if (!tried.response) return result("down", tried.ms);
  const payload = await readJson(tried.response);
  const ok = tried.response.ok && payload?.ok === true;
  return result(statusFor(ok, tried.ms), tried.ms);
}

/** The upgrade health action answers without building a page or calling AI. */
export async function checkUpgrade(fetchImpl, endpoint) {
  const tried = await timedFetch(fetchImpl, `${endpoint}?action=health`, {
    headers: { accept: "application/json" },
  });
  if (!tried.response) return result("down", tried.ms);
  if (tried.response.status === 404 || tried.response.status === 405) {
    return result("unknown", tried.ms);
  }
  const payload = await readJson(tried.response);
  if (!tried.response.ok) return result("down", tried.ms);
  if (payload?.ok !== true) return result("unknown", tried.ms);
  return result(statusFor(true, tried.ms), tried.ms);
}

/** The publish health action answers without publishing anything. */
export async function checkPublish(fetchImpl, endpoint) {
  const tried = await timedFetch(fetchImpl, `${endpoint}?action=health`, {
    headers: { accept: "application/json" },
  });
  if (!tried.response) return result("down", tried.ms);
  if (tried.response.status === 404 || tried.response.status === 405) {
    return result("unknown", tried.ms);
  }
  const payload = await readJson(tried.response);
  if (!tried.response.ok) return result("down", tried.ms);
  if (payload?.ok !== true) return result("unknown", tried.ms);
  return result(statusFor(true, tried.ms), tried.ms);
}

/** The public numbers answer. It is cached and cheap. */
export async function checkNumbers(fetchImpl, endpoint) {
  const tried = await timedFetch(fetchImpl, endpoint, {
    headers: { accept: "application/json" },
  });
  if (!tried.response) return result("down", tried.ms);
  const payload = await readJson(tried.response);
  if (!tried.response.ok) return result("down", tried.ms);
  const ok = Boolean(payload && typeof payload === "object" && payload.visitors && payload.checks);
  return result(ok ? statusFor(true, tried.ms) : "unknown", tried.ms, { payload });
}

/** The bot row reads the last write time from the numbers answer. */
export function checkBot(numbers) {
  const at = numbers?.at || new Date().toISOString();
  const ms = Number(numbers?.ms) || 0;
  if (numbers?.state === "down") return { state: "unknown", ms, at, botAt: "" };
  const botAt = botWriteTime(numbers?.payload);
  if (!botAt) return { state: "unknown", ms, at, botAt: "" };
  const age = Date.now() - Date.parse(botAt);
  return {
    state: age <= 24 * 60 * 60 * 1000 ? "working" : "unknown",
    ms,
    at,
    botAt,
  };
}

/** Run every row at once. One failed row never stops the others. */
export async function runChecks(fetchImpl, endpoints) {
  const [site, check, upgrade, publish, numbers] = await Promise.all([
    checkSite(fetchImpl, endpoints.origin),
    checkAnalyze(fetchImpl, endpoints.analyze),
    checkUpgrade(fetchImpl, endpoints.upgrade),
    checkPublish(fetchImpl, endpoints.publish),
    checkNumbers(fetchImpl, endpoints.stats),
  ]);
  return { site, check, upgrade, publish, numbers, bot: checkBot(numbers) };
}
