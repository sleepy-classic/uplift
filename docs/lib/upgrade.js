// Uplift — the one seam for the next piece.
//
// TODAY: returns the demo page that ships with the site, so the whole result
// flow can be built, tested and shown before the model exists.
//
// NEXT VERSION: this is the only function to change. Call the AI service with
// the audited page (the audit findings and the original HTML), ask for one new
// HTML page, and return that HTML string instead of the demo. The server will
// hold the key; the browser never sees it. Keep the return shape the same so
// the result screen keeps working.
//
// TODO(next piece): call the AI, pass { url, audit, html } and return the new
// page HTML. No model and no key are used in this version on purpose.

const DEMO_URL = new URL("../demo/sample-upgrade.html", import.meta.url);
export const UPGRADE_VERSION = "1.0.4";

/**
 * Build a better version of a page.
 * @param {{url?: string, audit?: object|null, html?: string|null}} input
 * @returns {Promise<{html: string, mode: "demo", sourceUrl: string, auditScore: number|null, note: string}>}
 */
export async function generateUpgrade(input = {}) {
  const { url = "", audit = null } = input;

  // TODO(next piece): replace this fetch with the AI call and its response HTML.
  const response = await fetch(`${DEMO_URL.href}?v=${UPGRADE_VERSION}`, {
    headers: { accept: "text/html" },
    credentials: "omit",
  });
  if (!response.ok) {
    throw new Error("The demo upgrade could not load. Check the connection and try again.");
  }
  const html = await response.text();

  return {
    html,
    mode: "demo",
    sourceUrl: url,
    auditScore: typeof audit?.score === "number" ? audit.score : null,
    note: "This is the demo upgrade. The live upgrade for your site comes next.",
  };
}
