// Uplift — the browser side of a temporary public page.
// Sends the generated HTML to the server and gets a real address back.
import { SHARE_ENDPOINT } from "../assets/js/config.js?v=1.41.0";

export class ShareError extends Error {}

export async function sharePage(html, { signal } = {}) {
  if (!html) throw new ShareError("There is no page to share yet.");
  let response;
  try {
    response = await fetch(SHARE_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ html }),
      signal,
      credentials: "omit",
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ShareError("The share service is not reachable.");
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok || !payload?.ok || typeof payload.url !== "string") {
    throw new ShareError(payload?.error?.message || "The share service is not available.");
  }
  return {
    url: payload.url,
    id: payload.id,
    expiresAt: payload.expiresAt || "",
    expiresInHours: Number(payload.expiresInHours) || 24,
    note: payload.note || "",
  };
}
