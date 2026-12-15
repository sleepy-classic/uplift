// Uplift — read the page's own stylesheets on the server.
//
// The result page cannot fetch a stylesheet from another domain, so the audit
// function does it: up to five same-origin <link rel="stylesheet"> files, each
// capped at 200 KB, with a total cap of 500 KB. Cross-origin files (a CDN, a
// font host) are never fetched. Anything skipped is named, with the reason.

export const MAX_SHEETS = 5;
export const MAX_SHEET_BYTES = 200 * 1024;
export const MAX_CSS_TOTAL_BYTES = 500 * 1024;
export const CSS_TIMEOUT_MS = 4_000;

const UA = "UpliftBot/1.1 (+https://uplift.site; one page, one audit)";

/** Every stylesheet address in the page's own HTML, in document order. */
export function findStylesheets(html, baseUrl) {
  const out = [];
  const linkPattern = /<link\b[^>]*>/gi;
  for (const tag of String(html || "").match(linkPattern) || []) {
    const rel = /rel\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] || "";
    if (!/\bstylesheet\b/i.test(rel)) continue;
    const href = /href\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (!href) continue;
    let abs;
    try {
      abs = new URL(href, baseUrl);
    } catch {
      continue;
    }
    if (abs.protocol !== "http:" && abs.protocol !== "https:") continue;
    out.push(abs.toString());
  }
  return [...new Set(out)];
}

async function readCapped(response, cap) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.length;
    if (total > cap) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder("utf-8").decode(bytes);
}

/**
 * Fetch the page's same-origin stylesheets.
 * @returns {Promise<{sheets: {url: string, bytes: number, text: string}[], skipped: {url: string, reason: string}[], totalBytes: number}>}
 */
export async function fetchStylesheets(html, baseUrl, signal, fetchImpl = fetch) {
  const origin = new URL(baseUrl).origin;
  const sheets = [];
  const skipped = [];
  let total = 0;
  let fetched = 0;

  for (const href of findStylesheets(html, baseUrl)) {
    const address = new URL(href);
    if (address.origin !== origin) {
      skipped.push({ url: href, reason: "cross-origin" });
      continue;
    }
    if (fetched >= MAX_SHEETS) {
      skipped.push({ url: href, reason: "over-count" });
      continue;
    }
    fetched += 1;
    try {
      const response = await fetchImpl(href, {
        signal,
        redirect: "follow",
        headers: { "user-agent": UA, accept: "text/css,*/*;q=0.1" },
      });
      if (!response.ok) {
        skipped.push({ url: href, reason: "failed" });
        continue;
      }
      const landed = response.url || href;
      if (new URL(landed).origin !== origin) {
        skipped.push({ url: href, reason: "cross-origin" });
        continue;
      }
      const type = (response.headers.get("content-type") || "").toLowerCase();
      if (type && !type.includes("text/css")) {
        skipped.push({ url: href, reason: "not-css" });
        continue;
      }
      const declared = Number(response.headers.get("content-length") || 0);
      if (declared > MAX_SHEET_BYTES) {
        skipped.push({ url: href, reason: "too-large" });
        continue;
      }
      const text = await readCapped(response, MAX_SHEET_BYTES);
      if (text === null) {
        skipped.push({ url: href, reason: "too-large" });
        continue;
      }
      const bytes = new TextEncoder().encode(text).length;
      if (total + bytes > MAX_CSS_TOTAL_BYTES) {
        skipped.push({ url: href, reason: "over-total" });
        continue;
      }
      total += bytes;
      sheets.push({ url: href, bytes, text });
    } catch {
      skipped.push({ url: href, reason: "failed" });
    }
  }

  return { sheets, skipped, totalBytes: total };
}
