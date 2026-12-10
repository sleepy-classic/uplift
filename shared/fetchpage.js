// Uplift — one guarded page fetch, shared by the audit and the upgrade.
// 10 second limit, 2 MB cap, at most 4 redirects, no private addresses.

export const FETCH_TIMEOUT_MS = 10_000;
export const MAX_HTML_BYTES = 2 * 1024 * 1024;
export const MAX_REDIRECTS = 4;

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Resolve the host and refuse any address inside a private network. */
export async function assertPublicHost(hostname) {
  if (isBlockedHost(hostname)) {
    throw new HttpError(
      403,
      "PRIVATE_ADDRESS",
      "That address points inside a private network. Uplift can only open public websites.",
    );
  }
  const dns = globalThis.Deno;
  if (!dns?.resolveDns) return;
  for (const type of ["A", "AAAA"]) {
    try {
      const records = await dns.resolveDns(hostname, type);
      for (const record of records) {
        if (isBlockedHost(record) || isBlockedIpv4(record)) {
          throw new HttpError(
            403,
            "PRIVATE_ADDRESS",
            "That address points inside a private network. Uplift can only open public websites.",
          );
        }
      }
    } catch (error) {
      if (error instanceof HttpError) throw error;
      // No record of this type, or DNS is unavailable: fetch reports the failure.
    }
  }
}

/**
 * Fetch one public HTML page.
 * @returns {Promise<{html: string, bytes: number, finalUrl: string, status: number}>}
 */
export async function fetchPage(startUrl, signal) {
  let current = new URL(startUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertPublicHost(current.hostname);

    let response;
    try {
      response = await fetch(current.toString(), {
        redirect: "manual",
        signal,
        headers: {
          "user-agent": "UpliftBot/1.1 (+https://uplift.site; one page, one audit)",
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-language": "de-DE,de;q=0.9,en;q=0.7",
        },
      });
    } catch {
      if (signal.aborted) {
        throw new HttpError(504, "TIMEOUT", "That site did not answer in 10 seconds. Try again, or try the home page.");
      }
      throw new HttpError(502, "SITE_UNREACHABLE", "We could not open that site. Check the address, or try again in a minute.");
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new HttpError(502, "BROKEN_REDIRECT", "That site sent a redirect without a destination.");
      await response.body?.cancel();
      current = new URL(location, current);
      if (current.protocol !== "http:" && current.protocol !== "https:") {
        throw new HttpError(400, "BAD_REDIRECT", "That site redirected to an address Uplift cannot open.");
      }
      continue;
    }

    if (response.status === 404 || response.status === 410) {
      await response.body?.cancel();
      throw new HttpError(404, "NOT_FOUND", "That page does not exist (404). Try the home page of the site.");
    }
    if (response.status === 401 || response.status === 403) {
      await response.body?.cancel();
      throw new HttpError(502, "SITE_BLOCKED", "That site refuses visitors it does not know. Try another page.");
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new HttpError(502, "SITE_ERROR", `That site answered with an error (${response.status}). Try again in a minute.`);
    }

    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    if (contentType && !contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      await response.body?.cancel();
      throw new HttpError(415, "NOT_HTML", "That address does not return a web page. Use the address of a page, not a file.");
    }

    const declared = Number(response.headers.get("content-length") || 0);
    if (declared > MAX_HTML_BYTES) {
      await response.body?.cancel();
      throw new HttpError(413, "TOO_LARGE", "That page is larger than 2 MB of HTML, so Uplift stops before it gets slow.");
    }

    const reader = response.body?.getReader();
    if (!reader) throw new HttpError(502, "EMPTY_RESPONSE", "That site sent an empty answer.");
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.length;
      if (total > MAX_HTML_BYTES) {
        await reader.cancel();
        throw new HttpError(413, "TOO_LARGE", "That page is larger than 2 MB of HTML, so Uplift stops before it gets slow.");
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const charset = /charset=([\w-]+)/i.exec(contentType)?.[1] || "utf-8";
    let html;
    try {
      html = new TextDecoder(charset).decode(bytes);
    } catch {
      html = new TextDecoder("utf-8").decode(bytes);
    }

    return { html, bytes: total, finalUrl: current.toString(), status: response.status };
  }

  throw new HttpError(502, "TOO_MANY_REDIRECTS", "That site redirects too often. Try the final address.");
}
