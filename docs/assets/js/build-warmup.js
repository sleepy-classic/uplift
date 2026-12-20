// Uplift — warm the build function after the build page is usable.
// One tiny health GET can boot a cold edge isolate before the visitor presses
// Build. It sends no user data, fails silently and runs at most once a page.
import { BUILD_HEALTH_ENDPOINT } from "./config.js?v=1.50.0";
import { afterFirstPaint } from "./paint.js?v=1.50.0";

export const WARM_TIMEOUT_MS = 2000;
export const WARM_INTERVAL_MS = 10 * 60 * 1000;
export const WARM_SESSION_KEY = "uplift:build-warm";
export const WARM_LAST_KEY = "uplift:build-warm:last";

let started = false;
let done = false;

function storage(kind) {
  try {
    return globalThis[kind] || null;
  } catch {
    return null;
  }
}

function read(store, key) {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(store, key, value) {
  try {
    store?.setItem(key, String(value));
  } catch {
    /* private mode or a full store: the page still works */
  }
}

function recentlyWarmed(last, now) {
  const time = Number(last);
  return Number.isFinite(time) && time > 0 && now >= time && now - time < WARM_INTERVAL_MS;
}

/** True when this visitor has not warmed the function in this session or 10 min. */
export function shouldWarmBuild({ now = Date.now(), session = storage("sessionStorage"), local = storage("localStorage") } = {}) {
  if (read(session, WARM_SESSION_KEY) === "1") return false;
  return !recentlyWarmed(read(local, WARM_LAST_KEY), now);
}

/** Test hook: forget the one-per-page guard. */
export function resetWarmupForTests() {
  started = false;
  done = false;
}

/**
 * Start one small health GET. Never throws and never shows an error.
 * The request uses no cookies, no referrer, no headers and no body.
 */
export function warmBuild({
  fetchImpl = globalThis.fetch,
  session = storage("sessionStorage"),
  local = storage("localStorage"),
  now = Date.now,
  url = BUILD_HEALTH_ENDPOINT,
  timeoutMs = WARM_TIMEOUT_MS,
} = {}) {
  if (done) return Promise.resolve({ fired: false, reason: "page" });
  done = true;
  const at = Number(now());
  if (!shouldWarmBuild({ now: at, session, local })) return Promise.resolve({ fired: false, reason: "skip" });
  // Record the attempt first so two tabs cannot both ping inside the cap.
  write(session, WARM_SESSION_KEY, "1");
  write(local, WARM_LAST_KEY, at);
  if (typeof fetchImpl !== "function") return Promise.resolve({ fired: false, reason: "no-fetch" });
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : 0;
  return Promise.resolve()
    .then(() => fetchImpl(url, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: controller?.signal,
    }))
    .then(async (response) => {
      try {
        await response?.body?.cancel?.();
      } catch {
        /* the body is not needed */
      }
      return { fired: true, ok: Boolean(response?.ok), status: response?.status ?? 0 };
    })
    .catch(() => ({ fired: true, ok: false, status: 0 }))
    .finally(() => clearTimeout(timer));
}

/** Wait for the first paint, then warm once per page load. */
export function startBuildWarmup(options = {}) {
  if (started) return;
  started = true;
  afterFirstPaint(() => {
    void warmBuild(options);
  });
}
