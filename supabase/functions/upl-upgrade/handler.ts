// Uplift — upl-upgrade handler. This part is appended to the shared rules by
// scripts/bundle-functions.mjs. Do not import the shared files here.
//
// Input:  { "url": "your-shop.de", "style": "brand" }
//         or { "url": "...", "html": "<html>..." }
// Output: one real page written by the model, the facts it kept, the real
//         scores before and after, and a plain note when something was capped.
//
// Piece 17: the model writes the HTML and CSS. shared/ai.js reads the facts,
// proves each one is still on the page, repairs up to two missing blocks and
// falls back to the safe template page when a fact cannot be kept. The model
// never sees a key in the browser; the key lives only in this function.

import { wantsDetails, siteDetails } from "../../../shared/site-details.js";

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 24;
const TOTAL_BUDGET_MS = 140_000;
const VERSION = "1.38.0";
const STYLES = [
  "brand", "aurora", "neon", "space", "solar", "chrome", "hologram",
  "liquidaurora", "prism", "neonliquid", "obsidian", "velvet", "linen",
];

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
  "access-control-max-age": "86400",
};

type Cached = { expires: number; body: string };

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

/** Never write a key, a page body or a whole prompt to the function log. */
function redactLogText(value: unknown): string {
  let text = String((value as { message?: unknown })?.message ?? value ?? "");
  for (const name of ["NVIDIA_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) {
    const key = secret(name);
    if (key) text = text.split(key).join("[redacted]");
  }
  text = text.replace(/\b(?:sk|AIza|nvapi-)[A-Za-z0-9_-]{8,}\b/g, "[redacted]");
  if (/<html\b|<!doctype\b/i.test(text)) return "[redacted prompt]";
  return text.length > 400 ? `${text.slice(0, 400)}…` : text;
}

/** One compact line for the existing function log: analyse, write and total ms. */
function logTimingReport(timing: { analyse: number; write: number; total: number }) {
  console.log("upl-upgrade timing ms", JSON.stringify({ analyse: timing.analyse, write: timing.write, total: timing.total }));
}

function modelKeyTag() {
  if (secret("NVIDIA_API_KEY")) return "nvidia";
  if (secret("GEMINI_API_KEY")) return "gemini";
  if (secret("OPENROUTER_API_KEY")) return "openrouter";
  if (secret("OPENAI_API_KEY")) return "openai";
  return "rules";
}

function geminiModels(): string[] {
  const listed = [
    secret("GEMINI_MODEL"),
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-2.5-flash",
  ];
  return [...new Set(listed.filter(Boolean))];
}

function modelRank(name: string): number {
  const match = name.match(/(\d+(?:\.\d+)?)/);
  const version = match ? Number(match[1]) : 0;
  return version + (/lite|preview|exp/i.test(name) ? -0.1 : 0);
}

let discoveredModels: string[] = [];
let discoveryPromise: Promise<string[]> | null = null;

/** Ask Google which models this key may use, so a rename never breaks the page. */
async function discoverGeminiModels(key: string, signal: AbortSignal): Promise<string[]> {
  if (discoveredModels.length) return discoveredModels;
  if (!discoveryPromise) {
    discoveryPromise = (async () => {
      try {
        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
          headers: { "x-goog-api-key": key },
          signal,
        });
        if (!response.ok) return [];
        const data = await response.json();
        discoveredModels = (data?.models || [])
          .filter((model: { supportedGenerationMethods?: string[] }) => (model.supportedGenerationMethods || []).includes("generateContent"))
          .map((model: { name?: string }) => String(model.name || "").replace(/^models\//, ""))
          .filter((name: string) => /flash/i.test(name) && !/image|tts|audio|embedding|veo|lite/i.test(name))
          .sort((a: string, b: string) => modelRank(b) - modelRank(a));
        return discoveredModels;
      } catch {
        return [];
      } finally {
        discoveryPromise = null;
      }
    })();
  }
  return discoveryPromise;
}

async function callGeminiModel(
  key: string,
  model: string,
  prompt: string,
  signal: AbortSignal,
  errors: string[],
): Promise<string> {
  const baseConfig: Record<string, unknown> = {
    temperature: 0.55,
    maxOutputTokens: 16384,
    responseMimeType: "text/plain",
  };
  // Gemini 3 thinks before it writes. Low thinking keeps the page fast.
  const variants = /^gemini-3/.test(model) ? [{ ...baseConfig, thinkingLevel: "low" }, baseConfig] : [baseConfig];
  for (const generationConfig of variants) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        signal,
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig,
        }),
      },
    );
    if (response.ok) {
      const data = await response.json();
      const parts = data?.candidates?.[0]?.content?.parts;
      const text = Array.isArray(parts) ? parts.map((part: { text?: string }) => part.text || "").join("") : "";
      if (text.trim()) return text;
      errors.push(`${model} empty (${data?.candidates?.[0]?.finishReason || "no reason"})`);
      return "";
    }
    const detail = (await response.text()).slice(0, 120).replace(/\s+/g, " ");
    errors.push(`${model} ${response.status} ${detail}`);
    if (response.status === 401 || response.status === 403) throw new Error(errors.join(" | "));
    if (response.status !== 400) return "";
  }
  return "";
}

async function callGemini(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const errors: string[] = [];
  const models = geminiModels();
  // Try the configured and known models first. Model discovery is only needed
  // when all of them fail, so the normal path saves one network round trip.
  for (const model of models) {
    const text = await callGeminiModel(key, model, prompt, signal, errors);
    if (text) return text;
  }
  const listed = await discoverGeminiModels(key, signal);
  for (const model of listed.filter((name) => !models.includes(name)).slice(0, 3)) {
    const text = await callGeminiModel(key, model, prompt, signal, errors);
    if (text) return text;
  }
  throw new Error(errors.slice(0, 4).join(" | ") || "gemini");
}

async function callOpenAi(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const model = secret("OPENAI_MODEL") || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify(chatBody(model, prompt)),
  });
  if (!response.ok) throw new Error(`openai ${response.status}`);
  const data = await response.json();
  return data?.choices?.[0]?.message?.content || "";
}

/** NVIDIA first: OpenAI-compatible chat completions, main model then fallback. */
async function callNvidia(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const errors: string[] = [];
  const models = [...new Set([secret("NVIDIA_MODEL") || NVIDIA_MODELS[0], NVIDIA_MODELS[1]].filter(Boolean))];
  for (const model of models) {
    const response = await fetch(`${NVIDIA_BASE}/chat/completions`, {
      method: "POST",
      signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify(chatBody(model, prompt)),
    });
    if (response.ok) {
      const data = await response.json();
      const text = data?.choices?.[0]?.message?.content || "";
      if (text.trim()) return text;
      errors.push(`${model} empty`);
      continue;
    }
    const detail = (await response.text()).slice(0, 120).replace(/\s+/g, " ");
    errors.push(`${model} ${response.status} ${detail}`);
    if (response.status === 401 || response.status === 403) throw new Error(errors.join(" | "));
  }
  throw new Error(errors.slice(0, 4).join(" | ") || "nvidia");
}

async function callOpenRouter(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const model = secret("OPENROUTER_MODEL") || "openrouter/auto";
  const response = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify(chatBody(model, prompt)),
  });
  if (!response.ok) throw new Error(`openrouter ${response.status}`);
  const data = await response.json();
  return data?.choices?.[0]?.message?.content || "";
}

/** One model call, with its own 60 s limit and the whole-function budget. */
function makeCaller(deadline: number) {
  const plan = providerPlan({
    nvidia: secret("NVIDIA_API_KEY"),
    gemini: secret("GEMINI_API_KEY"),
    openrouter: secret("OPENROUTER_API_KEY"),
    openai: secret("OPENAI_API_KEY"),
    openrouterModel: secret("OPENROUTER_MODEL"),
    openaiModel: secret("OPENAI_MODEL"),
  });
  if (!plan.length) return null;
  const caller = Object.assign(async (prompt: string): Promise<string> => {
    const errors: string[] = [];
    for (const provider of plan) {
      const left = deadline - Date.now();
      if (left < 5_000) throw new Error("budget");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(MODEL_TIMEOUT_MS, left));
      try {
        let text = "";
        if (provider.id === "nvidia") text = await callNvidia(provider.key, prompt, controller.signal);
        else if (provider.id === "gemini") text = await callGemini(provider.key, prompt, controller.signal);
        else if (provider.id === "openrouter") text = await callOpenRouter(provider.key, prompt, controller.signal);
        else text = await callOpenAi(provider.key, prompt, controller.signal);
        if (text.trim()) {
          caller.engine = provider.label;
          return text;
        }
        errors.push(`${provider.id} empty`);
      } catch (error) {
        errors.push(`${provider.id}: ${(error as Error)?.message || error}`);
        console.warn("upl-upgrade model provider failed", provider.id, redactLogText(error));
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error(errors.slice(0, 4).join(" | ") || "model");
  }, { engine: "" });
  return caller;
}

type ProgressEvent = { stage: string; status: string };
type ProgressFn = (event: ProgressEvent) => void;

async function executeUpgrade(body: { url?: unknown; html?: unknown; style?: unknown; answers?: unknown }, onProgress: ProgressFn | null = null) {
  const functionStarted = Date.now();
  const send = (stage: string, status: string) => {
    try {
      onProgress?.({ stage, status });
    } catch {
      /* progress must never stop an upgrade */
    }
  };
  const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
  const givenHtml = typeof body?.html === "string" ? body.html : "";
  const styleRaw = typeof body?.style === "string" ? body.style.trim().toLowerCase() : "brand";
  const style = STYLES.includes(styleRaw) ? styleRaw : "brand";
  const answers = body?.answers && typeof body.answers === "object" ? body.answers : null;
  const answersTag = answers ? JSON.stringify(answers).slice(0, 300) : "";

  let target = "";
  if (rawUrl) {
    const checked = validateTargetUrl(rawUrl);
    if (!checked.ok) throw new HttpError(400, checked.code, checked.message);
    target = checked.url;
  } else if (!givenHtml || givenHtml.length < 200) {
    throw new HttpError(400, "NO_INPUT", "Send the address of a page, or the HTML of the page you just checked.");
  }
  if (givenHtml.length > MAX_HTML_BYTES) {
    throw new HttpError(413, "TOO_LARGE", "That page is larger than 2 MB of HTML, so Uplift stops before it gets slow.");
  }

  const cacheKey = target ? `${target}|${style}|${VERSION}|${modelKeyTag()}|${answersTag}` : "";
  const now = Date.now();
  if (cacheKey) {
    const cached = cache.get(cacheKey);
    if (cached && cached.expires > now) {
      const cachedMs = Date.now() - functionStarted;
      logTimingReport({ analyse: cachedMs, write: 0, total: cachedMs });
      send("done", "cached");
      return { payload: JSON.parse(cached.body), cacheHit: true };
    }
  }

  let html = givenHtml;
  let finalUrl = target;
  let bytes = givenHtml.length;
  if (!html) {
    send("read", "start");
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
    send("read", "done");
  }

  const base = finalUrl || target;
  if (!givenHtml) {
    send("styles", "start");
    html = await inlinePageStyles(html, base, fetch, { cache: true });
    send("styles", "done");
  }
  send("analyze", "start");
  const before = analyzeHtml(html, { url: target || base, finalUrl: base, bytes });
  send("analyze", "done");
  const analyseMs = Date.now() - functionStarted;
  const caller = makeCaller(now + TOTAL_BUDGET_MS);
  const writeStarted = Date.now();
  const result = await upgradeWithAi({
    html,
    url: target || base,
    finalUrl: base,
    style,
    version: VERSION,
    answers,
    callModel: caller,
    beforeAnalysis: before,
    onProgress: onProgress ? (event: ProgressEvent) => send(event.stage, event.status) : null,
  });
  const writeMs = Date.now() - writeStarted;
  if (caller?.engine) result.engineDetail = caller.engine;

  const payload = attachUpgradeImageLinks({
    ok: true,
    url: target || base,
    finalUrl: base,
    host: displayHost(base) || result.facts?.host || "",
    engine: result.engine,
    engineDetail: result.engineDetail,
    mode: result.mode,
    version: VERSION,
    style,
    checkedAt: new Date().toISOString(),
    cached: false,
    html: result.html,
    brand: result.brand,
    identity: result.identity,
    answers: result.answers || answers || null,
    features: result.features || null,
    widgets: result.widgets || [],
    sections: result.sections || [],
    sectionsDropped: result.sectionsDropped || [],
    summary: result.summary || null,
    beforeHtml: buildBeforePreview(html, base),
    changes: result.changes,
    scoreBefore: result.scoreBefore,
    scoreAfter: result.scoreAfter,
    accessibility: result.accessibility || null,
    kept: result.kept,
    keptText: result.kept?.keptText || "",
    imagesKept: result.imagesKept,
    imagesTotal: result.kept?.imagesTotal ?? 0,
    note: result.note || "",
    caps: result.caps,
    quality: result.quality,
    repairs: result.repairs,
    modelCalls: result.calls,
    modelError: result.modelError || "",
    takesMs: result.ms,
    before: { score: before.score, findings: before.findings.length, metrics: before.metrics },
    after: { score: result.after?.score ?? 0, findings: result.after?.findings?.length ?? 0, metrics: result.after?.metrics ?? {} },
    bytes: { before: bytes, after: new TextEncoder().encode(result.html).length },
  }, { url: base });

  if (cacheKey) {
    pruneCache(now);
    cache.set(cacheKey, { expires: now + CACHE_TTL_MS, body: JSON.stringify(payload) });
  }
  logTimingReport({ analyse: analyseMs, write: writeMs, total: Date.now() - functionStarted });
  send("done", "done");
  return { payload, cacheHit: false };
}

function upgradeDetails(payload: Record<string, any>) {
  const html = typeof payload?.html === "string" ? payload.html : "";
  const langMatch = /<html[^>]*\blang\s*=\s*["']?([a-z]{2})/i.exec(html);
  const language = langMatch?.[1] || "en";
  const marked = /data-third-party-replaced\s*=/i.test(html);
  const thirdParty = payload?.thirdParty || (marked ? [{ action: "replaced" }] : null);
  return siteDetails({
    html,
    rhythm: payload?.rhythm || null,
    language,
    thirdParty,
    searchPack: false,
  });
}

/** Stream progress as NDJSON lines, then the final payload. */
function streamUpgrade(body: { url?: unknown; html?: unknown; style?: unknown; answers?: unknown; __details?: unknown }) {
  const withDetails = body.__details === true;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let open = true;
      const send = (event: Record<string, unknown>) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          open = false;
        }
      };
      send({ type: "progress", stage: "queued", status: "start" });
      try {
        const out = await executeUpgrade(body, (event) => send({ type: "progress", ...event }));
        const payload = withDetails ? { ...out.payload, details: upgradeDetails(out.payload) } : out.payload;
        send({ type: "done", payload });
      } catch (error) {
        if (error instanceof HttpError) {
          send({ type: "error", error: { code: error.code, message: error.message } });
        } else {
          console.error("upl-upgrade stream failed", redactLogText(error));
          send({ type: "error", error: { code: "INTERNAL", message: "Something broke on our side. Try again in a minute." } });
        }
      } finally {
        open = false;
        try {
          controller.close();
        } catch {
          /* the client may already be gone */
        }
      }
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      ...CORS,
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-accel-buffering": "no",
    },
  });
}

async function handle(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  const url = new URL(request.url);
  const detailsWanted = wantsDetails(url);
  if (request.method === "GET" && url.searchParams.get("action") === "health") {
    return json({ ok: true, version: VERSION });
  }
  if (request.method !== "POST") {
    return failure(405, "METHOD", "Use POST with { \"url\": \"your-shop.de\" }.");
  }

  let body: { url?: unknown; html?: unknown; style?: unknown; answers?: unknown; stream?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return failure(400, "BAD_BODY", "Send a JSON body like { \"url\": \"your-shop.de\" }.");
  }
  const wantsStream = body?.stream === true || (request.headers.get("accept") || "").includes("application/x-ndjson");
  if (wantsStream) {
    if (detailsWanted) body.__details = true;
    return streamUpgrade(body);
  }

  const out = await executeUpgrade(body, null);
  const payload = detailsWanted ? { ...out.payload, details: upgradeDetails(out.payload) } : out.payload;
  return json(payload, 200, { "x-uplift-cache": out.cacheHit ? "hit" : "miss" });
}

Deno.serve(async (request: Request) => {
  try {
    return await handle(request);
  } catch (error) {
    if (error instanceof HttpError) return failure(error.status, error.code, error.message);
    console.error("upl-upgrade failed", redactLogText(error));
    return failure(500, "INTERNAL", "Something broke on our side. Try again in a minute.");
  }
});
