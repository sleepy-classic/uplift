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

/** Ask Google which models this key may use, so a rename never breaks the page. */
async function discoverGeminiModels(key: string, signal: AbortSignal): Promise<string[]> {
  if (discoveredModels.length) return discoveredModels;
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
  }
}

async function callGemini(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const errors: string[] = [];
  const models = geminiModels();
  const listed = await discoverGeminiModels(key, signal);
  for (const model of [...models, ...listed.filter((name) => !models.includes(name)).slice(0, 3)]) {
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
        break;
      }
      const detail = (await response.text()).slice(0, 120).replace(/\s+/g, " ");
      errors.push(`${model} ${response.status} ${detail}`);
      if (response.status === 401 || response.status === 403) throw new Error(errors.join(" | "));
      if (response.status !== 400) break;
    }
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
        console.warn("upl-upgrade model provider failed", provider.id, (error as Error)?.message || error);
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error(errors.slice(0, 4).join(" | ") || "model");
  }, { engine: "" });
  return caller;
}

const STYLE_TOTAL_CHARS = 400_000;

/**
 * Read the page's own stylesheets so the palette and fonts are real.
 * Same origin only, three files, four seconds each, and a failure is silent:
 * a missing stylesheet must never stop an upgrade.
 */
async function inlinePageStyles(html: string, base: string): Promise<string> {
  let css = "";
  let count = 0;
  let origin = "";
  try {
    origin = new URL(base).origin;
  } catch {
    return html;
  }
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const attrs = parseAttributes(tag);
    if (!/stylesheet/i.test(attrs.rel || "") || !attrs.href) continue;
    let url: URL;
    try {
      url = new URL(attrs.href, base);
    } catch {
      continue;
    }
    if (url.origin !== origin || !/^https?:$/.test(url.protocol)) continue;
    count += 1;
    if (count > 3) break;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch(url.toString(), {
        signal: controller.signal,
        redirect: "follow",
        headers: { "user-agent": "Mozilla/5.0 (compatible; Uplift/1.17)" },
      });
      if (response.ok) css += `\n${(await response.text()).slice(0, 300_000)}`;
    } catch {
      /* a stylesheet that will not load changes nothing */
    } finally {
      clearTimeout(timer);
    }
    if (css.length > STYLE_TOTAL_CHARS) break;
  }
  if (!css.trim()) return html;
  const block = `<style data-uplift-source>${css.slice(0, STYLE_TOTAL_CHARS)}</style>`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${block}</head>`) : `${block}${html}`;
}

async function handle(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (request.method === "GET" && new URL(request.url).searchParams.get("action") === "health") {
    return json({ ok: true, version: VERSION });
  }
  if (request.method !== "POST") {
    return failure(405, "METHOD", "Use POST with { \"url\": \"your-shop.de\" }.");
  }

  let body: { url?: unknown; html?: unknown; style?: unknown; answers?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return failure(400, "BAD_BODY", "Send a JSON body like { \"url\": \"your-shop.de\" }.");
  }

  const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
  const givenHtml = typeof body?.html === "string" ? body.html : "";
  const styleRaw = typeof body?.style === "string" ? body.style.trim().toLowerCase() : "brand";
  const style = STYLES.includes(styleRaw) ? styleRaw : "brand";
  const answers = body?.answers && typeof body.answers === "object" ? body.answers : null;
  const answersTag = answers ? JSON.stringify(answers).slice(0, 300) : "";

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

  const cacheKey = target ? `${target}|${style}|${VERSION}|${modelKeyTag()}|${answersTag}` : "";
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
  if (!givenHtml) html = await inlinePageStyles(html, base);
  const before = analyzeHtml(html, { url: target || base, finalUrl: base, bytes });
  const caller = makeCaller(now + TOTAL_BUDGET_MS);
  const result = await upgradeWithAi({
    html,
    url: target || base,
    finalUrl: base,
    style,
    version: VERSION,
    answers,
    callModel: caller,
  });
  if (caller?.engine) result.engineDetail = caller.engine;

  const payload = {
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
