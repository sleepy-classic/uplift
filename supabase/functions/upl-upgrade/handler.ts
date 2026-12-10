// Uplift — upl-upgrade handler. This part is appended to the shared rules by
// scripts/bundle-functions.mjs. Do not import the shared files here.
//
// Input:  { "url": "your-shop.de" } or { "url": "...", "html": "<html>..." }
// Output: one self-contained page, the changes, and the real scores.
//
// Two builders, one function:
//   - a language model when GEMINI_API_KEY or OPENAI_API_KEY is in the secrets,
//     used only here on the server, with a 20 second limit and a fallback,
//   - the deterministic rule builder otherwise (and after any model failure).
// The model only writes the copy. The HTML, CSS and every audit fix come from
// shared/upgrade.js, so a model answer can never break the page.

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 24;
const MODEL_TIMEOUT_MS = 20_000;
const VERSION = "1.5.0";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
  "access-control-max-age": "86400",
};

type Cached = { expires: number; body: string };
type ModelPlan = {
  h1: string;
  intro: string;
  sections: { heading: string; paragraphs: string[] }[];
  cta?: string;
};

const cache = new Map<string, Cached>();

function json(payload: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS,
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extra,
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

function secret(name: string) {
  try {
    return (globalThis as unknown as { Deno?: { env: { get: (key: string) => string | undefined } } }).Deno?.env?.get(name) || "";
  } catch {
    return "";
  }
}

function modelKeyTag() {
  if (secret("GEMINI_API_KEY")) return "gemini";
  if (secret("OPENAI_API_KEY")) return "openai";
  return "rules";
}

/** The copy brief. Plain JSON in, plain JSON out, no HTML and no markdown. */
function modelPrompt(page: ReturnType<typeof extractPage>) {
  const source = {
    language: page.lang,
    title: page.title,
    headline: page.h1,
    intro: page.paragraphs[0] || page.description,
    paragraphs: page.paragraphs.slice(0, 10),
    sections: page.sections.slice(0, 5),
    links: page.links.map((link) => link.text).slice(0, 8),
    formLabels: page.fields.map((field) => field.label).slice(0, 6),
  };
  return [
    "You rewrite the copy of one small web page so it is clearer and easier to read.",
    `Write in the page's own language (ISO code: ${page.lang}). Keep the same meaning and the same facts.`,
    "Never invent offers, prices, opening hours, names, addresses or claims that are not in the source.",
    "Do not add calls to action that promise things the page does not offer.",
    "Use short sentences. Keep it warm and plain. No marketing hype.",
    "Return JSON only, with this shape:",
    '{"h1":string,"intro":string,"sections":[{"heading":string,"paragraphs":[string]}],"cta":string}',
    "Limits: h1 at most 90 characters and must not be empty; intro at most 240 characters;",
    "2 to 5 sections; 1 to 3 paragraphs per section; each paragraph at most 400 characters.",
    "No HTML tags, no markdown, no links, no emoji.",
    "",
    "Source page, as JSON:",
    JSON.stringify(source),
  ].join("\n");
}

function extractJson(text: string) {
  const body = String(text || "").replace(/```(?:json)?/gi, "").trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function callGemini(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const model = secret("GEMINI_MODEL") || "gemini-2.0-flash";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      signal,
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      }),
    },
  );
  if (!response.ok) throw new Error(`gemini ${response.status}`);
  const data = await response.json();
  const parts = data?.candidates?.[0]?.content?.parts;
  return Array.isArray(parts) ? parts.map((part: { text?: string }) => part.text || "").join("") : "";
}

async function callOpenAi(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const model = secret("OPENAI_MODEL") || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: 2048,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You rewrite page copy and answer with JSON only." },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!response.ok) throw new Error(`openai ${response.status}`);
  const data = await response.json();
  return data?.choices?.[0]?.message?.content || "";
}

/** Ask the model for copy. Any failure returns null, and the rules run. */
async function modelPlan(page: ReturnType<typeof extractPage>): Promise<{ plan: ModelPlan; engine: string } | null> {
  const gemini = secret("GEMINI_API_KEY");
  const openai = secret("OPENAI_API_KEY");
  if (!gemini && !openai) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);
  const started = Date.now();
  try {
    const prompt = modelPrompt(page);
    const text = gemini ? await callGemini(gemini, prompt, controller.signal) : await callOpenAi(openai, prompt, controller.signal);
    const parsed = extractJson(text);
    if (!parsed || !isValidPlan(parsed)) {
      console.warn("upl-upgrade model answer was not a valid plan");
      return null;
    }
    const plan = parsed as ModelPlan;
    console.log(`upl-upgrade model ok in ${Date.now() - started} ms`);
    return { plan, engine: gemini ? "gemini" : "openai" };
  } catch (error) {
    console.warn("upl-upgrade model failed, using rules", (error as Error)?.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** A model plan must still produce a page that passes our own rules. */
function isGoodPage(html: string, scoreBefore: number, scoreAfter: number) {
  if (!html.includes("<h1") || !html.includes('name="viewport"') || !html.includes('name="description"')) return false;
  return scoreAfter >= Math.min(scoreBefore, 60);
}

async function handle(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (request.method !== "POST") {
    return failure(405, "METHOD", "Use POST with { \"url\": \"your-shop.de\" }.");
  }

  let body: { url?: unknown; html?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return failure(400, "BAD_BODY", "Send a JSON body like { \"url\": \"your-shop.de\" }.");
  }

  const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
  const givenHtml = typeof body?.html === "string" ? body.html : "";

  let target = "";
  if (rawUrl) {
    const checked = validateTargetUrl(rawUrl);
    if (!checked.ok) return failure(400, checked.code, checked.message);
    target = checked.url;
  } else if (!givenHtml || givenHtml.length < 200) {
    return failure(400, "NO_INPUT", "Send the address of a page, or the HTML of the page you just checked.");
  }
  if (givenHtml.length > MAX_HTML_BYTES) {
    return failure(413, "TOO_LARGE", "That page is larger than 2 MB of HTML, so Uplift stops before it gets slow.");
  }

  const cacheKey = target ? `${target}|${modelKeyTag()}` : "";
  const now = Date.now();
  if (cacheKey) {
    const cached = cache.get(cacheKey);
    if (cached && cached.expires > now) {
      return json(JSON.parse(cached.body), 200, { "x-uplift-cache": "hit" });
    }
  }

  let html = givenHtml;
  let finalUrl = target;
  let bytes = givenHtml.length;
  if (!html) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const page = await fetchPage(target, controller.signal);
      html = page.html;
      finalUrl = page.finalUrl;
      bytes = page.bytes;
    } finally {
      clearTimeout(timer);
    }
  }

  const base = finalUrl || target;
  const extracted = extractPage(html, target || base, base);
  const before = analyzeHtml(html, { url: target || base, finalUrl: base, bytes });

  let plan: ModelPlan | null = null;
  let engine = "rules";
  let engineDetail = "rules";
  const modelled = await modelPlan(extracted);
  if (modelled) {
    plan = modelled.plan;
    engine = "model";
    engineDetail = modelled.engine;
  }

  let report = buildUpgradeReport({
    html,
    url: target || base,
    finalUrl: base,
    plan,
    engine,
    version: VERSION,
  });

  // A model answer that slips past the plan checks still has to pass the rules.
  if (engine === "model" && !isGoodPage(report.html, report.scoreBefore, report.scoreAfter)) {
    console.warn("upl-upgrade model page failed the final check, using rules");
    engine = "rules";
    engineDetail = "rules";
    report = buildUpgradeReport({ html, url: target || base, finalUrl: base, engine, version: VERSION });
  }

  const payload = {
    ok: true,
    url: target || base,
    finalUrl: base,
    host: displayHost(base) || extracted.host,
    engine,
    engineDetail,
    version: VERSION,
    checkedAt: new Date().toISOString(),
    cached: false,
    html: report.html,
    brand: report.brand,
    beforeHtml: buildBeforePreview(html, base),
    changes: report.changes,
    scoreBefore: report.scoreBefore,
    scoreAfter: report.scoreAfter,
    before: { score: before.score, findings: before.findings.length, metrics: before.metrics },
    after: { score: report.after.score, findings: report.after.findings.length, metrics: report.after.metrics },
    bytes: { before: bytes, after: new TextEncoder().encode(report.html).length },
  };

  if (cacheKey) {
    pruneCache(now);
    cache.set(cacheKey, { expires: now + CACHE_TTL_MS, body: JSON.stringify(payload) });
  }

  return json(payload, 200, { "x-uplift-cache": "miss" });
}

Deno.serve(async (request: Request) => {
  try {
    return await handle(request);
  } catch (error) {
    if (error instanceof HttpError) return failure(error.status, error.code, error.message);
    console.error("upl-upgrade failed", error);
    return failure(500, "INTERNAL", "Something broke on our side. Try again in a minute.");
  }
});
