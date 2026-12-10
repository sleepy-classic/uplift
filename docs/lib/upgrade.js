// Uplift — the browser side of the upgrade. The model key, if there is one,
// lives only in the Supabase function. This file sends a page address and gets
// back a finished page. Nothing else.
import { UPGRADE_ENDPOINT, VERSION } from "../assets/js/config.js?v=1.5.0";

export class UpgradeError extends Error {}

/**
 * Build a better version of a page.
 * @param {{url?: string, html?: string|null, signal?: AbortSignal}} input
 * @returns {Promise<{html: string, beforeHtml: string, changes: {what: string, why: string}[],
 *   scoreBefore: number, scoreAfter: number, engine: "model"|"rules", engineDetail: string, version: string}>}
 */
export async function generateUpgrade({ url = "", html = "", signal } = {}) {
  if (!url && !html) {
    throw new UpgradeError("We need the address of a page first.");
  }

  let response;
  try {
    response = await fetch(UPGRADE_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url, html: html || undefined }),
      signal,
      credentials: "omit",
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new UpgradeError("We could not reach the upgrade service. Check your connection and try again.");
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.ok || typeof payload.html !== "string" || !payload.html) {
    throw new UpgradeError(
      payload?.error?.message || "The upgrade did not finish. Try again in a minute.",
    );
  }

  return {
    html: payload.html,
    beforeHtml: typeof payload.beforeHtml === "string" ? payload.beforeHtml : "",
    changes: Array.isArray(payload.changes) ? payload.changes : [],
    scoreBefore: Number(payload.scoreBefore) || 0,
    scoreAfter: Number(payload.scoreAfter) || 0,
    brand: payload.brand && typeof payload.brand === "object" ? payload.brand : null,
    engine: payload.engine === "model" ? "model" : "rules",
    engineDetail: payload.engineDetail || payload.engine || "rules",
    version: payload.version || VERSION,
  };
}
