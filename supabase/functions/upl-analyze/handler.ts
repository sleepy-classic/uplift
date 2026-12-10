// Uplift — upl-analyze handler. This part is appended to the shared rules by
// scripts/bundle-functions.mjs. Do not import the shared files here: the edge
// deploy ships one file.

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 120;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 4;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
  "access-control-max-age": "86400",
};

type Cached = { expires: number; status: number; body: string };

const cache = new Map<string, Cached>();

class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS,
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function failure(status: number, code: string, message: string) {
  return json({ ok: false, error: { code, message } }, status);
}

function pruneCache(now: number) {
  for (const [key, entry] of cache) {
    if (entry.expires <= now) cache.delete(key);
  }
  while (cache.size > CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

/** Resolve the host and refuse any address inside a private network. */
async function assertPublicHost(hostname: string) {
  if (isBlockedHost(hostname)) {
    throw new HttpError(
      403,
      "PRIVATE_ADDRESS",
      "That address points inside a private network. Uplift can only open public websites.",
    );
  }
  // Deno's DNS resolver is not available in every runtime; the literal guard above
  // still runs, and a resolved private answer is refused when the lookup works.
  const dns = (globalThis as unknown as { Deno?: { resolveDns?: (h: string, t: string) => Promise<string[]> } }).Deno;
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
      // No record of this type, or DNS is unavailable: let fetch report the failure.
    }
  }
}

async function fetchPage(startUrl: string, signal: AbortSignal) {
  let current = new URL(startUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertPublicHost(current.hostname);

    let response: Response;
    try {
      response = await fetch(current.toString(), {
        redirect: "manual",
        signal,
        headers: {
          "user-agent": "UpliftBot/1.0 (+https://uplift.site; one page, one audit)",
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-language": "de-DE,de;q=0.9,en;q=0.7",
        },
      });
    } catch (error) {
      if (signal.aborted) {
        throw new HttpError(504, "TIMEOUT", "That site did not answer in 10 seconds. Try again, or try the home page.");
      }
      throw new HttpError(
        502,
        "SITE_UNREACHABLE",
        "We could not open that site. Check the address, or try again in a minute.",
      );
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        throw new HttpError(502, "BROKEN_REDIRECT", "That site sent a redirect without a destination.");
      }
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
      throw new HttpError(
        502,
        "SITE_BLOCKED",
        "That site refuses visitors it does not know. Try another page.",
      );
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new HttpError(
        502,
        "SITE_ERROR",
        `That site answered with an error (${response.status}). Try again in a minute.`,
      );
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
    const chunks: Uint8Array[] = [];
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
    let html: string;
    try {
      html = new TextDecoder(charset).decode(bytes);
    } catch {
      html = new TextDecoder("utf-8").decode(bytes);
    }

    return { html, bytes: total, finalUrl: current.toString(), status: response.status };
  }

  throw new HttpError(502, "TOO_MANY_REDIRECTS", "That site redirects too often. Try the final address.");
}

async function handle(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (request.method !== "GET" && request.method !== "POST") {
    return failure(405, "METHOD", "Use GET or POST.");
  }

  let input = "";
  if (request.method === "GET") {
    input = new URL(request.url).searchParams.get("url") || "";
  } else {
    const contentType = request.headers.get("content-type") || "";
    try {
      if (contentType.includes("application/json")) {
        const body = await request.json();
        input = typeof body === "string" ? body : body?.url ?? "";
      } else {
        const body = await request.text();
        input = body.trim().startsWith("{") ? JSON.parse(body)?.url ?? "" : body;
      }
    } catch {
      return failure(400, "BAD_BODY", "Send a JSON body like { \"url\": \"your-shop.de\" }.");
    }
  }

  const checked = validateTargetUrl(input);
  if (!checked.ok) {
    return failure(400, checked.code, checked.message);
  }

  const now = Date.now();
  const cached = cache.get(checked.url);
  if (cached && cached.expires > now) {
    return new Response(cached.body, {
      status: cached.status,
      headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-uplift-cache": "hit" },
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  let page: { html: string; bytes: number; finalUrl: string; status: number };
  try {
    page = await fetchPage(checked.url, controller.signal);
  } finally {
    clearTimeout(timer);
  }

  const report = analyzeHtml(page.html, { url: checked.url, finalUrl: page.finalUrl, bytes: page.bytes });
  const payload = {
    ok: true,
    url: checked.url,
    finalUrl: page.finalUrl,
    host: displayHost(page.finalUrl),
    checkedAt: new Date().toISOString(),
    cached: false,
    ...report,
  };

  pruneCache(now);
  cache.set(checked.url, { expires: now + CACHE_TTL_MS, status: 200, body: JSON.stringify(payload) });

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-uplift-cache": "miss" },
  });
}

Deno.serve(async (request: Request) => {
  try {
    return await handle(request);
  } catch (error) {
    if (error instanceof HttpError) return failure(error.status, error.code, error.message);
    console.error("upl-analyze failed", error);
    return failure(500, "INTERNAL", "Something broke on our side. Try again in a minute.");
  }
});
