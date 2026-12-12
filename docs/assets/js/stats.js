// Uplift — the public counter. One page view per browser session, one event
// per real action. It never sends an email and never stores an IP.
import { STATS_ENDPOINT, VERSION } from "./config.js?v=1.41.8";

const VISIT_KEY = "uplift:visit:1.11";

function isLocal() {
  return (
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1" ||
    location.hostname === "0.0.0.0" ||
    location.hostname.endsWith(".local")
  );
}

export function recordEvent(kind, data = {}, options = {}) {
  if (isLocal()) return Promise.resolve(false);
  try {
    return fetch(STATS_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", "x-uplift-version": VERSION },
      body: JSON.stringify({ kind, host: location.hostname, ...data }),
      credentials: "omit",
      keepalive: Boolean(options.keepalive),
    })
      .then((response) => response.ok)
      .catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}

/** Count one visit for this browser session, not one for every page. */
export function initPageView() {
  if (isLocal()) return;
  try {
    if (sessionStorage.getItem(VISIT_KEY)) return;
    sessionStorage.setItem(VISIT_KEY, "1");
  } catch {
    // Private mode without storage: count this page once.
  }
  void recordEvent("page_view", { host: location.hostname }, { keepalive: true });
}
