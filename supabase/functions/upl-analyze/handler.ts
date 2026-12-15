// Uplift — upl-analyze handler. This part is appended to the shared rules by
// scripts/bundle-functions.mjs. Do not import the shared files here: the edge
// deploy ships one file.

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 120;
// The result page reads the page's own HTML for the checks. A huge page must
// not make the answer unusable, so the answer keeps the first 400,000 chars.
const MAX_HTML_CHARS = 400_000;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
  "access-control-max-age": "86400",
};

type Cached = { expires: number; body: string };

const cache = new Map<string, Cached>();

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
      status: 200,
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

  // Read the page's own stylesheets on the server: the browser cannot open a
  // stylesheet on another domain, and most pages keep their CSS in a file.
  const cssController = new AbortController();
  const cssTimer = setTimeout(() => cssController.abort(), CSS_TIMEOUT_MS);
  let styles: { sheets: { url: string; bytes: number; text: string }[]; skipped: { url: string; reason: string }[]; totalBytes: number };
  try {
    styles = await fetchStylesheets(page.html, page.finalUrl, cssController.signal);
  } catch {
    styles = { sheets: [], skipped: [], totalBytes: 0 };
  } finally {
    clearTimeout(cssTimer);
  }

  const report = analyzeHtml(page.html, { url: checked.url, finalUrl: page.finalUrl, bytes: page.bytes });
  // The same string the audit used, never fetched again. Cut at the cap.
  const htmlTruncated = page.html.length > MAX_HTML_CHARS;
  const html = htmlTruncated ? page.html.slice(0, MAX_HTML_CHARS) : page.html;
  const payload = {
    ok: true,
    url: checked.url,
    finalUrl: page.finalUrl,
    host: displayHost(page.finalUrl),
    checkedAt: new Date().toISOString(),
    cached: false,
    features: detectFeatures(page.html, page.finalUrl),
    styles,
    html,
    htmlTruncated,
    ...report,
  };

  pruneCache(now);
  cache.set(checked.url, { expires: now + CACHE_TTL_MS, body: JSON.stringify(payload) });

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
